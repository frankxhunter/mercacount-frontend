import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { Invitation, ShoppingList } from '../../core/models';
import { MemberView, toMemberViews } from '../../core/models/members';
import { ShareService } from '../../core/services/share.service';
import { Toast } from '../../core/services/toast.service';
import { McAvatarRow, McSkeletons, McState, McTile } from '../../shared/components';

/** Lista creada e invitar (artboard Invitar), ruta /lists/:id/invite; también desde ⋯ → Miembros e invitaciones. */
@Component({
  selector: 'mc-invite-page',
  imports: [IonContent, McTile, McAvatarRow, McSkeletons, McState],
  template: `<ion-content>
    <div class="mc-page mc-center" style="max-width:480px;align-items:stretch">
      @if (loading()) { <mc-skeletons [count]="3" /> }
      @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="init()" /> }
      @else if (list() && invitation()) {
        <div style="display:flex;justify-content:center;margin-top:8px"><mc-tile [initial]="list()!.emoji ?? list()!.name.charAt(0).toUpperCase()" aria-hidden="true" /></div>
        <div class="mc-stack-12">
          <h1 class="mc-title-26">{{ t.created(list()!.name) }}</h1>
          <p class="mc-muted" style="margin:0">{{ t.subtitle }}</p>
        </div>
        <div class="mc-info-card mc-stack-12" style="text-align:left">
          <div class="mc-secondary">{{ t.link }}</div>
          <div style="font-weight:700;word-break:break-all">{{ invitation()!.link }}</div>
          <button type="button" class="mc-btn-primary" (click)="copy()">{{ t.copy }}</button>
          <button type="button" class="mc-btn-outline" (click)="share()">{{ t.share }}</button>
        </div>
        <div class="mc-info-card" style="text-align:left">
          <div class="mc-secondary">{{ t.dictate }}</div>
          <div class="code">{{ invitation()!.code }}</div>
          <div class="mc-secondary">{{ t.expires(days()) }}</div>
        </div>
        <div class="mc-row" style="justify-content:center">
          @if (members().length <= 1) { <mc-avatar-row [members]="members()" /> <span class="mc-muted">{{ t.onlyYou }}</span> }
          @else { <mc-avatar-row [members]="members()" /> }
        </div>
        <button type="button" class="mc-btn-primary" (click)="goToList()">{{ t.goToList }}</button>
      }
    </div>
  </ion-content>`,
  styles: `.code{font-size:26px;font-weight:800;letter-spacing:4px;margin:4px 0;word-break:break-all}`,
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
  members = signal<MemberView[]>([]);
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
      const [list, members, active] = await Promise.all([this.api.get(id), this.api.members(id), this.api.invitations(id)]);
      this.list.set(list); this.members.set(toMemberViews(members));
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
