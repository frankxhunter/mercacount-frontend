import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { SessionFlow } from '../../core/services/pending-invite.service';
import { GoogleButton } from './google-button';

@Component({
  selector: 'mc-google-access',
  imports: [FormsModule, GoogleButton],
  styles: ':host{display:block}',
  template: `
    <mc-google-button [text]="register() ? 'signup_with' : 'signin_with'"
      [disabled]="busy() || disabled()" (credential)="signIn($event)" />
    @if (recovery()) {
      <div class="mc-field">
        <label for="google-recovery">Código de confirmación</label>
        <input id="google-recovery" class="mc-input" autocomplete="one-time-code" maxlength="64"
          [(ngModel)]="code" (keydown.enter)="confirm()" />
        <span class="mc-secondary">Consulta el correo de tu cuenta de MercaCount. El código caduca en 15 minutos.</span>
      </div>
      <button type="button" class="mc-btn-primary" (click)="confirm()" [disabled]="busy() || disabled() || !code.trim()">
        Confirmar acceso
      </button>
    }
    @if (error()) { <p class="mc-error-text" role="alert">{{ error() }}</p> }
  `,
})
export class GoogleAccess {
  private readonly auth = inject(AuthService);
  private readonly flow = inject(SessionFlow);
  readonly disabled = input(false);
  readonly register = input(false);
  readonly pending = output<boolean>();
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly recovery = signal('');
  protected code = '';

  protected confirm() {
    if (this.code.trim()) void this.signIn(this.recovery(), this.code.trim());
  }

  protected async signIn(token: string, recoveryCode?: string) {
    if (this.busy() || this.disabled()) return;
    this.busy.set(true);
    this.pending.emit(true);
    this.error.set('');
    if (!recoveryCode) {
      this.recovery.set('');
      this.code = '';
    }
    try {
      await this.auth.loginWithGoogle(token, recoveryCode);
      await this.flow.afterLogin();
    } catch (error) {
      if (error instanceof ApiError && error.raw === 'GOOGLE_RECOVERY_REQUIRED') this.recovery.set(token);
      else this.error.set(error instanceof ApiError ? error.userMessage : S.common.generic);
    } finally {
      this.busy.set(false);
      this.pending.emit(false);
    }
  }
}
