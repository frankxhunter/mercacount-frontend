import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonSpinner } from '@ionic/angular';
import { AuthService } from '../../core/auth/auth.service';
import { S } from '../../core/i18n/strings';
import { SessionFlow } from '../../core/services/pending-invite.service';
import { McLogo } from '../../shared/components';

@Component({
  selector: 'mc-join-page',
  imports: [IonContent, IonSpinner, RouterLink, McLogo],
  template: `<ion-content>
    <div class="mc-page mc-center" style="max-width:420px;align-items:center">
      @if (joining()) {
        <ion-spinner name="crescent" aria-label="Uniéndote a la lista"></ion-spinner>
      } @else {
        <div style="margin-top:24px"><mc-logo variant="symbol" [height]="72" /></div>
        <mc-logo variant="wordmark" [width]="220" />
        <h1 class="mc-title-26">{{ t.invitedTitle }}</h1>
        <p class="mc-muted" style="margin:0">{{ t.invitedSubtitle }}</p>
        <div class="mc-info-card" style="width:100%;box-sizing:border-box">
          <div class="mc-secondary">Código de invitación</div>
          <div class="code">{{ code() }}</div>
        </div>
        <div class="mc-stack-12" style="width:100%;margin-top:auto">
          <a class="mc-btn-primary" routerLink="/login" style="text-decoration:none">{{ t.enter }}</a>
          <a class="mc-btn-outline" routerLink="/register" style="text-decoration:none">{{ t.createAccount }}</a>
        </div>
      }
    </div>
  </ion-content>`,
  styles: `.code{font-size:26px;font-weight:800;letter-spacing:4px;word-break:break-all;margin-top:4px}`,
})
export class JoinPage implements OnInit {
  protected readonly t = S.auth;
  private readonly auth = inject(AuthService);
  private readonly flow = inject(SessionFlow);
  code = input.required<string>();
  joining = signal(false);

  async ngOnInit() {
    // Sin sesión: se guarda el código y se enseña la pantalla. Con sesión: se acepta directamente.
    if (this.auth.loggedIn()) { this.joining.set(true); await this.flow.accept(this.code()); return; }
    await this.flow.setPending(this.code());
  }
}
