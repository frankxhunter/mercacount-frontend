import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';

/** Agrupa miniaturas que no se han podido cargar directamente desde la tienda. */
@Injectable({ providedIn: 'root' })
export class ProductImages {
  private readonly http = inject(HttpClient);
  private readonly pending = new Map<number, ((image: string | null) => void)[]>();

  load(id: number): Promise<string | null> {
    return new Promise(resolve => {
      if (!this.pending.size) setTimeout(() => this.flush(), 40);
      const callbacks = this.pending.get(id) ?? [];
      callbacks.push(resolve);
      this.pending.set(id, callbacks);
    });
  }

  private flush() {
    const entries = Array.from(this.pending);
    this.pending.clear();
    while (entries.length) void this.fetchBatch(entries.splice(0, 10));
  }

  private async fetchBatch(entries: [number, ((image: string | null) => void)[]][]) {
    const ids = entries.map(([id]) => id).join(',');
    const images = await firstValueFrom(this.http.get<Record<number, string>>(apiUrl('/catalog/images'), {
      params: { ids },
    })).catch(() => null);
    for (const [id, callbacks] of entries) {
      const value = images?.[id];
      const image = typeof value === 'string' && value.startsWith('data:image/jpeg;base64,') ? value : null;
      callbacks.forEach(callback => callback(image));
    }
  }
}
