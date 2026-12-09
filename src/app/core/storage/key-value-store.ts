import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/** Misma interfaz para web (localStorage) y nativo (Capacitor Preferences). */
export abstract class KeyValueStore {
  abstract get(key: string): Promise<string | null>;
  abstract set(key: string, value: string): Promise<void>;
  abstract remove(key: string): Promise<void>;
}

class WebStore extends KeyValueStore {
  private k(key: string) { return `mc.${key}`; }
  async get(key: string) { try { return localStorage.getItem(this.k(key)); } catch { return null; } }
  async set(key: string, value: string) { try { localStorage.setItem(this.k(key), value); } catch { /* sin almacenamiento */ } }
  async remove(key: string) { try { localStorage.removeItem(this.k(key)); } catch { /* sin almacenamiento */ } }
}

class NativeStore extends KeyValueStore {
  async get(key: string) { return (await Preferences.get({ key })).value; }
  async set(key: string, value: string) { await Preferences.set({ key, value }); }
  async remove(key: string) { await Preferences.remove({ key }); }
}

@Injectable({ providedIn: 'root' })
export class Storage extends KeyValueStore {
  private readonly impl: KeyValueStore = Capacitor.isNativePlatform() ? new NativeStore() : new WebStore();
  get(key: string) { return this.impl.get(key); }
  set(key: string, value: string) { return this.impl.set(key, value); }
  remove(key: string) { return this.impl.remove(key); }
}
