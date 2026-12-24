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
  'lists:write': 'Añadir, modificar y quitar artículos de mis listas',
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
  listProposal(id: string, approved?: boolean) {
    const url = this.url + '/list-proposals/' + encodeURIComponent(id);
    return firstValueFrom(approved === undefined ? this.http.get<ListProposal>(url) : this.http.post<ListProposal>(url, { approved }));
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

interface ListChange extends Product {
  store: string;
  current: number;
  packaging?: string;
  participants: string[];
  recipeAmount?: string;
  separate: boolean;
}

export interface ListProposal {
  proposalId: string;
  listName: string;
  listId: number;
  clientName: string;
  expiresAt: string;
  changes: ListChange[];
  covered: ListChange[];
  skipped: string[];
  additionalCents: number;
  partialEstimate: boolean;
  status: 'pending' | 'applied' | 'cancelled' | 'expired' | 'conflict' | 'covered';
}
