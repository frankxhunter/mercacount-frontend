import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { SessionFlow } from '../../core/services/pending-invite.service';
import { McLogo } from '../../shared/components';
import { GoogleSignIn } from './google-sign-in';
import { passwordChecks } from './password-rules';

@Component({
  selector: 'mc-login-page',
  imports: [IonContent, FormsModule, RouterLink, McLogo],
  template: `<ion-content>
    <div class="mc-page" style="max-width:420px">
      <div class="mc-center" style="margin-top:12px"><mc-logo variant="symbol" [height]="72" /></div>
      <div class="mc-center"><mc-logo variant="wordmark" [width]="220" /></div>
      <div class="mc-stack-12 mc-center">
        <h1 class="mc-title-26">{{ t.loginTitle }}</h1>
        <p class="mc-muted" style="margin:0">{{ t.loginSubtitle }}</p>
      </div>

      @if (unverified()) {
        <div class="mc-info-card alt" role="alert">
          <div class="mc-row-title">{{ t.unverifiedTitle }}</div>
          <div class="mc-secondary" style="margin:4px 0 8px">{{ t.unverifiedText }}</div>
          <button type="button" class="mc-link" style="min-height:44px" (click)="resend()" [disabled]="busy()">{{ t.resend }}</button>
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

      @if (password()) {
        <div class="mc-info-card" aria-live="polite">
          @for (r of t.rules; track r; let i = $index) {
            <div class="rule" [class.ok]="checks()[i]"><span aria-hidden="true">{{ checks()[i] ? '✓' : '○' }}</span> {{ r }}</div>
          }
        </div>
      }

      <button type="button" class="mc-btn-primary" (click)="submit()" [disabled]="busy() || !email || !password() || !valid()">{{ t.enter }}</button>
      @if (error()) { <div class="mc-error-text mc-center" role="alert">{{ error() }}</div> }

      <div class="mc-center mc-muted">{{ t.or }}</div>
      @if (googleEnabled) { <button type="button" class="mc-btn-outline" (click)="google()" [disabled]="busy()">{{ t.google }}</button> }

      <div class="mc-center">{{ t.firstTime }} <a class="mc-link" routerLink="/register" style="display:inline-block;min-height:44px;line-height:44px">{{ t.createAccount }}</a></div>
    </div>
  </ion-content>`,
  styles: `.rule{font-size:13px;color:var(--mc-text-muted);padding:3px 0}.rule.ok{color:var(--mc-text)}.rule.ok span{color:var(--mc-positive);font-weight:800}`,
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
  checks = computed(() => passwordChecks(this.password()));
  valid = computed(() => this.checks().every(Boolean));

  async submit() {
    if (this.busy() || !this.email || !this.password() || !this.valid()) return;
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
    if (!this.email || !this.password()) { this.error.set(S.auth.emailInvalid); return; }
    this.busy.set(true);
    try {
      await this.auth.register(this.email.trim(), this.password());
      await this.router.navigate(['/check-email'], { state: { email: this.email.trim(), password: this.password() } });
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }

  async google() {
    this.busy.set(true); this.error.set('');
    try {
      const idToken = await this.gsi.getIdToken();
      await this.auth.loginWithGoogle(idToken);
      await this.flow.afterLogin();
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
