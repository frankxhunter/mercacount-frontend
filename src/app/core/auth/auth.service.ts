import { rememberMcpRoute } from './mcp-return';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { ApiError } from '../i18n/api-error';
import { AuthResponse } from '../models';
import { Storage } from '../storage/key-value-store';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(Storage);
  private readonly router = inject(Router);

  private token: string | null = null;
  private refreshToken: string | null = null;
  private refreshing: Promise<string> | null = null;
  private expiring = false;

  firstLaunch = false;
  readonly email = signal<string | null>(null);
  readonly loggedIn = computed(() => this.email() !== null);

  /** Carga la sesión guardada (se llama al arrancar, antes de enrutar). */
  async init() {
    const [t, r, e, opened] = await Promise.all([this.store.get('token'), this.store.get('refreshToken'), this.store.get('email'), this.store.get('opened')]);
    this.firstLaunch = !opened && !e;
    if (!opened) await this.store.set('opened', '1');
    if (t && r && e) { this.token = t; this.refreshToken = r; this.email.set(e); }
  }

  get accessToken() { return this.token; }

  /** true si no hay token o si su `exp` ya pasó (con un pequeño margen por desfase de reloj). */
  isAccessTokenExpired(skewMs = 10_000): boolean {
    return this.token === null || this.expired(this.token, skewMs);
  }

  /** Decodifica el `exp` del JWT sin dependencias externas. */
  private expired(token: string, skewMs = 0): boolean {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
      const json = JSON.parse(atob(padded)) as { exp?: number };
      return typeof json.exp === 'number' && json.exp * 1000 <= Date.now() + skewMs;
    } catch {
      return false;
    }
  }

  async login(email: string, password: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>(apiUrl('/auth/login'), { email, password }));
    await this.save(res);
  }

  async loginWithGoogle(idToken: string, recoveryCode?: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>(apiUrl('/auth/google'), { token: idToken, recoveryCode }));
    await this.save(res);
  }

  /** 201 texto. Si la cuenta existe sin verificar, el backend sustituye la contraseña y reenvía el correo. */
  register(email: string, password: string) {
    return firstValueFrom(this.http.post(apiUrl('/auth/register'), { email, password }, { responseType: 'text' }));
  }

  confirmEmail(token: string) {
    return firstValueFrom(this.http.get(apiUrl('/auth/confirm-email'), { params: { token }, responseType: 'text' }));
  }

  /**
   * Renueva los tokens con una única promesa compartida: si varias peticiones
   * caducan a la vez, solo se llama una vez a /auth/refresh. El refresh rota,
   * así que siempre se guarda el nuevo.
   */
  refresh(): Promise<string> {
    if (this.refreshing) return this.refreshing;
    const current = this.refreshToken;
    if (!current) return Promise.reject(this.expire());
    this.refreshing = firstValueFrom(this.http.post<AuthResponse>(apiUrl('/auth/refresh'), { refreshToken: current }))
      .then(async (res) => {
        if (this.refreshToken !== current) throw new Error('Session changed');
        await this.save(res);
        return res.token;
      })
      .catch(async (err) => {
        // Cualquier rechazo de autenticación (401/403) invalida la sesión: no se puede recuperar.
        // Un fallo de red (status 0) se propaga sin borrar la sesión, para poder reintentar luego.
        if (this.refreshToken === current && err instanceof ApiError && (err.status === 401 || err.status === 403)) await this.expire();
        throw err;
      })
      .finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  async logout() {
    const rt = this.refreshToken;
    if (rt) { try { await firstValueFrom(this.http.post(apiUrl('/auth/logout'), { refreshToken: rt }, { responseType: 'text' })); } catch { /* no falla aunque ya no valga */ } }
    await this.expire();
  }

  /** Cierra la sesión localmente y lleva al login. Público para que el interceptor lo fuerce ante un token inválido. */
  async expire() {
    if (this.expiring) return;
    this.expiring = true;
    try {
      rememberMcpRoute(this.router.url);
      this.token = null; this.refreshToken = null; this.email.set(null);
      await Promise.all([this.store.remove('token'), this.store.remove('refreshToken'), this.store.remove('email')]);
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } finally {
      this.expiring = false;
    }
  }

  private async save(res: AuthResponse) {
    this.token = res.token; this.refreshToken = res.refreshToken; this.email.set(res.email);
    await Promise.all([this.store.set('token', res.token), this.store.set('refreshToken', res.refreshToken), this.store.set('email', res.email)]);
  }
}
