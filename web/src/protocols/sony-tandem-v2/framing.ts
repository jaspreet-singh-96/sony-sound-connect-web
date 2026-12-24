import { DataType, END_MARKER, ESCAPE_BYTE, START_MARKER, hexByte } from './constants.ts';

export interface DecodedFrame {
  dataType?: number;
  seqNo?: number;
  payload?: Uint8Array;
  rawFrame?: Uint8Array;
  valid: boolean;
  error?: string | null;
}

export function computeChecksum(bytes: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    sum = (sum + bytes[i]) & 0xff;
  }
  return sum;
}

export function escapeBytes(bytes: ArrayLike<number>): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === END_MARKER) {
      out.push(ESCAPE_BYTE, 0x2c);
    } else if (b === ESCAPE_BYTE) {
      out.push(ESCAPE_BYTE, 0x2d);
    } else if (b === START_MARKER) {
      out.push(ESCAPE_BYTE, 0x2e);
    } else {
      out.push(b);
    }
  }
  return new Uint8Array(out);
}

export function unescapeBytes(bytes: ArrayLike<number>): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === ESCAPE_BYTE) {
      if (i + 1 >= bytes.length) {
        throw new Error('Truncated escape sequence at end of frame');
      }
      out.push((bytes[++i] | 0x10) & 0xff);
    } else {
      out.push(b);
    }
  }
  return new Uint8Array(out);
}

export function encodeFrame(
  dataType: number,
  seqNo: number,
  payload: Uint8Array | ArrayLike<number> = new Uint8Array(0)
): Uint8Array {
  const payloadBytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  const inner = new Uint8Array(1 + 1 + 4 + payloadBytes.length + 1);
  inner[0] = dataType & 0xff;
  inner[1] = seqNo & 0xff;

  const view = new DataView(inner.buffer);
  view.setUint32(2, payloadBytes.length, false);
  inner.set(payloadBytes, 6);
  inner[6 + payloadBytes.length] = computeChecksum(inner.subarray(0, 6 + payloadBytes.length));

  const escaped = escapeBytes(inner);
  const frame = new Uint8Array(escaped.length + 2);
  frame[0] = START_MARKER;
  frame.set(escaped, 1);
  frame[frame.length - 1] = END_MARKER;
  return frame;
}

export function encodeAckFrame(nextExpectedSeqNo: number): Uint8Array {
  return encodeFrame(DataType.ACK, nextExpectedSeqNo & 0x01, new Uint8Array(0));
}

export class FrameDecoder {
  private readonly onFrame: (frame: DecodedFrame) => void;
  private _inFrame = false;
  private _buf: number[] = [];
  private readonly _maxFrameBytes = 65536;

  constructor(onFrame: (frame: DecodedFrame) => void) {
    this.onFrame = onFrame;
  }

  reset(): void {
    this._inFrame = false;
    this._buf = [];
  }

  feed(chunk: ArrayLike<number>): void {
    for (let i = 0; i < chunk.length; i++) {
      const b = chunk[i];
      if (b === START_MARKER) {
        this._inFrame = true;
        this._buf = [];
        continue;
      }
      if (!this._inFrame) {
        continue;
      }
      if (b === END_MARKER) {
        const escapedInner = new Uint8Array(this._buf);
        const rawFrame = new Uint8Array(escapedInner.length + 2);
        rawFrame[0] = START_MARKER;
        rawFrame.set(escapedInner, 1);
        rawFrame[rawFrame.length - 1] = END_MARKER;
        this._inFrame = false;
        this._buf = [];
        this._emitFrame(escapedInner, rawFrame);
        continue;
      }
      if (this._buf.length >= this._maxFrameBytes) {
        this._inFrame = false;
        this._buf = [];
        continue;
      }
      this._buf.push(b);
    }
  }

  private _emitFrame(escapedInner: Uint8Array, rawFrame: Uint8Array): void {
    try {
      const unescaped = unescapeBytes(escapedInner);
      if (unescaped.length < 7) {
        this.onFrame({
          rawFrame,
          valid: false,
          error: `Frame too short (${unescaped.length}B)`,
        });
        return;
      }
      const dataType = unescaped[0];
      const seqNo = unescaped[1];
      const view = new DataView(unescaped.buffer, unescaped.byteOffset, unescaped.byteLength);
      const payloadLen = view.getUint32(2, false);
      const expectedTotal = 6 + payloadLen + 1;
      if (unescaped.length !== expectedTotal) {
        this.onFrame({
          dataType,
          seqNo,
          rawFrame,
          valid: false,
          error: `Length mismatch (header=${payloadLen}, actual=${unescaped.length - 7})`,
        });
        return;
      }
      const payload = unescaped.slice(6, 6 + payloadLen);
      const receivedChecksum = unescaped[unescaped.length - 1];
      const expectedChecksum = computeChecksum(unescaped.subarray(0, unescaped.length - 1));
      const checksumValid = receivedChecksum === expectedChecksum;

      this.onFrame({
        dataType,
        seqNo,
        payload,
        rawFrame,
        valid: checksumValid,
        error: checksumValid
          ? null
          : `Checksum mismatch (got ${hexByte(receivedChecksum)}, expected ${hexByte(expectedChecksum)})`,
      });
    } catch (err) {
      this.onFrame({
        rawFrame,
        valid: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
