import type { SavedDevicePreset } from './features.ts';

export const SAVED_DEVICES_STORAGE_KEY = 'soundConnect.savedDevices';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isValidPreset(value: unknown): value is SavedDevicePreset {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.name === 'string' &&
    typeof v.vendor === 'string' &&
    typeof v.modelId === 'string' &&
    typeof v.protocolId === 'string' &&
    typeof v.protocolLabel === 'string' &&
    (typeof v.serviceClassId === 'string' || v.serviceClassId === null) &&
    typeof v.lastConnectedAt === 'number'
  );
}

/**
 * Persists previously connected device presets in browser storage (localStorage).
 */
export class DevicePresetStore {
  private _storage: StorageLike | null;

  constructor(storage: StorageLike | null = null) {
    this._storage =
      storage ??
      (typeof globalThis !== 'undefined' && 'localStorage' in globalThis
        ? globalThis.localStorage
        : null);
  }

  list(): SavedDevicePreset[] {
    if (!this._storage) return [];
    try {
      const raw = this._storage.getItem(SAVED_DEVICES_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(isValidPreset)
        .sort((a, b) => b.lastConnectedAt - a.lastConnectedAt);
    } catch {
      return [];
    }
  }

  get(id: string): SavedDevicePreset | null {
    return this.list().find((p) => p.id === id) ?? null;
  }

  upsert(preset: SavedDevicePreset): SavedDevicePreset[] {
    const existing = this.list();
    const filtered = existing.filter((item) => item.id !== preset.id);
    const next = [preset, ...filtered].sort((a, b) => b.lastConnectedAt - a.lastConnectedAt);
    this._save(next);
    return next;
  }

  updateName(id: string, name: string): SavedDevicePreset[] {
    const trimmed = name.trim();
    if (!trimmed) return this.list();
    const existing = this.list();
    let changed = false;
    const next = existing.map((item) => {
      if (item.id === id && item.name !== trimmed) {
        changed = true;
        return { ...item, name: trimmed };
      }
      return item;
    });
    if (changed) {
      this._save(next);
    }
    return next;
  }

  remove(id: string): SavedDevicePreset[] {
    const next = this.list().filter((item) => item.id !== id);
    this._save(next);
    return next;
  }

  private _save(presets: SavedDevicePreset[]): void {
    if (!this._storage) return;
    try {
      this._storage.setItem(SAVED_DEVICES_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // ignore storage quota/privacy errors
    }
  }
}
