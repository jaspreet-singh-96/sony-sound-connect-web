import type { DeviceModelDefinition } from './features.ts';
import type {
  DeviceDriver,
  NormalizedProtocolDescriptor,
  ProtocolDescriptor,
  TransportMetadata,
} from './types.ts';

/**
 * ProtocolRegistry discovers and selects the right DeviceDriver for a connected transport,
 * and aggregates supported device models across all registered protocols.
 */
export class ProtocolRegistry {
  private _descriptors: NormalizedProtocolDescriptor[] = [];

  register(descriptor: ProtocolDescriptor): this {
    if (!descriptor || !descriptor.id || typeof descriptor.createDriver !== 'function') {
      throw new Error('Protocol descriptor requires an id and createDriver() factory');
    }
    if (this._descriptors.some((d) => d.id === descriptor.id)) {
      throw new Error(`Protocol "${descriptor.id}" is already registered`);
    }

    const normalized: NormalizedProtocolDescriptor = {
      vendor: descriptor.vendor ?? 'Generic',
      priority: 0,
      transportType: 'serial',
      ...descriptor,
      serialServiceClassIds: (descriptor.serialServiceClassIds ?? []).map((u) =>
        String(u).toLowerCase()
      ),
      supportedModels: (descriptor.supportedModels ?? []).map((m) => ({ ...m })),
    };

    this._descriptors.push(normalized);
    return this;
  }

  list(): NormalizedProtocolDescriptor[] {
    return this._descriptors.slice();
  }

  getById(id: string): NormalizedProtocolDescriptor | null {
    return this._descriptors.find((d) => d.id === id) ?? null;
  }

  /**
   * List all device models advertised by registered protocols, ordered by protocol priority.
   */
  listModels(): DeviceModelDefinition[] {
    const ordered = this._descriptors.slice().sort((a, b) => b.priority - a.priority);
    const out: DeviceModelDefinition[] = [];
    for (const desc of ordered) {
      out.push(...desc.supportedModels);
    }
    return out;
  }

  /**
   * Resolve a catalog model ID to its protocol descriptor and model metadata.
   */
  resolveModel(
    modelId: string
  ): { descriptor: NormalizedProtocolDescriptor; model: DeviceModelDefinition } | null {
    for (const desc of this._descriptors) {
      const model = desc.supportedModels.find((m) => m.id === modelId);
      if (model) {
        return { descriptor: desc, model };
      }
    }
    return null;
  }

  /**
   * Aggregate all Bluetooth RFCOMM service class UUIDs across registered serial protocols.
   */
  getSerialServiceClassIds(): string[] {
    const ordered = this._descriptors
      .filter((d) => d.transportType === 'serial')
      .sort((a, b) => b.priority - a.priority);

    const seen = new Set<string>();
    const out: string[] = [];
    for (const desc of ordered) {
      for (const uuid of desc.serialServiceClassIds) {
        if (!seen.has(uuid)) {
          seen.add(uuid);
          out.push(uuid);
        }
      }
    }
    return out;
  }

  /**
   * Find the highest-priority protocol matching the connected transport's metadata
   * and return a freshly instantiated driver.
   */
  resolveDriver(
    transportMetadata: Partial<TransportMetadata> = {}
  ): { descriptor: NormalizedProtocolDescriptor; driver: DeviceDriver } | null {
    const transportType = transportMetadata.transportType ?? 'serial';
    const uuid = transportMetadata.bluetoothServiceClassId
      ? String(transportMetadata.bluetoothServiceClassId).toLowerCase()
      : null;

    const fullMeta: TransportMetadata = {
      transportType,
      bluetoothServiceClassId: transportMetadata.bluetoothServiceClassId ?? null,
      portInfo: transportMetadata.portInfo ?? {},
    };

    const candidates = this._descriptors
      .filter((desc) => desc.transportType === transportType)
      .filter((desc) => {
        if (typeof desc.matches === 'function') {
          return Boolean(desc.matches(fullMeta));
        }
        if (uuid && desc.serialServiceClassIds.length > 0) {
          return desc.serialServiceClassIds.includes(uuid);
        }
        return true;
      })
      .sort((a, b) => b.priority - a.priority);

    if (candidates.length === 0) {
      return null;
    }

    const selected = candidates[0];
    return {
      descriptor: selected,
      driver: selected.createDriver(),
    };
  }
}
