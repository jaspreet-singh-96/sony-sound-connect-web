import { EventEmitter } from '../core/events.ts';
import type {
  CompatibilityIssue,
  Transport,
  TransportConnectOptions,
  TransportMetadata,
} from '../core/types.ts';

interface TransportEvents {
  data: [Uint8Array];
  disconnect: [];
  error: [unknown];
}

interface BluetoothSerialPortInfo extends SerialPortInfo {
  bluetoothServiceClassId?: string;
}

interface BluetoothSerialPortRequestOptions extends SerialPortRequestOptions {
  allowedBluetoothServiceClassIds?: string[];
  filters?: Array<SerialPortFilter & { bluetoothServiceClassId?: string }>;
}

/**
 * Pure Web Serial (Bluetooth RFCOMM / SPP) transport.
 * Responsible ONLY for port selection, open/close lifecycle, and raw byte streaming.
 * Contains zero device-specific framing, ACKs, or protocol knowledge.
 */
export class WebSerialTransport extends EventEmitter<TransportEvents> implements Transport {
  readonly baudRate: number;
  port: SerialPort | null = null;
  reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  writeChain: Promise<void> = Promise.resolve();
  disconnecting = false;
  private _metadata: TransportMetadata = {
    transportType: 'serial',
    bluetoothServiceClassId: null,
    portInfo: {},
  };

  constructor({ baudRate = 115200 }: { baudRate?: number } = {}) {
    super();
    this.baudRate = baudRate;
  }

  get isConnected(): boolean {
    return Boolean(this.port && this.writer && !this.disconnecting);
  }

  isSupported(): boolean {
    return Boolean(
      typeof window !== 'undefined' &&
        window.isSecureContext &&
        typeof navigator !== 'undefined' &&
        'serial' in navigator
    );
  }

  getCompatibilityIssue(): CompatibilityIssue | null {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      return {
        title: 'Secure Context Required',
        body: 'Web Serial requires a secure context. Run the dev server or open the hosted HTTPS app instead of opening the file directly.',
      };
    }
    if (typeof navigator === 'undefined' || !('serial' in navigator)) {
      return {
        title: 'Chromium Browser Required',
        body: 'Your browser does not support the Web Serial API (Bluetooth RFCOMM). Open this app in Chrome, Brave, Arc, or Edge.',
      };
    }
    return null;
  }

  getMetadata(): TransportMetadata {
    return { ...this._metadata };
  }

  private _matchesServiceIds(port: SerialPort, serviceClassIds: string[]): boolean {
    if (!serviceClassIds || serviceClassIds.length === 0) return true;
    const info = (typeof port?.getInfo === 'function' ? port.getInfo() : {}) as BluetoothSerialPortInfo;
    const uuid = info.bluetoothServiceClassId?.toLowerCase();
    if (!uuid) return true;
    return serviceClassIds.some((id) => id.toLowerCase() === uuid);
  }

  async findAuthorizedDevice(serviceClassIds: string[] = []): Promise<SerialPort | null> {
    if (!this.isSupported()) return null;
    const ports = await navigator.serial.getPorts();
    if (!ports.length) return null;

    for (const targetUuid of serviceClassIds) {
      const normalized = targetUuid.toLowerCase();
      const match = ports.find((p) => {
        const info = p.getInfo?.() as BluetoothSerialPortInfo | undefined;
        return info?.bluetoothServiceClassId?.toLowerCase() === normalized;
      });
      if (match) return match;
    }

    return ports[0];
  }

  onAuthorizedDeviceConnect(
    serviceClassIds: string[] = [],
    callback: (port: SerialPort) => void
  ): () => void {
    if (typeof navigator === 'undefined' || !('serial' in navigator)) {
      return () => {};
    }
    const handler = (event: Event) => {
      const port = event.target as SerialPort | null;
      if (port && this._matchesServiceIds(port, serviceClassIds)) {
        callback(port);
      }
    };
    navigator.serial.addEventListener('connect', handler);
    return () => navigator.serial.removeEventListener('connect', handler);
  }

  async connect({
    existingDevice = null,
    serviceClassIds = [],
    baudRate,
  }: TransportConnectOptions = {}): Promise<void> {
    this.disconnecting = false;
    this.writeChain = Promise.resolve();

    const requestOptions: BluetoothSerialPortRequestOptions = {
      allowedBluetoothServiceClassIds: serviceClassIds,
      filters: serviceClassIds.map((id) => ({ bluetoothServiceClassId: id })),
    };

    const port =
      (existingDevice as SerialPort | null) ??
      (await navigator.serial.requestPort(requestOptions));

    const info = (typeof port.getInfo === 'function' ? port.getInfo() : {}) as BluetoothSerialPortInfo;
    this._metadata = {
      transportType: 'serial',
      bluetoothServiceClassId: info.bluetoothServiceClassId ?? null,
      portInfo: { ...info },
    };

    await port.open({ baudRate: baudRate ?? this.baudRate });
    this.port = port;
    this.writer = port.writable?.getWriter() ?? null;
    this.reader = port.readable?.getReader() ?? null;

    port.addEventListener('disconnect', this._onPortDisconnect);
    void this._readLoop();
  }

  private _onPortDisconnect = (): void => {
    if (!this.disconnecting) {
      void this.disconnect();
    }
  };

  async disconnect(): Promise<void> {
    if (this.disconnecting && !this.port) return;
    const wasConnected = Boolean(this.port);
    this.disconnecting = true;

    if (this.port) {
      this.port.removeEventListener('disconnect', this._onPortDisconnect);
    }

    try {
      if (this.reader) {
        await this.reader.cancel().catch(() => {});
        this.reader.releaseLock();
      }
    } catch {
      // ignore close races
    } finally {
      this.reader = null;
    }

    try {
      if (this.writer) {
        this.writer.releaseLock();
      }
    } catch {
      // ignore close races
    } finally {
      this.writer = null;
    }

    try {
      if (this.port) {
        await this.port.close().catch(() => {});
      }
    } finally {
      this.port = null;
      this.disconnecting = false;
      this._metadata = {
        transportType: 'serial',
        bluetoothServiceClassId: null,
        portInfo: {},
      };
      if (wasConnected) {
        this.emit('disconnect');
      }
    }
  }

  write(bytes: Uint8Array | ArrayLike<number>): Promise<void> {
    if (!this.writer) {
      return Promise.reject(new Error('Serial port is not writable'));
    }
    const writer = this.writer;
    const chunk = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const task = this.writeChain.then(() => writer.write(chunk));
    this.writeChain = task.catch(() => {});
    return task;
  }

  private async _readLoop(): Promise<void> {
    try {
      while (this.reader) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value && value.length > 0) {
          this.emit('data', value);
        }
      }
    } catch (err) {
      if (!this.disconnecting) {
        this.emit('error', err);
      }
    } finally {
      if (!this.disconnecting && this.port) {
        void this.disconnect();
      }
    }
  }
}
