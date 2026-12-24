import { EventEmitter } from './events.ts';
import { DevicePresetStore, type StorageLike } from './devicePresetStore.ts';
import type { DeviceModelDefinition, SavedDevicePreset } from './features.ts';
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
import type {
  DeviceDriver,
  DriverContext,
  NormalizedProtocolDescriptor,
  Transport,
} from './types.ts';

const AUTO_CONNECT_STORAGE_KEY = 'soundConnect.autoConnect';
const LEGACY_AUTO_CONNECT_STORAGE_KEY = 'wf1000xm5.autoConnect';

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

interface InternalConnectTarget {
  descriptor?: NormalizedProtocolDescriptor | null;
  serviceClassIds?: string[];
  presetMeta?: {
    id: string;
    name: string;
    vendor: string;
    modelId: string;
    protocolLabel: string;
  } | null;
}

/**
 * DeviceController is the central coordinator between the Transport, ProtocolRegistry,
 * DevicePresetStore, active DeviceDriver, and UI. It owns canonical state and connection
 * lifecycle, and has zero knowledge of device-specific framing or wire formats.
 */
export class DeviceController extends EventEmitter<DeviceControllerEvents> {
  readonly transport: Transport;
  readonly registry: ProtocolRegistry;
  private _storage: StorageLike | null;
  private _presetStore: DevicePresetStore;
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
    this._presetStore = new DevicePresetStore(this._storage);

