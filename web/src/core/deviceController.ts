import { EventEmitter } from './events.ts';
import {
  createInitialCapabilities,
  createInitialDeviceState,
  type ActiveProtocolInfo,
  type AppState,
  type DeviceCommand,
  type LogDirection,
  type LogMessage,
} from './state.ts';
import type { ProtocolRegistry } from './protocolRegistry.ts';
import type { DeviceDriver, DriverContext, Transport } from './types.ts';

const AUTO_CONNECT_STORAGE_KEY = 'soundConnect.autoConnect';
const LEGACY_AUTO_CONNECT_STORAGE_KEY = 'wf1000xm5.autoConnect';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface DeviceControllerEvents {
  state: [AppState];
  log: [LogMessage];
  disconnected: [];
}

export interface DeviceControllerOptions {
  transport: Transport;
  registry: ProtocolRegistry;
  storage?: StorageLike | null;
}

/**
 * DeviceController is the central coordinator between the Transport, ProtocolRegistry,
 * active DeviceDriver, and UI. It owns canonical state and connection lifecycle, and has
 * zero knowledge of device-specific framing or wire formats.
 */
export class DeviceController extends EventEmitter<DeviceControllerEvents> {
  readonly transport: Transport;
  readonly registry: ProtocolRegistry;
  private _storage: StorageLike | null;
  driver: DeviceDriver | null = null;
  activeProtocol: ActiveProtocolInfo | null = null;
  private _unsubTransportDisconnect: (() => void) | null = null;
  private _unsubPortConnect: (() => void) | null = null;

  state: AppState;
  private _snapshot: AppState;

  constructor({ transport, registry, storage = null }: DeviceControllerOptions) {
    super();
    if (!transport) throw new Error('DeviceController requires a transport');
    if (!registry) throw new Error('DeviceController requires a ProtocolRegistry');

    this.transport = transport;
    this.registry = registry;
    this._storage =
      storage ??
      (typeof globalThis !== 'undefined' && 'localStorage' in globalThis
        ? globalThis.localStorage
        : null);

    this.state = {
      connection: 'disconnected',
      autoConnect: this._loadAutoConnectPref(),
      manualDisconnect: false,
      activeProtocol: null,
      device: createInitialDeviceState(),
      capabilities: createInitialCapabilities(),
    };
    this._snapshot = structuredClone(this.state);

    this._bindTransportEvents();
  }

  get isConnected(): boolean {
    return this.state.connection === 'connected' && Boolean(this.driver);
  }

  getState(): AppState {
    return this.state;
  }

  /**
   * Immutable snapshot reference for React's useSyncExternalStore.
   */
  getSnapshot = (): AppState => {
    return this._snapshot;
  };

  /**
   * Subscription adapter for React's useSyncExternalStore.
   */
  subscribe = (listener: () => void): (() => void) => {
    return this.on('state', listener);
  };

  private _bindTransportEvents(): void {
    this._unsubTransportDisconnect = this.transport.on('disconnect', () => {
      if (this.state.connection !== 'disconnected') {
        this._log('SYS', 'Device transport disconnected');
        this._handleDisconnected();
      }
    });

    if (typeof this.transport.onAuthorizedDeviceConnect === 'function') {
      const serviceClassIds = this.registry.getSerialServiceClassIds();
      this._unsubPortConnect = this.transport.onAuthorizedDeviceConnect(
        serviceClassIds,
        (port) => {
          if (
            !this.state.autoConnect ||
            this.state.manualDisconnect ||
            this.state.connection !== 'disconnected'
          ) {
            return;
          }
          this._log('SYS', 'Authorized device reconnected; auto-connecting…');
          void this.connect(port, { silent: true });
        }
      );
    }
  }

