/**
 * Minimal zero-dependency typed EventEmitter for core, transport, and driver layers.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class EventEmitter<EventMap extends { [K in keyof EventMap]: any[] } = Record<string, unknown[]>> {
  private _listeners = new Map<keyof EventMap, Set<(...args: unknown[]) => void>>();

  on<K extends keyof EventMap>(event: K, listener: (...args: EventMap[K]) => void): () => void {
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    const fn = listener as (...args: unknown[]) => void;
    set.add(fn);
    return () => this.off(event, listener);
  }

  off<K extends keyof EventMap>(event: K, listener: (...args: EventMap[K]) => void): void {
    const set = this._listeners.get(event);
    if (!set) return;
    set.delete(listener as (...args: unknown[]) => void);
    if (set.size === 0) {
      this._listeners.delete(event);
    }
  }

  emit<K extends keyof EventMap>(event: K, ...args: EventMap[K]): void {
    const set = this._listeners.get(event);
    if (!set || set.size === 0) return;
    for (const listener of Array.from(set)) {
      listener(...args);
    }
  }

  removeAllListeners<K extends keyof EventMap>(event?: K): void {
    if (event === undefined) {
      this._listeners.clear();
    } else {
      this._listeners.delete(event);
    }
  }
}
