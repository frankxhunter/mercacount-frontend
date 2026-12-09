import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon, IonSpinner } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-confirm-email-page',
  imports: [IonContent, IonIcon, IonSpinner, RouterLink],
  template: `<ion-content>
    <div class="mc-page mc-center" style="max-width:420px;align-items:center;justify-content:center;min-height:100%">
      @switch (state()) {
        @case ('loading') { <ion-spinner name="crescent" aria-label="Confirmando"></ion-spinner> }
        @case ('ok') {
          <div class="badge ok"><ion-icon name="checkmark" aria-hidden="true"></ion-icon></div>
          <h1 class="mc-title">{{ t.confirmedTitle }}</h1>
          <p class="mc-muted" style="margin:0">{{ t.confirmedText }}</p>
          <a class="mc-btn-primary" routerLink="/login" style="text-decoration:none;margin-top:12px">{{ t.enter }}</a>
        }
        @case ('error') {
          <div class="badge bad"><ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon></div>
          <h1 class="mc-title">{{ t.badLinkTitle }}</h1>
          <p class="mc-muted" style="margin:0">{{ t.badLinkText }}</p>
          <div class="mc-stack-12" style="width:100%;margin-top:12px">
            <a class="mc-btn-primary" routerLink="/login" style="text-decoration:none">{{ t.enter }}</a>
            <a class="mc-btn-outline" routerLink="/register" style="text-decoration:none">{{ t.backToRegister }}</a>
          </div>
        }
      }
    </div>
  </ion-content>`,
  styles: `.badge{width:88px;height:88px;border-radius:50%;background:var(--mc-surface);display:flex;align-items:center;justify-content:center;font-size:44px}
    .ok{color:var(--mc-positive)}.bad{color:var(--mc-negative)}`,
})
export class ConfirmEmailPage implements OnInit {
  protected readonly t = S.auth;
  private readonly auth = inject(AuthService);
  /** Query param ?token= (withComponentInputBinding). */
  token = input<string>();
  state = signal<'loading' | 'ok' | 'error'>('loading');

  async ngOnInit() {
    const tk = this.token();
    if (!tk) { this.state.set('error'); return; }
    try { await this.auth.confirmEmail(tk); this.state.set('ok'); } catch { this.state.set('error'); }
  }
}
