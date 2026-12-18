import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';

export type Provider = 'mercacount' | 'mercadona';
export interface McpStatus {
  active: boolean;
  suffix?: string;
  mercacount: boolean;
  mercadona: boolean;
}

@Injectable({ providedIn: 'root' })
export class McpApi {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('/me/mcp');

  status() { return firstValueFrom(this.http.get<McpStatus>(this.url)); }
  create() {
    return firstValueFrom(this.http.post<McpStatus & { apiKey: string }>(this.url + '/key', {}));
  }
  remove(resource: Provider | 'key') {
    return firstValueFrom(this.http.delete<McpStatus>(this.url + '/' + resource));
  }
  linkMercaCount() {
    return firstValueFrom(this.http.put<McpStatus>(this.url + '/mercacount', {}));
  }
  linkMercadona(refreshToken: string, deviceId?: string) {
    return firstValueFrom(this.http.put<McpStatus>(this.url + '/mercadona', { refreshToken, deviceId }));
  }
}
