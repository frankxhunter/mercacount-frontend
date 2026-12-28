import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { InvitationQr } from '../lists/invitation-qr';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, IonBackButton, IonButtons, IonContent, IonHeader, IonToolbar } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { Invitation, ShoppingList } from '../../core/models';
import { shortDate } from '../../core/models/format';
import { MemberView, toMemberViews } from '../../core/models/members';
import { MeService } from '../../core/services/me.service';
import { ShareService } from '../../core/services/share.service';
import { Toast } from '../../core/services/toast.service';
import { McAvatar, McCardRow, McSkeletons, McState } from '../../shared/components';

/** Miembros e invitaciones, ruta /lists/:id/members (⋯ → Miembros e invitaciones). */
@Component({
  selector: 'mc-members-page',
  imports: [InvitationQr, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, McAvatar, McCardRow, McSkeletons, McState],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <h1 class="mc-title-24">{{ t.title }}</h1>
        @if (loading()) { <mc-skeletons [count]="4" /> }
        @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="load()" /> }
        @else {
          <p class="mc-section-label">{{ t.members }}</p>
          <div class="mc-stack-12">
            @for (m of members(); track m.userId) {
              <mc-card-row>
                <mc-avatar slot="start" [initial]="m.initial" [color]="m.color" [label]="m.name" />
                <span class="mc-row-title">{{ m.name }} @if (m.userId === meId()) { <span class="mc-secondary">{{ common.you }}</span> }</span>
                <span class="mc-secondary">{{ m.email }}@if (m.userId === list()?.createdBy) { · {{ t.creator }} }</span>
                @if (isCreator() && m.userId !== meId()) { <button slot="end" type="button" class="mc-link" style="min-height:44px;color:var(--mc-negative)" (click)="remove(m)">{{ t.remove }}</button> }
              </mc-card-row>
            }
          </div>

          <p class="mc-section-label">{{ t.invitations }}</p>
          <div class="mc-stack-12">
            @for (i of invitations(); track i.id) {
              <div class="mc-info-card mc-stack-12">
                <div class="mc-row">
                  <div style="flex:1">
                    <div class="code">{{ i.code }}</div>
                    <div class="mc-secondary">Caduca el {{ date(i.expiresAt) }}</div>
                  </div>
                  <button type="button" class="mc-link" style="min-height:44px" [attr.aria-expanded]="qrId() === i.id"
                    (click)="qrId.set(qrId() === i.id ? null : i.id)">{{ qrId() === i.id ? inv.hideQr : inv.showQr }}</button>
                </div>
                @if (qrId() === i.id) { <mc-invitation-qr [link]="i.link" /> }
                <div class="mc-row">
                  <button type="button" class="mc-btn-outline" style="flex:1" (click)="share(i)">{{ inv.share }}</button>
                  <button type="button" class="mc-btn-outline" style="flex:1;color:var(--mc-negative);border-color:var(--mc-negative)" (click)="revoke(i)">{{ t.revoke }}</button>
                </div>
              </div>
            }
          </div>
          <div class="mc-info-card mc-stack-12">
            <div class="mc-row">
              <label for="days" style="flex:1">{{ t.validDays }}</label>
              <input id="days" class="mc-input" style="width:84px;text-align:center" type="number" min="1" max="30" [ngModel]="days()" (ngModelChange)="setDays($event)" name="days" />
            </div>
            <button type="button" class="mc-btn-primary" [disabled]="busy()" (click)="create()">{{ t.create }}</button>
          </div>
        }
      </div>
    </ion-content>`,
  styles: `.code{font-size:22px;font-weight:800;letter-spacing:3px;word-break:break-all}`,
})
export class MembersPage implements OnInit {
  protected readonly t = S.members;
  protected readonly inv = S.invite;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly meSvc = inject(MeService);
  private readonly sharer = inject(ShareService);
  private readonly toast = inject(Toast);
  private readonly alerts = inject(AlertController);

  id = input.required<string>();
  list = signal<ShoppingList | null>(null);
  members = signal<MemberView[]>([]);
  invitations = signal<Invitation[]>([]);
  loading = signal(true); error = signal(''); busy = signal(false);
  qrId = signal<number | null>(null);
  days = signal(7);
  meId = computed(() => this.meSvc.me()?.id ?? null);
  isCreator = computed(() => this.list()?.createdBy === this.meId());

  ngOnInit() { this.load(); }
  date(iso: string) { return shortDate(iso); }
  setDays(v: number | string) { const n = Math.round(Number(v)); this.days.set(Math.min(30, Math.max(1, Number.isFinite(n) ? n : 7))); }

  async load() {
    const id = Number(this.id());
    this.loading.set(true); this.error.set('');
    try {
      const [list, members, inv] = await Promise.all([this.api.get(id), this.api.members(id), this.api.invitations(id), this.meSvc.load()]);
      this.list.set(list); this.members.set(toMemberViews(members)); this.invitations.set(inv.filter((i) => !i.revoked));
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  private fail(e: unknown) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }

  async create() {
    this.busy.set(true);
    try { const i = await this.api.createInvitation(Number(this.id()), this.days()); this.invitations.update((l) => [i, ...l]); }
    catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }

  async revoke(i: Invitation) {
    try { await this.api.revokeInvitation(Number(this.id()), i.id); this.invitations.update((l) => l.filter((x) => x.id !== i.id)); }
    catch (e) { this.fail(e); }
  }

  async share(i: Invitation) {
    const r = await this.sharer.share(`Lista «${this.list()?.name}»`, 'Únete a mi lista en MercaCount', i.link);
    if (r === 'copied') this.toast.show(S.invite.copied);
  }

  async remove(m: MemberView) {
    const a = await this.alerts.create({ header: `¿Quitar a ${m.name}?`, buttons: [{ text: S.common.cancel, role: 'cancel' }, { text: S.members.remove, role: 'destructive', handler: async () => {
      try { await this.api.removeMember(Number(this.id()), m.userId); this.members.set(toMemberViews((await this.api.members(Number(this.id()))))); } catch (e) { this.fail(e); }
    } }] });
    await a.present();
  }
}
