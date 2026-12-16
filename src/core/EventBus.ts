type Listener<T> = (payload: T) => void;

/**
 * Instance-scoped, strongly typed EventBus.
 * Avoids static singleton overuse by being owned and injected via ServiceContainer.
 */
export class EventBus<TMap extends object> {
  private readonly listeners = new Map<keyof TMap, Set<Listener<unknown>>>();

  public subscribe<K extends keyof TMap>(event: K, listener: Listener<TMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<Listener<unknown>>();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      this.unsubscribe(event, listener);
    };
  }

  public unsubscribe<K extends keyof TMap>(event: K, listener: Listener<TMap[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener as Listener<unknown>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  public publish<K extends keyof TMap>(event: K, payload: TMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    // Iterate snapshot so handlers can safely unsubscribe during dispatch
    for (const listener of Array.from(set)) {
      (listener as Listener<TMap[K]>)(payload);
    }
  }

  public listenerCount<K extends keyof TMap>(event: K): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  public clear(): void {
    this.listeners.clear();
  }
}
