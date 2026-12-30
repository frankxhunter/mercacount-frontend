import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Me } from '../models';

/** Perfil del usuario actual como signal compartida. */
@Injectable({ providedIn: 'root' })
export class MeService {
  private readonly http = inject(HttpClient);
  readonly me = signal<Me | null>(null);

  async load(force = false): Promise<Me> {
    const cur = this.me();
    if (cur && !force) return cur;
    const me = await firstValueFrom(this.http.get<Me>(apiUrl('/me')));
    this.me.set(me);
    return me;
  }

  async update(body: { displayName?: string; postalCode?: string; lidlStoreCode?: string; mercadonaStoreCode?: string; diaStoreCode?: string; carrefourStoreCode?: string }): Promise<Me> {
    const me = await firstValueFrom(this.http.patch<Me>(apiUrl('/me'), body));
    this.me.set(me);
    return me;
  }

  async deleteAccount() {
    await firstValueFrom(this.http.delete<void>(apiUrl('/me')));
    this.clear();
  }

  async linkGoogle(token: string, password: string) {
    const me = await firstValueFrom(this.http.post<Me>(apiUrl('/me/google'), { token, password }));
    this.me.set(me);
  }

  clear() { this.me.set(null); }
}
