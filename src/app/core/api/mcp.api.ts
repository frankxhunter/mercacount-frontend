import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';

export type Provider = 'mercacount' | 'mercadona';
export interface Application {
  id: string;
  clientId: string;
  clientName: string;
  scopes: string[];
}

export interface Consent extends Omit<Application, 'id'> { email: string; }

interface Product { name: string; quantity: number; }
export interface Proposal {
  previewId: string;
  clientName: string;
  expiresAt: string;
  approved: boolean;
  listId: number;
  changes: (Product & { current: number; add: number })[];
  covered: (Product & { current: number })[];
  skipped: (Product & { reason: string })[];
}

export const permissions: Record<string, string> = {
  'lists:read': 'Leer listas y artículos',
  'cart:read': 'Consultar el carrito',
  'cart:write': 'Solicitar cambios en el carrito',
  offline_access: 'Mantener el acceso entre sesiones',
};

export interface McpStatus {
  applications: Application[];
  oauthEnabled: boolean;
  writeEnabled: boolean;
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
    return firstValueFrom(this.http.delete<McpStatus>(this.url + '/' + resource + (resource === 'key' ? '?onlyKey=true' : '')));
  }
  disconnect() { return firstValueFrom(this.http.delete<McpStatus>(this.url)); }
  revoke(id: string) {
    return firstValueFrom(this.http.delete<McpStatus>(this.url + '/applications/' + encodeURIComponent(id)));
  }
  consent(ref: string) {
    return firstValueFrom(this.http.get<Consent>(this.url + '/consent/' + encodeURIComponent(ref), { withCredentials: true }));
  }
  decide(ref: string, approved: boolean, scopes: string[]) {
    return firstValueFrom(this.http.post<{ redirectUrl: string }>(this.url + '/consent/' + encodeURIComponent(ref),
      { approved, scopes }, { withCredentials: true }));
  }
  proposal(id: string) {
    return firstValueFrom(this.http.get<Proposal>(this.url + '/proposals/' + encodeURIComponent(id)));
  }
  review(id: string, approved: boolean) {
    return firstValueFrom(this.http.post<void>(this.url + '/proposals/' + encodeURIComponent(id), { approved }));
  }
  linkMercaCount() {
    return firstValueFrom(this.http.put<McpStatus>(this.url + '/mercacount', {}));
  }
  linkMercadona(refreshToken: string, deviceId?: string) {
    return firstValueFrom(this.http.put<McpStatus>(this.url + '/mercadona', { refreshToken, deviceId }));
  }
}
