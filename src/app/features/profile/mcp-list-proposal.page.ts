import { storeLabel } from '../../core/models/stores';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { ListProposal, McpApi } from '../../core/api/mcp.api';
import { AuthService } from '../../core/auth/auth.service';
import { McSkeletons } from '../../shared/components';

@Component({
  selector: 'mc-mcp-list-proposal',
  imports: [IonContent, McSkeletons, RouterLink, DatePipe],
  styleUrl: './mcp.page.scss',
  template: `<ion-content>
    <div class="mc-page email">
      <header>
        <p class="mc-section-label">Lista de compra · {{ email() }}</p>
        <h1 class="mc-title">{{ plan()?.listName || 'Revisar cambios' }}</h1>
      </header>
      @if (error()) {
        <p class="mc-error-text" role="alert">{{ error() }}</p>
      } @else if (plan(); as p) {
        <p>Solicitud de <strong>{{ p.clientName }}</strong> para la lista #{{ p.listId }}.</p>
        @if (p.status === 'pending') {
          <p class="mc-secondary">Caduca el {{ p.expiresAt | date:'dd/MM/yyyy, HH:mm:ss' }} (hora local).</p>
        }
        <section class="mc-info-card mc-stack-12">
          <h2 class="mc-sheet-title">Cambios en la lista</h2>
          @for (line of p.changes; track $index) {
            <div>
              <strong>{{ line.name }} · {{ storeLabel(line.store) }} · {{ line.packaging || 'Formato sin confirmar' }}</strong>
              <p>{{ line.current }} → {{ line.quantity }} uds. @if (!line.quantity) { · Quitar de la lista }</p>
              @if (line.recipeAmount) { <p>Receta · {{ line.recipeAmount }}</p> }
              @if (line.separate) { <p>Compra puntual. La recurrente sigue igual.</p> }
              <p class="mc-secondary">{{ !line.quantity ? 'Se elimina para' : line.current ? 'Reparto actual' : 'Reparto' }}
                · {{ line.participants.join(', ') }}
              </p>
            </div>
          }
          <strong>Coste adicional estimado · {{ euros.format(p.additionalCents / 100) }}</strong>
          @if (p.partialEstimate) { <p>Se excluyen los formatos desconocidos del importe.</p> }
        </section>
        @if (p.covered.length) {
          <section class="mc-info-card mc-stack-12">
            <h2 class="mc-sheet-title">Ya cubierto</h2>
            @for (line of p.covered; track $index) {
              <p>{{ line.current }} × {{ line.name }} · {{ storeLabel(line.store) }} {{ line.packaging }}
                @if (line.recipeAmount) { · Receta {{ line.recipeAmount }} }
                · {{ line.participants.join(', ') }}</p>
            }
          </section>
        }
        @if (p.skipped.length) {
          <section class="mc-info-card mc-stack-12">
            <h2 class="mc-sheet-title">Se omite</h2>
            @for (reason of p.skipped; track $index) { <p>{{ reason }}</p> }
          </section>
        }
        @if (p.status === 'pending') {
          <p>Los miembros verán los cambios. El carrito de Mercadona se mantiene igual.</p>
          <button class="mc-btn-primary" [disabled]="busy()" (click)="decide(true)">Aplicar a la lista</button>
          <button class="mc-btn-outline" [disabled]="busy()" (click)="decide(false)">Cancelar propuesta</button>
        } @else { <p role="status">{{ messages[p.status] }}</p> }
      } @else { <mc-skeletons [count]="3" /> }
      <a routerLink="/lists" class="mc-link">Ir a la pantalla principal</a>
    </div>
  </ion-content>`,
})
export class McpListProposalPage {
  readonly storeLabel = storeLabel;
  private readonly api = inject(McpApi);
  private readonly route = inject(ActivatedRoute);
  private visit = 0;
  private timer?: ReturnType<typeof setTimeout>;
  readonly email = inject(AuthService).email;
  readonly plan = signal<ListProposal | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
  readonly messages = {
    applied: 'Cambios aplicados a la lista.',
    cancelled: 'Propuesta cancelada.',
    expired: 'La propuesta ha caducado. Pide otra al asistente.',
    conflict: 'La lista ha cambiado. Pide una nueva propuesta.',
    covered: 'La lista ya cubre lo solicitado.',
  };

  ionViewWillEnter() {
    this.plan.set(null);
    this.error.set('');
    return this.load();
  }

  ionViewWillLeave() {
    ++this.visit;
    clearTimeout(this.timer);
    this.plan.set(null);
  }

  decide(approved: boolean) {
    if (this.busy() || this.plan()?.status !== 'pending') return;
    return this.load(approved);
  }

  private async load(approved?: boolean) {
    const visit = ++this.visit;
    const id = this.route.snapshot.paramMap.get('id') || '';
    clearTimeout(this.timer);
    this.busy.set(true);
    try {
      if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error();
      const p = await this.api.listProposal(id, approved);
      if (visit !== this.visit) return;
      const remaining = Date.parse(p.expiresAt) - Date.now();
      if (p.proposalId !== id || !Number.isFinite(remaining)) throw new Error();
      this.plan.set(p);
      if (p.status === 'pending') {
        const expire = () => this.plan.set({ ...p, status: 'expired' });
        if (remaining <= 0) expire();
        else this.timer = setTimeout(expire, remaining);
      }
    } catch (e) {
      if (visit !== this.visit) return;
      const status = (e as { status?: number }).status;
      this.error.set(status === 409 || status === 422 ? this.messages.conflict :
        status === 403 ? 'La edición está desactivada o el permiso ya no es válido.' :
        'Propuesta no disponible. Comprueba tu cuenta y vuelve a abrir el enlace para verificar el resultado.');
    } finally {
      if (visit === this.visit) this.busy.set(false);
    }
  }
}
