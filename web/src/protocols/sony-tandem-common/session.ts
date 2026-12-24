import type { LogDirection } from '../../core/state.ts';
import type { Transport } from '../../core/types.ts';
import {
  ACK_REQUIRED_TYPES,
  COMMAND_NAMES,
  COMMAND_T2_NAMES,
  DATA_TYPE_NAMES,
  DataType,
  hexByte,
  toHex,
} from './constants.ts';
import { FrameDecoder, encodeAckFrame, encodeFrame, type DecodedFrame } from './framing.ts';

const DEFAULT_ACK_TIMEOUT_MS = 750;
const DEFAULT_MAX_RETRIES = 5;

function defaultDescribeFrame(frame: DecodedFrame): string {
  if (!frame.valid) return `INVALID FRAME: ${frame.error}`;
  const dt = frame.dataType ?? 0;
  const dtName = DATA_TYPE_NAMES[dt] ?? hexByte(dt);
  if (dt === DataType.ACK) return `ACK (nextSeq=${frame.seqNo})`;
  const payload = frame.payload;
  if (!payload || payload.length === 0) return `${dtName} seq=${frame.seqNo} (empty)`;
  const opcode = payload[0];
  const cmdName =
    dt === DataType.DATA_MDR_NO2
      ? (COMMAND_T2_NAMES[opcode] ?? hexByte(opcode))
      : (COMMAND_NAMES[opcode] ?? hexByte(opcode));
  return `${dtName} seq=${frame.seqNo} ${cmdName} [${toHex(payload)}]`;
}

export interface TandemSessionOptions {
  onFrame?: (frame: DecodedFrame) => void;
  onLog?: (dir: LogDirection, summary: string, rawBytes?: Uint8Array | null) => void;
  onSeqChange?: (txSeq: number, rxSeq: number | null) => void;
  describeFrame?: (frame: DecodedFrame) => string;
  ackTimeoutMs?: number;
  maxRetries?: number;
}

interface QueuedCommand {
  dataType: number;
  payload: Uint8Array;
  coalesceKey: string | null;
  retries: number;
  timer?: ReturnType<typeof setTimeout>;
  resolve: (sent: boolean) => void;
  reject: (err: Error) => void;
}

interface FrameWaiter {
  predicate: (frame: DecodedFrame) => boolean;
  resolve: (frame: DecodedFrame | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Reliable Sony Tandem framing session layered on top of any raw byte Transport.
 * Shared by both Sony Tandem V1 and Sony Tandem V2 adapters.
 */
export class TandemSession {
  readonly transport: Transport;
  private readonly _onFrame: (frame: DecodedFrame) => void;
  private readonly _onLog: (dir: LogDirection, summary: string, rawBytes?: Uint8Array | null) => void;
  private readonly _onSeqChange: (txSeq: number, rxSeq: number | null) => void;
  private readonly _describeFrame: (frame: DecodedFrame) => string;
  readonly ackTimeoutMs: number;
  readonly maxRetries: number;

  readonly decoder: FrameDecoder;
  txSeq = 0;
  rxSeq: number | null = null;
  private queue: QueuedCommand[] = [];
  private inflight: QueuedCommand | null = null;
  private waiters: FrameWaiter[] = [];
  attached = true;
  private _unsubData: (() => void) | null = null;
  private _unsubError: (() => void) | null = null;

  constructor(
    transport: Transport,
    {
      onFrame = () => {},
      onLog = () => {},
      onSeqChange = () => {},
      describeFrame = defaultDescribeFrame,
      ackTimeoutMs = DEFAULT_ACK_TIMEOUT_MS,
      maxRetries = DEFAULT_MAX_RETRIES,
    }: TandemSessionOptions = {}
  ) {
    this.transport = transport;
    this._onFrame = onFrame;
    this._onLog = onLog;
    this._onSeqChange = onSeqChange;
    this._describeFrame = describeFrame;
    this.ackTimeoutMs = ackTimeoutMs;
    this.maxRetries = maxRetries;

    this.decoder = new FrameDecoder((frame) => this._handleFrame(frame));

    this._unsubData = this.transport.on('data', (chunk) => {
      if (this.attached && chunk && chunk.length > 0) {
        this.decoder.feed(chunk);
      }
    });
    this._unsubError = this.transport.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this._onLog('ERR', `Transport read error: ${msg}`);
    });
  }

  get isConnected(): boolean {
    return this.attached && this.transport.isConnected;
  }

  detach(reason = 'Disconnected'): void {
    this.attached = false;
    this._unsubData?.();
    this._unsubError?.();
    this._unsubData = null;
    this._unsubError = null;
    this.decoder.reset();
    this._clearPending(reason);
  }

