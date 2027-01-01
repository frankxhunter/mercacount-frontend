import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { GoogleAccess } from './google-access';
import { GoogleSignIn } from './google-sign-in';
import { emailValid, passwordChecks } from './password-rules';

@Component({
  selector: 'mc-register-page',
  imports: [IonContent, FormsModule, RouterLink, GoogleAccess],
  template: `<ion-content>
    <div class="mc-page" style="max-width:420px">
      <div class="mc-topbar"><a class="mc-link" routerLink="/login" style="min-height:44px;display:inline-flex;align-items:center">‹ Entrar</a></div>
      <div class="mc-stack-12">
        <h1 class="mc-title">{{ t.registerTitle }}</h1>
        <p class="mc-muted" style="margin:0">{{ t.registerSubtitle }}</p>
      </div>

      <div class="mc-field">
        <label for="reg-email">{{ t.email }}</label>
        <input id="reg-email" class="mc-input" type="email" autocomplete="email" inputmode="email" [ngModel]="email()" (ngModelChange)="email.set($event)" name="email" maxlength="40" />
      </div>
      <div class="mc-field">
        <label for="reg-password">{{ t.password }}</label>
        <div class="mc-input-wrap">
          <input id="reg-password" class="mc-input" [type]="show() ? 'text' : 'password'" autocomplete="new-password" [ngModel]="password()" (ngModelChange)="password.set($event)" name="password" style="padding-right:84px" />
          <button type="button" class="mc-input-action" (click)="show.set(!show())">{{ show() ? t.hide : t.show }}</button>
        </div>
      </div>

      <div class="mc-info-card" aria-live="polite">
        @for (r of t.rules; track r; let i = $index) {
          <div class="rule" [class.ok]="checks()[i]"><span aria-hidden="true">{{ checks()[i] ? '✓' : '○' }}</span> {{ r }}<span class="mc-visually-hidden">{{ checks()[i] ? ' (cumplida)' : ' (pendiente)' }}</span></div>
        }
      </div>

      <button type="button" class="mc-btn-primary" (click)="submit()" [disabled]="busy() || googleBusy() || !valid()">{{ t.createAccount }}</button>
      <p class="mc-secondary">Consulta cómo usamos tus datos en la <a class="mc-link" href="https://mercacount.app/privacy" target="_blank" rel="noopener noreferrer">política de privacidad</a> y cómo funciona MercaCount en los <a class="mc-link" href="https://mercacount.app/terms" target="_blank" rel="noopener noreferrer">términos de uso</a>.</p>
      @if (emailTaken()) { <div class="mc-error-text mc-center" role="alert">{{ errors.emailTaken }}. <a class="mc-link" routerLink="/login">{{ t.enter }}</a></div> }
      @else if (error()) { <div class="mc-error-text mc-center" role="alert">{{ error() }}</div> }

      @if (googleEnabled) {
        <mc-google-access [register]="true" [disabled]="busy()" (pending)="googleBusy.set($event)" />
      }
      <div class="mc-center">{{ t.haveAccount }} <a class="mc-link" routerLink="/login" style="display:inline-block;min-height:44px;line-height:44px">{{ t.enter }}</a></div>
    </div>
  </ion-content>`,
  styles: `.rule{font-size:13px;color:var(--mc-text-muted);padding:3px 0}.rule.ok{color:var(--mc-text)}.rule.ok span{color:var(--mc-positive);font-weight:800}`,
})
export class RegisterPage {
  protected readonly t = S.auth;
  protected readonly errors = S.errors;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly gsi = inject(GoogleSignIn);

  email = signal(''); password = signal(''); show = signal(false);
  busy = signal(false); error = signal(''); emailTaken = signal(false);
  protected readonly googleEnabled = this.gsi.available;
  protected readonly googleBusy = signal(false);
  checks = computed(() => passwordChecks(this.password()));
  valid = computed(() => emailValid(this.email().trim()) && this.checks().every(Boolean));

  async submit() {
    if (!this.valid() || this.busy() || this.googleBusy()) return;
    this.busy.set(true); this.error.set(''); this.emailTaken.set(false);
    try {
      await this.auth.register(this.email().trim(), this.password());
      await this.router.navigate(['/check-email'], { state: { email: this.email().trim(), password: this.password() } });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) this.emailTaken.set(true);
      else this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic);
    } finally { this.busy.set(false); }
  }

}