  private _loadAutoConnectPref(): boolean {
    try {
      if (!this._storage) return true;
      const saved = this._storage.getItem(AUTO_CONNECT_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
      const legacy = this._storage.getItem(LEGACY_AUTO_CONNECT_STORAGE_KEY);
      return legacy === null ? true : legacy === 'true';
    } catch {
      return true;
    }
  }

  private _saveAutoConnectPref(enabled: boolean): void {
    try {
      this._storage?.setItem(AUTO_CONNECT_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  }

  setAutoConnect(enabled: boolean): void {
    this.state.autoConnect = Boolean(enabled);
    this._saveAutoConnectPref(this.state.autoConnect);
    this._log('SYS', `Auto-connect ${this.state.autoConnect ? 'enabled' : 'disabled'}`);
    this._emitState();
    if (
      this.state.autoConnect &&
      !this.state.manualDisconnect &&
      this.state.connection === 'disconnected'
    ) {
      void this.tryAutoConnect();
    }
  }

  async tryAutoConnect(): Promise<void> {
    if (
      !this.state.autoConnect ||
      this.state.manualDisconnect ||
      this.state.connection !== 'disconnected'
    ) {
      return;
    }
    if (typeof this.transport.isSupported === 'function' && !this.transport.isSupported()) {
      return;
    }
    if (typeof this.transport.findAuthorizedDevice !== 'function') {
      return;
    }

    try {
      const serviceClassIds = this.registry.getSerialServiceClassIds();
      const existing = await this.transport.findAuthorizedDevice(serviceClassIds);
      if (existing) {
        this._log('SYS', 'Found previously authorized device; auto-connecting…');
        await this.connect(existing, { silent: true });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this._log('SYS', `Auto-connect check failed: ${message}`);
    }
  }

  async connect(
    existingDevice: unknown = null,
    { silent = false }: { silent?: boolean } = {}
  ): Promise<boolean> {
    if (this.state.connection !== 'disconnected') return false;

    this.state.connection = 'connecting';
    this._emitState();

    try {
      const serviceClassIds = this.registry.getSerialServiceClassIds();
      await this.transport.connect({
        existingDevice,
        serviceClassIds,
      });

      const metadata = this.transport.getMetadata();
      const resolved = this.registry.resolveDriver(metadata);
      if (!resolved) {
        await this.transport.disconnect();
        throw new Error('No registered protocol driver matches this device');
      }

      this.activeProtocol = {
        id: resolved.descriptor.id,
        name: resolved.descriptor.name,
      };
      this.state.activeProtocol = this.activeProtocol;
      this.driver = resolved.driver;

      const context = this._createDriverContext();
      this.driver.attach(this.transport, context);

      this.state.connection = 'connected';
      this.state.manualDisconnect = false;
      this._log(
        'SYS',
        existingDevice
          ? `Connected via ${resolved.descriptor.name} (auto-connect)`
          : `Connected via ${resolved.descriptor.name}`
      );
      this._emitState();

      await this.driver.initialize();
      return true;
    } catch (err) {
      this._cleanupDriver();
      this.state.connection = 'disconnected';
      this.state.activeProtocol = null;
      const errObj = err instanceof Error ? err : new Error(String(err));
      if (silent) {
        this._log('SYS', `Auto-connect unavailable: ${errObj.message}`);
      } else if (errObj.name !== 'NotFoundError') {
        this._log('ERR', `Connect failed: ${errObj.message}`);
      }
      this._emitState();
      return false;
    }
  }

  async disconnect({ manual = true }: { manual?: boolean } = {}): Promise<void> {
    if (manual) {
      this.state.manualDisconnect = true;
    }
    this._log('SYS', 'Disconnecting…');
    this._cleanupDriver();
    await this.transport.disconnect();
    this._handleDisconnected();
  }

  async execute(
    command: DeviceCommand | string,
    params: Record<string, unknown> = {}
  ): Promise<unknown> {
    if (!this.isConnected || !this.driver) {
      return;
    }
    try {
      return await this.driver.execute(command, params);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this._log('ERR', `Command "${command}" failed: ${message}`);
    }
  }

  async refreshState(): Promise<void> {
    if (!this.isConnected || !this.driver) return;
    if (typeof this.driver.refresh === 'function') {
      await this.driver.refresh();
    }
  }

  async rerunHandshake(): Promise<void> {
    if (!this.isConnected || !this.driver) return;
    if (typeof this.driver.rerunHandshake === 'function') {
      await this.driver.rerunHandshake();
    } else if (typeof this.driver.initialize === 'function') {
      await this.driver.initialize();
    }
  }

  async setDebugOption(key: string, value: string): Promise<void> {
    if (!this.driver || typeof this.driver.setDebugOption !== 'function') return;
    await this.driver.setDebugOption(key, value);
  }

  private _createDriverContext(): DriverContext {
    return {
      getState: () => this.state.device,
      getCapabilities: () => this.state.capabilities,
      updateState: (updater) => {
        if (typeof updater === 'function') {
          updater(this.state.device);
        } else if (updater && typeof updater === 'object') {
          Object.assign(this.state.device, updater);
        }
        this._emitState();
      },
      updateCapabilities: (patch) => {
        if (patch && typeof patch === 'object') {
          Object.assign(this.state.capabilities, patch);
          this._emitState();
        }
      },
      updateDebug: ({ options, stats } = {}) => {
        if (options !== undefined) {
          this.state.device.debug.options = options;
        }
        if (stats !== undefined) {
          this.state.device.debug.stats = stats;
        }
        this._emitState();
      },
      log: (dir, summary, rawBytes = null) => {
        this._log(dir, summary, rawBytes);
      },
    };
  }

  private _cleanupDriver(): void {
    if (this.driver) {
      try {
        this.driver.detach();
      } catch {
        // ignore teardown errors
      }
      this.driver = null;
    }
    this.activeProtocol = null;
  }

  private _handleDisconnected(): void {
    this._cleanupDriver();
    this.state.connection = 'disconnected';
    this.state.activeProtocol = null;
    this.state.device = createInitialDeviceState();
    this.state.capabilities = createInitialCapabilities();
    this._emitState();
    this.emit('disconnected');
  }

  private _log(dir: LogDirection, summary: string, rawBytes: Uint8Array | null = null): void {
    this.emit('log', { dir, summary, rawBytes });
  }

  private _emitState(): void {
    this._snapshot = structuredClone(this.state);
    this.emit('state', this._snapshot);
  }

  destroy(): void {
    this._cleanupDriver();
    this._unsubTransportDisconnect?.();
    this._unsubPortConnect?.();
    this.removeAllListeners();
  }
}
