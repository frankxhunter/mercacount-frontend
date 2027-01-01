import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { SessionFlow } from '../../core/services/pending-invite.service';
import { McLogo } from '../../shared/components';
import { GoogleSignIn } from './google-sign-in';
import { GoogleAccess } from './google-access';

@Component({
  selector: 'mc-login-page',
  imports: [IonContent, FormsModule, RouterLink, McLogo, GoogleAccess],
  template: `<ion-content>
    <div class="mc-page" style="max-width:420px">
      <div class="mc-center" style="margin-top:12px">@if (!error() && !unverified()) { <img class="mc-basket" style="width:min(130px,16dvh)" src="assets/brand/basket-240.webp" srcset="assets/brand/basket-480.webp 2x" width="240" height="240" alt="" /> }</div>
      <div class="mc-center"><mc-logo variant="wordmark" [width]="220" /></div>
      <div class="mc-stack-12 mc-center">
        <h1 class="mc-welcome">Bienvenido <span>de nuevo</span></h1>
        <p class="mc-muted" style="margin:0">{{ t.loginSubtitle }}</p>
      </div>

      @if (unverified()) {
        <div class="mc-info-card alt" role="alert">
          <div class="mc-row-title">{{ t.unverifiedTitle }}</div>
          <div class="mc-secondary" style="margin:4px 0 8px">{{ t.unverifiedText }}</div>
          <button type="button" class="mc-link" style="min-height:44px" (click)="resend()" [disabled]="busy() || googleBusy()">{{ t.resend }}</button>
        </div>
      }

      <div class="mc-field">
        <label for="login-email">{{ t.email }}</label>
        <input id="login-email" class="mc-input" [class.mc-invalid]="bad()" type="email" autocomplete="email" inputmode="email" [(ngModel)]="email" name="email" (keydown.enter)="submit()" />
      </div>
      <div class="mc-field">
        <label for="login-password">{{ t.password }}</label>
        <div class="mc-input-wrap">
          <input id="login-password" class="mc-input" [class.mc-invalid]="bad()" [type]="show() ? 'text' : 'password'" autocomplete="current-password" [ngModel]="password()" (ngModelChange)="password.set($event)" name="password" (keydown.enter)="submit()" style="padding-right:84px" />
          <button type="button" class="mc-input-action" (click)="show.set(!show())">{{ show() ? t.hide : t.show }}</button>
        </div>
      </div>

      <button type="button" class="mc-btn-primary" (click)="submit()" [disabled]="busy() || googleBusy() || !email || !password()">{{ t.enter }}</button>
      @if (error()) { <div class="mc-error-text mc-center" role="alert">{{ error() }}</div> }

      @if (googleEnabled) {
        <mc-google-access [disabled]="busy()" (pending)="googleBusy.set($event)" />
      }

      <div class="mc-center">{{ t.firstTime }} <a class="mc-link" routerLink="/register" style="display:inline-block;min-height:44px;line-height:44px">{{ t.createAccount }}</a></div>
      <nav class="mc-center mc-secondary" aria-label="Información de MercaCount">
        <a class="mc-link" href="https://mercacount.app/about" target="_blank" rel="noopener noreferrer">Sobre MercaCount</a> ·
        <a class="mc-link" href="https://mercacount.app/privacy" target="_blank" rel="noopener noreferrer">Privacidad</a> ·
        <a class="mc-link" href="https://mercacount.app/terms" target="_blank" rel="noopener noreferrer">Términos</a>
      </nav>
    </div>
  </ion-content>`,
})
export class LoginPage {
  protected readonly t = S.auth;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly flow = inject(SessionFlow);
  private readonly gsi = inject(GoogleSignIn);

  email = ''; password = signal('');
  show = signal(false); busy = signal(false); bad = signal(false);
  error = signal(''); unverified = signal(false);
  protected readonly googleEnabled = this.gsi.available;
  protected readonly googleBusy = signal(false);

  async submit() {
    if (this.busy() || this.googleBusy() || !this.email || !this.password()) return;
    this.busy.set(true); this.error.set(''); this.bad.set(false); this.unverified.set(false);
    try {
      await this.auth.login(this.email.trim(), this.password());
      await this.flow.afterLogin();
    } catch (e) { this.handle(e); }
    finally { this.busy.set(false); }
  }

  private handle(e: unknown) {
    if (!(e instanceof ApiError)) { this.error.set(S.common.generic); return; }
    if (e.kind === 'user-disabled') { this.unverified.set(true); return; } // hoy el backend responde 500 «User is disabled»
    if (e.status === 403) { this.bad.set(true); this.error.set(S.errors.badCredentials); return; }
    this.error.set(e.userMessage);
  }

  /** Reenviar = volver a llamar a /auth/register con el email y la contraseña escritos. */
  async resend() {
    if (this.busy() || this.googleBusy()) return;
    if (!this.email || !this.password()) { this.error.set(S.auth.emailInvalid); return; }
    this.busy.set(true);
    try {
      await this.auth.register(this.email.trim(), this.password());
      await this.router.navigate(['/check-email'], { state: { email: this.email.trim(), password: this.password() } });
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }

}
