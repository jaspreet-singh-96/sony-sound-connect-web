import type { DeviceModelDefinition, FeatureCard } from './features.ts';
import type {
  DebugOption,
  DebugStat,
  DeviceCapabilities,
  DeviceCommand,
  DeviceState,
  LogDirection,
} from './state.ts';

export interface CompatibilityIssue {
  title: string;
  body: string;
  codeHighlight?: string;
}

export interface TransportMetadata {
  transportType: string;
  bluetoothServiceClassId?: string | null;
  portInfo?: Record<string, unknown>;
}

export interface TransportConnectOptions {
  existingDevice?: unknown;
  serviceClassIds?: string[];
  baudRate?: number;
}

export interface Transport {
  readonly isConnected: boolean;
  isSupported(): boolean;
  getCompatibilityIssue?(): CompatibilityIssue | null;
  getMetadata(): TransportMetadata;
  findAuthorizedDevice?(serviceClassIds?: string[]): Promise<unknown | null>;
  onAuthorizedDeviceConnect?(
    serviceClassIds: string[],
    callback: (device: unknown) => void
  ): () => void;
  connect(options?: TransportConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  write(bytes: Uint8Array | ArrayLike<number>): Promise<void>;
  on(event: 'data', listener: (chunk: Uint8Array) => void): () => void;
  on(event: 'disconnect', listener: () => void): () => void;
  on(event: 'error', listener: (err: unknown) => void): () => void;
}

export interface DriverContext {
  getState(): DeviceState;
  getCapabilities(): DeviceCapabilities;
  updateState(updater: ((state: DeviceState) => void) | Partial<DeviceState>): void;
  updateCapabilities(patch: Partial<DeviceCapabilities>): void;
  updateFeatures(cards: FeatureCard[]): void;
  updateDebug(patch: { options?: DebugOption[]; stats?: DebugStat[] }): void;
  log(dir: LogDirection, summary: string, rawBytes?: Uint8Array | null): void;
}

export interface DeviceDriver {
  attach(transport: Transport, context: DriverContext): void;
  detach(): void;
  initialize(): Promise<void>;
  execute(command: DeviceCommand | string, params?: Record<string, unknown>): Promise<unknown>;
  refresh?(): Promise<void>;
  rerunHandshake?(): Promise<void>;
  setDebugOption?(key: string, value: string): Promise<void> | void;
}

export interface ProtocolDescriptor {
  id: string;
  name: string;
  vendor?: string;
  transportType?: string;
  priority?: number;
  serialServiceClassIds?: string[];
  supportedModels?: DeviceModelDefinition[];
  matches?: (metadata: TransportMetadata) => boolean;
  createDriver: () => DeviceDriver;
}

export interface NormalizedProtocolDescriptor extends ProtocolDescriptor {
  vendor: string;
  transportType: string;
  priority: number;
  serialServiceClassIds: string[];
  supportedModels: DeviceModelDefinition[];
}
