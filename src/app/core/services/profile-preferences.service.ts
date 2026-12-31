import { Injectable, inject } from '@angular/core';
import { ListsApi } from '../api/lists.api';
import { Storage } from '../storage/key-value-store';
import { MeService } from './me.service';

@Injectable({ providedIn: 'root' })
export class ProfilePreferences {
  private readonly store = inject(Storage);
  private readonly me = inject(MeService);
  private readonly lists = inject(ListsApi);

  read(user: number, key: 'avatar' | 'startList') {
    return this.store.get(`profile.${user}.${key}`);
  }

  async save(user: number, key: 'avatar' | 'startList', value: string) {
    const name = `profile.${user}.${key}`;
    if (value) await this.store.set(name, value);
    else await this.store.remove(name);
    if ((await this.store.get(name) ?? '') !== value) throw new Error('Storage unavailable');
  }

  async startUrl() {
    try {
      const { id } = await this.me.load(true);
      const selected = await this.read(id, 'startList');
      if (selected) {
        const list = (await this.lists.list()).find(item => String(item.id) === selected);
        if (list) return '/lists/' + list.id;
        await this.save(id, 'startList', '');
      }
    } catch { /* La pantalla de listas permite reintentar si falla la red. */ }
    return '/lists';
  }
}
