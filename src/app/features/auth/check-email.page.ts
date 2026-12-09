import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-check-email-page',
  imports: [IonContent, IonIcon, RouterLink],
  template: `<ion-content>
    <div class="mc-page mc-center" style="max-width:420px;align-items:center;justify-content:center;min-height:100%">
      <div class="badge"><ion-icon name="mail-outline" aria-hidden="true"></ion-icon></div>
      <h1 class="mc-title">{{ t.checkTitle }}</h1>
      <p style="margin:0">Te hemos enviado un enlace a <strong>{{ email }}</strong>. Ábrelo para activar tu cuenta.</p>
      <p class="mc-secondary" style="margin:0">{{ t.checkNote }}</p>
      <div class="mc-stack-12" style="width:100%;margin-top:12px">
        <button type="button" class="mc-btn-outline" [disabled]="left() > 0 || busy() || !canResend" (click)="resend()">{{ left() > 0 ? t.resendIn(left()) : t.resend }}</button>
        @if (error()) { <div class="mc-error-text" role="alert">{{ error() }}</div> }
        <a class="mc-link" routerLink="/register" style="min-height:44px;display:inline-flex;align-items:center;justify-content:center">{{ t.otherEmail }}</a>
        <a class="mc-link-muted" routerLink="/login" style="min-height:44px;display:inline-flex;align-items:center;justify-content:center">{{ t.backToLogin }}</a>
      </div>
    </div>
  </ion-content>`,
  styles: `.badge{width:88px;height:88px;border-radius:50%;background:var(--mc-surface);display:flex;align-items:center;justify-content:center;color:var(--mc-accent);font-size:40px}`,
})
export class CheckEmailPage implements OnDestroy {
  protected readonly t = S.auth;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Las credenciales viajan solo en el estado de navegación (memoria), nunca se guardan. */
  private creds = (this.router.getCurrentNavigation()?.extras.state ?? history.state ?? {}) as { email?: string; password?: string };
  email = this.creds.email ?? '';
  canResend = !!(this.creds.email && this.creds.password);
  left = signal(30); busy = signal(false); error = signal('');
  private timer = setInterval(() => this.left.update((n) => Math.max(0, n - 1)), 1000);

  constructor() { if (!this.email) this.router.navigateByUrl('/login', { replaceUrl: true }); }
  ngOnDestroy() { clearInterval(this.timer); }

  async resend() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.register(this.creds.email!, this.creds.password!); this.left.set(30); }
    catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
