import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { Consent, McpApi, permissions } from '../../core/api/mcp.api';
import { McSkeletons } from '../../shared/components';

export function approvedCallback(value: string) {
  const url = new URL(value);
  if (url.username || url.password ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1'))) {
    throw new Error('Destino inválido');
  }
  return url.href;
}

@Component({
  selector: 'mc-mcp-consent',
  imports: [IonContent, McSkeletons, RouterLink],
  styleUrl: './mcp.page.scss',
  template: `<ion-content>
    <div class="mc-page email">
      <header>
        <p class="mc-section-label">MercaCount · Servidor MCP</p>
        <h1 class="mc-title">Autorizar acceso</h1>
      </header>
      @if (error()) {
        <p class="mc-error-text" role="alert">{{ error() }}</p>
        <a routerLink="/profile/integrations/mcp" class="mc-link">Ir a mis conexiones</a>
      } @else if (request(); as app) {
        <section class="mc-info-card mc-stack-12">
          <h2 class="mc-sheet-title">{{ app.clientName }}</h2>
          <p class="mc-secondary">{{ app.clientId }}</p>
          <p>Solicita acceso a <strong>{{ app.email }}</strong>.</p>
        </section>
        <section class="mc-stack-12" aria-labelledby="scopes">
          <h2 class="mc-section-label" id="scopes">Elige los permisos</h2>
          @for (scope of app.scopes; track scope) {
            <label class="mc-info-card mc-row">
              <input type="checkbox" [checked]="selected().includes(scope)" [disabled]="busy() || blocked(scope)"
                (change)="toggle(scope)" />
              <span class="mc-stack-12">
                <strong>{{ labels[scope] }}</strong>
                @switch (scope) {
                  @case ('lists:read') { <span class="mc-secondary">La consulta puede reactivar artículos recurrentes vencidos. Se vinculará MercaCount si hace falta.</span> }
                  @case ('cart:read') { <span class="mc-secondary">Vincula Mercadona desde tu perfil. El asistente nunca recibe las credenciales de la tienda.</span> }
                  @case ('lists:write') { <span class="mc-secondary">El asistente podrá añadir y quitar artículos sin otra confirmación. Si pide fijar una cantidad exacta, revisarás todos los cambios juntos.</span> }
                  @case ('cart:write') { <span class="mc-secondary">Requiere ambas lecturas y tu aprobación para cada propuesta. Sin pedidos ni pagos.</span> }
                  @case ('offline_access') { <span class="mc-secondary">Permite renovar el acceso sin volver a iniciar sesión.</span> }
                }
              </span>
            </label>
          }
        </section>
        <p class="mc-secondary">Una sesión renovable caduca tras 90 días sin renovarse. Puedes retirar el acceso en Perfil → Integraciones → Servidor MCP.</p>
        <button class="mc-btn-primary" [disabled]="busy() || !canApprove()" (click)="decide(true)">Autorizar acceso</button>
        <button class="mc-btn-outline" [disabled]="busy()" (click)="decide(false)">Cancelar</button>
      } @else { <mc-skeletons [count]="3" /> }
    </div>
  </ion-content>`,
  styles: 'input { flex: none; width: 21px; height: 21px; accent-color: var(--mc-accent); } label {cursor: pointer;}',
})
export class McpConsentPage {
  private readonly api = inject(McpApi);
  private readonly route = inject(ActivatedRoute);
  private ref = '';
  private visit = 0;
  readonly labels = permissions;
  readonly request = signal<Consent | null>(null);
  readonly selected = signal<string[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly canApprove = computed(() => this.selected().some(scope => scope === 'lists:read' || scope === 'cart:read'));

  async ionViewWillEnter() {
    const visit = ++this.visit;
    this.error.set('');
    this.busy.set(false);
    this.ref = this.route.snapshot.paramMap.get('reference') || '';
    try {
      if (!/^[\w-]{1,256}$/.test(this.ref)) throw new Error();
      const request = await this.api.consent(this.ref);
      if (visit !== this.visit) return;
      if (request.scopes.some(scope => !Object.hasOwn(permissions, scope))) throw new Error();
      this.request.set(request);
      this.selected.set(request.scopes.filter(s => s === 'lists:read' ||
        (s === 'lists:write' && request.scopes.includes('lists:read'))));
    } catch {
      if (visit === this.visit) this.error.set('Solicitud no disponible. Inicia la conexión de nuevo en el mismo navegador.');
    }
  }

  ionViewWillLeave() {
    this.visit++;
    this.request.set(null);
    this.selected.set([]);
  }

  blocked(scope: string) {
    if (scope === 'lists:write') return !this.selected().includes('lists:read');
    return scope === 'cart:write' && !(this.selected().includes('lists:read') && this.selected().includes('cart:read'));
  }

  toggle(scope: string) {
    if (this.blocked(scope) || !this.request()?.scopes.includes(scope)) return;
    this.selected.update(all => all.includes(scope) ? all.filter(s => s !== scope) : [...all, scope]);
    if (this.blocked('lists:write')) this.selected.update(all => all.filter(s => s !== 'lists:write'));
    if (this.blocked('cart:write')) this.selected.update(all => all.filter(s => s !== 'cart:write'));
  }

  async decide(approved: boolean) {
    if (this.busy() || !this.request() || (approved && !this.canApprove())) return;
    const visit = this.visit;
    this.busy.set(true);
    try {
      const result = await this.api.decide(this.ref, approved, approved ? this.selected() : []);
      if (visit === this.visit) location.replace(approvedCallback(result.redirectUrl));
    } catch {
      if (visit === this.visit) this.error.set('No se pudo completar la conexión. Revisa tus aplicaciones antes de volver a intentarlo.');
    }
  }
}
