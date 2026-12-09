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

  readonly email = signal<string | null>(null);
  readonly loggedIn = computed(() => this.email() !== null);

  /** Carga la sesión guardada (se llama al arrancar, antes de enrutar). */
  async init() {
    const [t, r, e] = await Promise.all([this.store.get('token'), this.store.get('refreshToken'), this.store.get('email')]);
    if (t && r && e) { this.token = t; this.refreshToken = r; this.email.set(e); }
  }

  get accessToken() { return this.token; }

  async login(email: string, password: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>(apiUrl('/auth/login'), { email, password }));
    await this.save(res);
  }

  async loginWithGoogle(idToken: string) {
    const res = await firstValueFrom(this.http.post<AuthResponse>(apiUrl('/auth/google'), { token: idToken }));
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
      .then(async (res) => { await this.save(res); return res.token; })
      .catch(async (err) => {
        if (err instanceof ApiError && err.status === 401) await this.expire();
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

  /** Cierra la sesión localmente y lleva al login. */
  private async expire() {
    this.token = null; this.refreshToken = null; this.email.set(null);
    await Promise.all([this.store.remove('token'), this.store.remove('refreshToken'), this.store.remove('email')]);
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private async save(res: AuthResponse) {
    this.token = res.token; this.refreshToken = res.refreshToken; this.email.set(res.email);
    await Promise.all([this.store.set('token', res.token), this.store.set('refreshToken', res.refreshToken), this.store.set('email', res.email)]);
  }
}
