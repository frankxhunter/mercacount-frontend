import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

export type ListEventType = 'items' | 'orders' | 'members' | 'appearance';
type Handler = (type: ListEventType) => void;

/**
 * Cliente STOMP mínimo sobre WebSocket nativo (sin dependencias). Se conecta a `/ws`, autentica en el frame CONNECT
 * y se suscribe a `/topic/lists/{id}`. El servidor solo envía el tipo de cambio; el componente recarga por HTTP.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly auth = inject(AuthService);

  private socket: WebSocket | null = null;
  private connected = false;
  private connecting = false;
  private buffer = '';
  private nextSubId = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private needRefresh = false;

  private readonly handlers = new Map<number, Set<Handler>>();
  private readonly subscriptions = new Map<number, string>();

  /** Devuelve la función para darse de baja. */
  subscribe(listId: number, handler: Handler): () => void {
    let set = this.handlers.get(listId);
    if (!set) {
      set = new Set();
      this.handlers.set(listId, set);
    }
    set.add(handler);
    if (this.connected) this.sendSubscribe(listId);
    else void this.connect();

    return () => {
      const current = this.handlers.get(listId);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(listId);
        this.sendUnsubscribe(listId);
        if (this.handlers.size === 0) this.disconnect();
      }
    };
  }

  private async connect() {
    if (this.connected || this.connecting || this.handlers.size === 0) return;
    this.connecting = true;

    const token = await this.freshToken();
    if (!token || this.handlers.size === 0) {
      this.connecting = false;
      return;
    }

    const url = `${environment.apiUrl.replace(/^http/, 'ws')}/ws`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.connecting = false;
      this.scheduleReconnect();
      return;
    }

    this.socket = socket;
    socket.onopen = () => this.sendFrame('CONNECT', {
      'accept-version': '1.2',
      'heart-beat': '0,0',
      Authorization: `Bearer ${token}`,
    });
    socket.onmessage = (event) => this.receive(String(event.data));
    socket.onerror = () => socket.close();
    socket.onclose = () => {
      if (this.socket === socket) this.socket = null;
      this.connected = false;
      this.connecting = false;
      this.subscriptions.clear();
      this.scheduleReconnect();
    };
  }

  private async freshToken(): Promise<string | null> {
    let token = this.auth.accessToken;
    if (!token) return null;
    if (this.needRefresh || this.expired(token)) {
      this.needRefresh = false;
      try {
        token = await this.auth.refresh();
      } catch {
        return null;
      }
    }
    return token;
  }

  /** Decodifica el `exp` del JWT para renovarlo antes de reconectar. */
  private expired(token: string): boolean {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
      const json = JSON.parse(atob(padded)) as { exp?: number };
      return typeof json.exp === 'number' && json.exp * 1000 <= Date.now() + 5000;
    } catch {
      return false;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer || this.handlers.size === 0) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, 3000);
  }

  private disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    this.connected = false;
    this.connecting = false;
    this.buffer = '';
    this.subscriptions.clear();
    socket?.close();
  }

  private receive(chunk: string) {
    this.buffer += chunk;
    let end = this.buffer.indexOf('\u0000');
    while (end !== -1) {
      const frame = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end + 1);
      this.handleFrame(frame.replace(/^\n+/, ''));
      end = this.buffer.indexOf('\u0000');
    }
  }

  private handleFrame(frame: string) {
    if (!frame) return;

    const split = frame.indexOf('\n\n');
    const head = split === -1 ? frame : frame.slice(0, split);
    const body = split === -1 ? '' : frame.slice(split + 2);
    const lines = head.split('\n');
    const command = lines.shift()?.trim() ?? '';
    const headers: Record<string, string> = {};
    for (const line of lines) {
      const colon = line.indexOf(':');
      if (colon > 0) headers[line.slice(0, colon)] = line.slice(colon + 1);
    }

    if (command === 'CONNECTED') {
      this.connected = true;
      this.connecting = false;
      this.subscriptions.clear();
      for (const listId of this.handlers.keys()) this.sendSubscribe(listId);
    } else if (command === 'MESSAGE') {
      const match = /\/topic\/lists\/(\d+)/.exec(headers['destination'] ?? '');
      if (!match) return;
      let type: ListEventType = 'items';
      try {
        const parsed = JSON.parse(body) as { type?: ListEventType };
        if (parsed.type === 'items' || parsed.type === 'orders' || parsed.type === 'members' || parsed.type === 'appearance') type = parsed.type;
      } catch { /* cuerpo no JSON: se trata como cambio de artículos */ }
      for (const handler of this.handlers.get(Number(match[1])) ?? []) handler(type);
    } else if (command === 'ERROR') {
      this.needRefresh = true;
      this.socket?.close();
    }
  }

  private sendSubscribe(listId: number) {
    if (!this.connected || this.subscriptions.has(listId)) return;
    const id = `sub-${++this.nextSubId}`;
    this.subscriptions.set(listId, id);
    this.sendFrame('SUBSCRIBE', { id, destination: `/topic/lists/${listId}` });
  }

  private sendUnsubscribe(listId: number) {
    const id = this.subscriptions.get(listId);
    if (!id) return;
    this.subscriptions.delete(listId);
    if (this.connected) this.sendFrame('UNSUBSCRIBE', { id });
  }

  private sendFrame(command: string, headers: Record<string, string>, body = '') {
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const head = [command, ...Object.entries(headers).map(([key, value]) => `${key}:${value}`)].join('\n');
    socket.send(`${head}\n\n${body}\u0000`);
  }
}
