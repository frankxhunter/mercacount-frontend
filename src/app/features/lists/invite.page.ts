import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { Invitation, ShoppingList } from '../../core/models';
import { InvitationQr } from './invitation-qr';
import { ShareService } from '../../core/services/share.service';
import { Toast } from '../../core/services/toast.service';
import { McSkeletons, McState } from '../../shared/components';

/** Lista creada e invitar, ruta /lists/:id/invite. */
@Component({
  selector: 'mc-invite-page',
  imports: [IonContent, InvitationQr, McSkeletons, McState],
  template: `<ion-content>
    <div class="mc-page mc-center">
      @if (loading()) { <mc-skeletons [count]="3" /> }
      @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="init()" /> }
      @else if (invitation(); as invite) {
        <header>
          <div class="created">{{ t.created }}</div>
          <h1 class="mc-title-26"><span aria-hidden="true">{{ list()?.emoji }}</span> {{ list()?.name }}</h1>
        </header>
        <div class="invitation">
          <div>{{ t.subtitle }}</div>
          <mc-invitation-qr [link]="invite.link" />
          <div class="code">{{ invite.code }}</div>
          <div class="mc-secondary">{{ t.expires(days()) }}</div>
        </div>
        <div class="actions">
          <button type="button" class="mc-btn-outline" (click)="copy()">{{ t.copy }}</button>
          <button type="button" class="mc-btn-outline" (click)="share()">{{ t.share }}</button>
        </div>
        <button type="button" class="mc-btn-primary" (click)="goToList()">{{ t.goToList }}</button>
      }
    </div>
  </ion-content>`,
  styles: `
    .mc-page { max-width:420px; justify-content:safe center; gap:clamp(12px, 2.5vh, 24px); }
    .created { color:var(--mc-accent); font-weight:800; margin-bottom:4px; }
    h1 { overflow-wrap:anywhere; }
    .invitation { display:grid; gap:8px; justify-items:center; font-size:15px; }
    .code { font-size:21px; font-weight:800; letter-spacing:3px; }
    .actions { display:flex; gap:10px; }
    .actions button { font-size:15px; }
  `,
})
export class InvitePage implements OnInit {
  protected readonly t = S.invite;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly router = inject(Router);
  private readonly sharer = inject(ShareService);
  private readonly toast = inject(Toast);

  id = input.required<string>();
  list = signal<ShoppingList | null>(null);
  invitation = signal<Invitation | null>(null);
  loading = signal(true); error = signal('');

  ngOnInit() { this.init(); }

  days() {
    const ms = new Date(this.invitation()!.expiresAt).getTime() - Date.now();
    return Math.max(1, Math.ceil(ms / 86_400_000));
  }

  async init() {
    const id = Number(this.id());
    this.loading.set(true); this.error.set('');
    try {
      const [list, active] = await Promise.all([this.api.get(id), this.api.invitations(id)]);
      this.list.set(list);
      // Reutiliza una invitación activa si ya existe; si no, crea una de 7 días.
      const reusable = active.find((i) => !i.revoked && new Date(i.expiresAt) > new Date());
      this.invitation.set(reusable ?? (await this.api.createInvitation(id, 7)));
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  async copy() { if (await this.sharer.copy(this.invitation()!.link)) this.toast.show(S.invite.copied); }
  async share() {
    const r = await this.sharer.share(`Lista «${this.list()!.name}»`, 'Únete a mi lista en MercaCount', this.invitation()!.link);
    if (r === 'copied') this.toast.show(S.invite.copied);
  }
  goToList() { this.router.navigate(['/lists', this.id()], { replaceUrl: true }); }
}
