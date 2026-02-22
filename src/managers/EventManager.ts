// Typed Event Manager - Custom event bus with type safety

import type { GameEventKey, GameEventListener, GameEventPayload } from '../types/Events';

// Using Map for better type handling
class EventManager {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private listeners: Map<GameEventKey, Set<GameEventListener<any>>> = new Map();
  private static instance: EventManager;

  private constructor() {}

  static getInstance(): EventManager {
    if (!EventManager.instance) {
      EventManager.instance = new EventManager();
    }
    return EventManager.instance;
  }

  on<K extends GameEventKey>(event: K, listener: GameEventListener<K>): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
  }

  off<K extends GameEventKey>(event: K, listener: GameEventListener<K>): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
    }
  }

  emit<K extends GameEventKey>(event: K, payload: GameEventPayload<K>): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach((listener) => {
        try {
          listener(payload);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  once<K extends GameEventKey>(event: K, listener: GameEventListener<K>): void {
    const onceListener: GameEventListener<K> = (payload) => {
      this.off(event, onceListener);
      listener(payload);
    };
    this.on(event, onceListener);
  }

  removeAllListeners(event?: GameEventKey): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }

  // Debug: List all registered events
  getRegisteredEvents(): GameEventKey[] {
    return Array.from(this.listeners.keys());
  }
}

export const eventManager = EventManager.getInstance();
export default EventManager;