  private _clearPending(reason: string): void {
    if (this.inflight) {
      clearTimeout(this.inflight.timer);
      this.inflight.reject(new Error(reason));
      this.inflight = null;
    }
    while (this.queue.length > 0) {
      const item = this.queue.shift()!;
      item.reject(new Error(reason));
    }
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift()!;
      clearTimeout(waiter.timer);
      waiter.resolve(null);
    }
  }

  sendMdrCommand(
    payload: Uint8Array,
    {
      coalesceKey = null,
      dataType = DataType.DATA_MDR,
    }: { coalesceKey?: string | null; dataType?: number } = {}
  ): Promise<boolean> {
    if (!this.isConnected) {
      return Promise.reject(new Error('Not connected'));
    }

    return new Promise((resolve, reject) => {
      if (coalesceKey) {
        const idx = this.queue.findIndex((item) => item.coalesceKey === coalesceKey);
        if (idx !== -1) {
          this.queue[idx].resolve(false);
          this.queue.splice(idx, 1);
        }
      }

      this.queue.push({
        dataType,
        payload,
        coalesceKey,
        retries: 0,
        resolve,
        reject,
      });

      this._pumpQueue();
    });
  }

  sendTable2Command(
    payload: Uint8Array,
    { coalesceKey = null }: { coalesceKey?: string | null } = {}
  ): Promise<boolean> {
    return this.sendMdrCommand(payload, { coalesceKey, dataType: DataType.DATA_MDR_NO2 });
  }

  waitForFrame(
    predicate: (frame: DecodedFrame) => boolean,
    timeoutMs = 800
  ): Promise<DecodedFrame | null> {
    return new Promise((resolve) => {
      const waiter: FrameWaiter = {
        predicate,
        resolve,
        timer: setTimeout(() => {
          const idx = this.waiters.indexOf(waiter);
          if (idx !== -1) this.waiters.splice(idx, 1);
          resolve(null);
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private _pumpQueue(): void {
    if (this.inflight || this.queue.length === 0 || !this.isConnected) {
      return;
    }

    const item = this.queue.shift()!;
    this.inflight = item;
    this._transmitInflight();
  }

  private _transmitInflight(): void {
    const item = this.inflight;
    if (!item || !this.isConnected) return;

    const seq = this.txSeq;
    const frame = encodeFrame(item.dataType, seq, item.payload);
    const label = this._describeFrame({
      dataType: item.dataType,
      seqNo: seq,
      payload: item.payload,
      valid: true,
    });
    const retrySuffix = item.retries > 0 ? ` (retry ${item.retries}/${this.maxRetries})` : '';
    this._onLog('TX', `${label}${retrySuffix}`, frame);

    this.transport.write(frame).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this._onLog('ERR', `Write failed: ${msg}`);
    });

    item.timer = setTimeout(() => {
      if (this.inflight !== item) return;
      if (item.retries < this.maxRetries) {
        item.retries += 1;
        this._transmitInflight();
      } else {
        this._onLog('ERR', `ACK timeout after ${this.maxRetries} retries for ${label}`);
        this.inflight = null;
        item.reject(new Error(`ACK timeout for ${label}`));
        this._pumpQueue();
      }
    }, this.ackTimeoutMs);
  }

  private _sendAck(nextExpectedSeq: number): void {
    const ackFrame = encodeAckFrame(nextExpectedSeq);
    this._onLog('TX', `ACK (nextSeq=${nextExpectedSeq})`, ackFrame);
    this.transport.write(ackFrame).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this._onLog('ERR', `ACK write failed: ${msg}`);
    });
  }

  private _resolveWaiters(frame: DecodedFrame): void {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if (w.predicate(frame)) {
        clearTimeout(w.timer);
        this.waiters.splice(i, 1);
        w.resolve(frame);
      }
    }
  }

  private _handleFrame(frame: DecodedFrame): void {
    this._onLog('RX', this._describeFrame(frame), frame.rawFrame ?? null);

    if (!frame.valid || frame.dataType === undefined || frame.seqNo === undefined) {
      return;
    }

    if (frame.dataType === DataType.ACK) {
      const expectedNext = this.txSeq ^ 1;
      if (frame.seqNo === expectedNext) {
        this.txSeq = frame.seqNo;
        this._onSeqChange(this.txSeq, this.rxSeq);

        if (this.inflight) {
          const done = this.inflight;
          clearTimeout(done.timer);
          this.inflight = null;
          done.resolve(true);
          this._pumpQueue();
        }
      }
      return;
    }

    if (ACK_REQUIRED_TYPES.has(frame.dataType)) {
      const nextExpected = frame.seqNo ^ 1;
      this.rxSeq = frame.seqNo;
      this._onSeqChange(this.txSeq, this.rxSeq);
      this._sendAck(nextExpected);
    }

    if (!frame.payload || frame.payload.length === 0) return;

    this._resolveWaiters(frame);
    this._onFrame(frame);
  }
}
