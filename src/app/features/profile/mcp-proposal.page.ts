import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { McpApi, Proposal } from '../../core/api/mcp.api';
import { AuthService } from '../../core/auth/auth.service';
import { McSkeletons } from '../../shared/components';

@Component({
  selector: 'mc-mcp-proposal',
  imports: [IonContent, McSkeletons, RouterLink, DatePipe],
  styleUrl: './mcp.page.scss',
  template: `<ion-content>
    <div class="mc-page email">
      <header>
        <p class="mc-section-label">Mercadona · {{ email() }}</p>
        <h1 class="mc-title">Revisar el carrito</h1>
      </header>
      @if (error()) {
        <p class="mc-error-text" role="alert">{{ error() }}</p>
      } @else if (cancelled()) {
        <p role="status">Propuesta cancelada.</p>
      } @else if (proposal(); as plan) {
        <p><strong>{{ plan.clientName }}</strong> solicita añadir productos de la lista {{ plan.listId }}.</p>
        <p class="mc-secondary">Caduca el {{ plan.expiresAt | date:'dd/MM/yyyy, HH:mm:ss' }} (hora local).</p>
        <section class="mc-info-card mc-stack-12">
          <h2 class="mc-sheet-title">Cambios solicitados</h2>
          @for (item of plan.changes; track $index) {
            <div class="mc-row"><span class="mc-spacer">{{ item.name }}</span>
              <strong>+{{ item.add }}</strong><span class="mc-secondary">{{ item.current }} → {{ item.quantity }}</span></div>
          }
        </section>
        @if (plan.covered.length) {
          <section class="mc-info-card mc-stack-12">
            <h2 class="mc-sheet-title">Ya en el carrito</h2>
            @for (item of plan.covered; track $index) { <p>{{ item.current }} × {{ item.name }}</p> }
          </section>
        }
        @if (plan.skipped.length) {
          <section class="mc-info-card mc-stack-12">
            <h2 class="mc-sheet-title">Se omiten</h2>
            @for (item of plan.skipped; track $index) {
              <p>{{ item.quantity }} × {{ item.name }} · {{ item.reason }}</p>
            }
          </section>
        }
        @if (expired()) {
          <p role="status">Esta propuesta ha caducado. Pide otra al asistente.</p>
        } @else {
          @if (plan.approved) {
            <p class="linked" role="status">Propuesta aprobada. Vuelve al asistente para confirmar antes de que caduque.</p>
          } @else if (enabled()) {
            <p>El asistente podrá aplicar estos cambios una sola vez. No se realizará ningún pedido ni pago.</p>
            <button class="mc-btn-primary" [disabled]="busy()" (click)="decide(true)">Aprobar cambios</button>
          } @else { <p>Los cambios de carrito están desactivados.</p> }
          <button class="mc-btn-outline" [disabled]="busy()" (click)="decide(false)">Cancelar propuesta</button>
        }
      } @else { <mc-skeletons [count]="3" /> }
      <a routerLink="/profile/integrations/mcp" class="mc-link">Ir a mis conexiones</a>
    </div>
  </ion-content>`,
})
export class McpProposalPage {
  private readonly api = inject(McpApi);
  private readonly route = inject(ActivatedRoute);
  private visit = 0;
  private timer?: ReturnType<typeof setTimeout>;
  readonly email = inject(AuthService).email;
  readonly proposal = signal<Proposal | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly expired = signal(false);
  readonly enabled = signal(false);
  readonly cancelled = signal(false);

  async ionViewWillEnter() {
    const visit = ++this.visit;
    const id = this.route.snapshot.paramMap.get('id') || '';
    this.error.set('');
    this.cancelled.set(false);
    this.expired.set(false);
    this.busy.set(false);
    try {
      if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error();
      const [plan, status] = await Promise.all([this.api.proposal(id), this.api.status()]);
      if (visit !== this.visit) return;
      const remaining = Date.parse(plan.expiresAt) - Date.now();
      if (plan.previewId !== id || !Number.isFinite(remaining)) throw new Error();
      this.enabled.set(status.writeEnabled);
      this.proposal.set(plan);
      this.expired.set(remaining <= 0);
      if (remaining > 0) this.timer = setTimeout(() => this.expired.set(true), remaining);
    } catch {
      if (visit === this.visit) this.error.set('Propuesta no disponible. Comprueba tu cuenta o pide una nueva al asistente.');
    }
  }

  ionViewWillLeave() {
    ++this.visit;
    clearTimeout(this.timer);
    this.proposal.set(null);
  }

  async decide(approved: boolean) {
    const plan = this.proposal();
    if (!plan || this.busy() || this.expired() || this.cancelled() || (approved && (!this.enabled() || plan.approved))) return;
    const visit = this.visit;
    this.busy.set(true);
    try {
      await this.api.review(plan.previewId, approved);
      if (visit !== this.visit) return;
      if (approved) this.proposal.set({ ...plan, approved });
      else this.cancelled.set(true);
    } catch {
      if (visit === this.visit) this.error.set('No hemos podido confirmar el estado. Vuelve a abrir la propuesta para comprobarlo.');
    } finally {
      if (visit === this.visit) this.busy.set(false);
    }
  }
}
