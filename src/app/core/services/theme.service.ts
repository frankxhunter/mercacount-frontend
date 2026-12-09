import { Injectable, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Storage } from '../storage/key-value-store';

export type ThemeChoice = 'system' | 'dark' | 'light';
const BG = { dark: '#141B2E', light: '#FFF6EC' };

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly store = inject(Storage);
  readonly choice = signal<ThemeChoice>('dark');
  /** true si el tema efectivo es oscuro (reactivo; incluye el modo Sistema). */
  readonly dark = signal(true);
  private mql = matchMedia('(prefers-color-scheme: dark)');

  async init() {
    const saved = (await this.store.get('theme')) as ThemeChoice | null;
    this.choice.set(saved === 'system' || saved === 'light' || saved === 'dark' ? saved : 'dark');
    this.mql.addEventListener('change', () => this.apply());
    this.apply();
  }

  async set(choice: ThemeChoice) {
    this.choice.set(choice);
    await this.store.set('theme', choice);
    this.apply();
  }

  get isDark() { return this.choice() === 'dark' || (this.choice() === 'system' && this.mql.matches); }

  private apply() {
    const dark = this.isDark;
    this.dark.set(dark);
    const root = document.documentElement;
    root.classList.toggle('ion-palette-dark', dark);
    root.classList.toggle('mc-light', !dark);
    const bg = dark ? BG.dark : BG.light;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
      StatusBar.setBackgroundColor({ color: bg }).catch(() => undefined);
    }
  }
}
