import type { FeatureCard, ProtocolInfo } from './features.ts';
import type {
  BatteryState,
  CodecState,
  DeviceCapabilities,
  DeviceCommand,
  DeviceInfoState,
  DeviceState,
  LogDirection,
} from './state.ts';
import type { DeviceDriver, DriverContext, Transport } from './types.ts';

export interface DeviceTelemetry {
  battery: BatteryState;
  codec: CodecState | null;
}

/**
 * Abstract base class for device protocol adapters.
 * Encapsulates transport/context attachment, canonical info/telemetry accessors,
 * and automatic reactive feature-schema emission whenever state or capabilities change.
 */
export abstract class BaseDeviceAdapter implements DeviceDriver {
  abstract readonly protocol: ProtocolInfo;

  protected transport: Transport | null = null;
  protected context: DriverContext | null = null;
  private _rawContext: DriverContext | null = null;

  getProtocol(): ProtocolInfo {
    return this.protocol;
  }

  getDeviceInfo(): DeviceInfoState | null {
    return this.context?.getState().info ?? null;
  }

  getTelemetry(): DeviceTelemetry | null {
    const state = this.context?.getState();
    if (!state) return null;
    return {
      battery: state.battery,
      codec: state.codec,
    };
  }

  /**
   * Return the current declarative feature cards supported by this adapter
   * given its latest capabilities and live device state.
   */
  abstract getFeatures(): FeatureCard[];

  attach(transport: Transport, context: DriverContext): void {
    this.transport = transport;
    this._rawContext = context;
    const wrappedContext: DriverContext = {
      getState: () => context.getState(),
      getCapabilities: () => context.getCapabilities(),
      updateState: (updater) => {
        context.updateState(updater);
        this.syncFeatures();
      },
      updateCapabilities: (patch) => {
        context.updateCapabilities(patch);
        this.syncFeatures();
      },
      updateFeatures: (cards) => context.updateFeatures(cards),
      updateDebug: (patch) => context.updateDebug(patch),
      log: (dir, summary, rawBytes) => context.log(dir, summary, rawBytes),
    };
    this.context = wrappedContext;
    this.onAttach(transport, wrappedContext);
    this.syncFeatures();
  }

  detach(): void {
    this.onDetach();
    this.transport = null;
    this.context = null;
    this._rawContext = null;
  }

  protected onAttach(_transport: Transport, _context: DriverContext): void {
    // Subclasses override to bind sessions/listeners.
  }

  protected onDetach(): void {
    // Subclasses override to clean up sessions/listeners.
  }

  protected syncFeatures(): void {
    if (!this._rawContext) return;
    this._rawContext.updateFeatures(this.getFeatures());
  }

  protected updateState(updater: ((state: DeviceState) => void) | Partial<DeviceState>): void {
    this.context?.updateState(updater);
  }

  protected updateCapabilities(patch: Partial<DeviceCapabilities>): void {
    this.context?.updateCapabilities(patch);
  }

  protected log(dir: LogDirection, summary: string, rawBytes: Uint8Array | null = null): void {
    this.context?.log(dir, summary, rawBytes);
  }

  abstract initialize(): Promise<void>;
  abstract execute(command: DeviceCommand | string, params?: Record<string, unknown>): Promise<unknown>;
  refresh?(): Promise<void>;
  rerunHandshake?(): Promise<void>;
  setDebugOption?(key: string, value: string): Promise<void> | void;
}