    this.state = {
      connection: 'disconnected',
      autoConnect: this._loadAutoConnectPref(),
      autoConnectStatus: 'idle',
      manualDisconnect: false,
      activeProtocol: null,
      activePresetId: null,
      savedDevices: this._presetStore.list(),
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

  listModels(): DeviceModelDefinition[] {
    return this.registry.listModels();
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
          const saved = this._presetStore.list();
          if (saved.length > 1) {
            // Multiple saved presets exist; let the user choose which device card to connect.
            return;
          }
          this._log('SYS', 'Authorized device reconnected; auto-connecting…');
          if (saved.length === 1) {
            void this.connectToPreset(saved[0].id, { silent: true, existingDevice: port });
          } else {
            void this.connect(port, { silent: true });
          }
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

  /**
   * Smart startup auto-connect:
   * - 0 saved devices: do nothing (UI shows first-time model selection).
   * - 1 saved device: skip card selection and auto-connect directly.
   * - 2+ saved devices: do nothing (UI shows saved device cards to choose from).
   */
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

    const saved = this._presetStore.list();
    this.state.savedDevices = saved;

    if (saved.length !== 1) {
      this.state.autoConnectStatus = 'idle';
      this._emitState();
      return;
    }

    const onlyPreset = saved[0];
    this.state.autoConnectStatus = 'trying';
    this._emitState();

    const ok = await this.connectToPreset(onlyPreset.id, { silent: true });
    if (!ok && this.state.connection === 'disconnected') {
      this.state.autoConnectStatus = 'failed';
      this._emitState();
    }
  }

  /**
   * Connect for a specific catalog model selected by the user (first-time or "+ Add device").
   * Saves a preset in browser storage upon successful connection.
   */
  async connectForModel(modelId: string): Promise<boolean> {
    const resolved = this.registry.resolveModel(modelId);
    if (!resolved) {
      this._log('ERR', `Unknown device model "${modelId}"`);
      return false;
    }

    const { descriptor, model } = resolved;
    const presetId = `${descriptor.id}:${model.id}`;

    return this._connectInternal(
      null,
      { silent: false },
      {
        descriptor,
        serviceClassIds: descriptor.serialServiceClassIds,
        presetMeta: {
          id: presetId,
          name: model.name,
          vendor: model.vendor,
          modelId: model.id,
          protocolLabel: model.protocolLabel,
        },
      }
    );
  }

  /**
   * Connect to a previously saved device preset.
   * Attempts silent connection to an authorized port matching its serviceClassId first;
   * if unavailable and not silent, falls back to the browser port picker filtered to its protocol.
   */
  async connectToPreset(
    presetId: string,
    { silent = false, existingDevice = null }: { silent?: boolean; existingDevice?: unknown } = {}
  ): Promise<boolean> {
    const preset = this._presetStore.get(presetId);
    if (!preset) {
      this._log('ERR', `Saved device preset "${presetId}" not found`);
      return false;
    }

    const descriptor = this.registry.getById(preset.protocolId);
    if (!descriptor) {
      this._log('ERR', `Protocol "${preset.protocolId}" is no longer registered`);
      return false;
    }

    const serviceClassIds = preset.serviceClassId
      ? [preset.serviceClassId]
      : descriptor.serialServiceClassIds;

    const target: InternalConnectTarget = {
      descriptor,
      serviceClassIds,
      presetMeta: {
        id: preset.id,
        name: preset.name,
        vendor: preset.vendor,
        modelId: preset.modelId,
        protocolLabel: preset.protocolLabel,
      },
    };

    let candidateDevice = existingDevice;
    if (!candidateDevice && typeof this.transport.findAuthorizedDevice === 'function') {
      try {
        candidateDevice = await this.transport.findAuthorizedDevice(serviceClassIds);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this._log('SYS', `Authorized device lookup failed: ${message}`);
      }
    }

    if (candidateDevice) {
      this._log('SYS', `Auto-connecting to saved device "${preset.name}"…`);
      const ok = await this._connectInternal(candidateDevice, { silent: true }, target);
      if (ok || silent) {
        return ok;
      }
      this._log('SYS', 'Authorized port unavailable; opening port picker…');
    } else if (silent) {
      this._log('SYS', `No authorized port found for "${preset.name}"`);
      return false;
    }

    return this._connectInternal(null, { silent: false }, target);
  }

  removeSavedDevice(presetId: string): void {
    this.state.savedDevices = this._presetStore.remove(presetId);
    if (this.state.activePresetId === presetId) {
      this.state.activePresetId = null;
    }
    this._emitState();
  }

  async connect(
    existingDevice: unknown = null,
    { silent = false }: { silent?: boolean } = {}
  ): Promise<boolean> {
    return this._connectInternal(existingDevice, { silent }, {});
  }

  private async _connectInternal(
    existingDevice: unknown,
    { silent = false }: { silent?: boolean },
    target: InternalConnectTarget
  ): Promise<boolean> {
    if (this.state.connection !== 'disconnected') return false;

    this.state.connection = 'connecting';
    this._emitState();

    try {
      const serviceClassIds =
        target.serviceClassIds && target.serviceClassIds.length > 0
          ? target.serviceClassIds
          : this.registry.getSerialServiceClassIds();

      await this.transport.connect({
        existingDevice,
        serviceClassIds,
      });

      const metadata = this.transport.getMetadata();
      const resolved = target.descriptor
        ? {
            descriptor: target.descriptor,
            driver: target.descriptor.createDriver(),
          }
        : this.registry.resolveDriver(metadata);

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

      // Save or update preset if connecting via model/preset flow
      if (target.presetMeta) {
        const savedPreset: SavedDevicePreset = {
          id: target.presetMeta.id,
          name: target.presetMeta.name,
          vendor: target.presetMeta.vendor,
          modelId: target.presetMeta.modelId,
          protocolId: resolved.descriptor.id,
          protocolLabel: target.presetMeta.protocolLabel,
          serviceClassId:
            metadata.bluetoothServiceClassId?.toLowerCase() ??
            resolved.descriptor.serialServiceClassIds[0] ??
            null,
          lastConnectedAt: Date.now(),
        };
        this.state.savedDevices = this._presetStore.upsert(savedPreset);
        this.state.activePresetId = savedPreset.id;
      }

      const context = this._createDriverContext();
      this.driver.attach(this.transport, context);

      this.state.connection = 'connected';
      this.state.autoConnectStatus = 'idle';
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
      this.state.activePresetId = null;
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
        // Keep the active saved preset's display name in sync with the real device model name.
        const reportedName = this.state.device.info.modelName?.trim();
        if (
          this.state.activePresetId &&
          reportedName &&
          reportedName !== 'Headphones'
        ) {
          this.state.savedDevices = this._presetStore.updateName(
            this.state.activePresetId,
            reportedName
          );
        }
        this._emitState();
      },
      updateCapabilities: (patch) => {
        if (patch && typeof patch === 'object') {
          Object.assign(this.state.capabilities, patch);
          this._emitState();
        }
      },
      updateFeatures: (cards) => {
        this.state.device.features = cards;
        this._emitState();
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
    this.state.activePresetId = null;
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
