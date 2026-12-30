import { storeLabel } from '../../core/models/stores';
import { formatDate } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonToolbar } from '@ionic/angular';
import { ItemsApi } from '../../core/api/items.api';
import { ListsApi } from '../../core/api/lists.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { ListItem } from '../../core/models';
import { centsFromEuros } from '../../core/models/format';
import { MemberView, toMemberViews } from '../../core/models/members';
import { MeService } from '../../core/services/me.service';
import { Toast } from '../../core/services/toast.service';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { McHelp, McAvatar, McCheckRow, McSheet, McSkeletons, McState } from '../../shared/components';

interface Line { item: ListItem; checked: boolean; quantity: number; receipt?: string; }

/** Cerrar compra (artboard Cerrar), ruta /lists/:id/checkout. */
@Component({
  selector: 'mc-checkout-page',
  imports: [McHelp, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, McCheckRow, McAvatar, McSheet, McSkeletons, McState, CentsPipe],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <div class="mc-stack-12">
          <h1 class="mc-title-24">{{ t.title }}</h1>
          <p class="mc-muted" style="margin:0">{{ t.subtitle }}</p>
        </div>
        @if (loading()) { <mc-skeletons [count]="4" /> }
        @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="load()" /> }
        @else if (lines().length === 0) { <mc-state icon="basket-outline" [message]="lists.itemsEmpty" /> }
        @else {
          <div class="receipt">
            @for (l of lines(); track l.item.id; let i = $index) {
              <mc-check-row [store]="l.item.product.store" [productId]="l.item.product.id" [imageUrl]="l.item.product.imageUrl" [name]="l.item.product.name + ' · ' + storeLabel(l.item.product.store)" [unitCents]="price(l)"
                [checked]="l.checked" (checkedChange)="patch(i, { checked: $event })" [quantity]="l.quantity" (quantityChange)="patch(i, { quantity: $event })" />
              @if (l.checked && l.item.product.store !== 'mercadona') {
                <label class="mc-row mc-secondary">
                  <span class="mc-spacer">Precio por unidad (€){{ l.item.product.unitPriceCents ? ' · opcional' : ' · obligatorio' }}</span>
                  <input class="mc-input" style="width:110px;text-align:right" inputmode="decimal"
                    [attr.aria-label]="'Precio en euros de ' + l.item.product.name"
                    [placeholder]="l.item.product.unitPriceCents ? (l.item.product.unitPriceCents | cents) : '0,00'"
                    [ngModel]="l.receipt" (ngModelChange)="patch(i, { receipt: $event })" />
                </label>
              }
            }
          </div>
          <div class="mc-info-card mc-row">
            <label for="purchase-date" style="flex:1" class="mc-row-title">{{ t.purchaseDate }}</label>
            <div class="mc-input-wrap purchase-date">
              <input id="purchase-date" class="mc-input" type="date" required
                [ngModel]="purchaseDate()" (ngModelChange)="purchaseDate.set($event)" />
              <ion-icon name="calendar-outline" aria-hidden="true"></ion-icon>
            </div>
          </div>
          <div class="mc-info-card mc-row">
            <label for="ship" style="flex:1" class="mc-row-title">{{ t.shipping }}</label>
            <input id="ship" class="mc-input" style="width:110px;text-align:right" inputmode="decimal" [ngModel]="shipping()" (ngModelChange)="shipping.set($event)" name="ship" placeholder="0,00" aria-label="Gastos de envío en euros" /> €
          </div>
          <div class="mc-row"><button type="button" class="mc-info-card mc-row pays" (click)="payerOpen.set(true)" aria-haspopup="dialog">
            <span class="mc-row-title" style="flex:1">{{ t.pays }}</span>
            @if (payer(); as p) { <mc-avatar [initial]="p.initial" [color]="p.color" [label]="p.name" /><span class="mc-row-title">{{ p.name }}</span> }
            <ion-icon name="chevron-down" aria-hidden="true"></ion-icon>
          </button><mc-help topic="payer" /></div>
          @if (error2()) { <div class="mc-error-text" role="alert">{{ error2() }}</div> }
        }
      </div>
    </ion-content>

    @if (!loading() && !error() && lines().length) {
      <div class="bar">
        @if (blocker(); as reason) { <div role="status" class="reason">{{ reason }}</div> }
        <div><div class="mc-summary-label">{{ missingPrice() ? 'Total parcial' : t.total }}</div><div class="total">{{ totalCents() | cents }}</div></div>
        <button type="button" class="mc-btn-primary" style="width:auto;flex:1;max-width:240px" [disabled]="busy() || !!blocker()" (click)="confirm()">{{ t.confirm }}</button>
      </div>
    }

    <mc-sheet [open]="payerOpen()" [initial]="0.5" (closed)="payerOpen.set(false)">
      <h2 class="mc-sheet-title">{{ t.pays }}</h2>
      @for (m of members(); track m.userId) {
        <button type="button" class="mc-row pick" [class.on]="m.userId === payerId()" (click)="payerId.set(m.userId); payerOpen.set(false)">
          <mc-avatar [initial]="m.initial" [color]="m.color" [label]="m.name" /><span class="mc-row-title" style="flex:1;text-align:left">{{ m.name }}</span>
          @if (m.userId === payerId()) { <ion-icon name="checkmark" aria-hidden="true"></ion-icon> }
        </button>
      }
    </mc-sheet>`,
  styles: `
    .purchase-date { width: 166px; max-width: 60%; }
    .purchase-date input { min-width: 0; color-scheme: dark; }
    :host-context(.mc-light) .purchase-date input { color-scheme: light; }
    .purchase-date ion-icon { display: none; }
    @supports selector(input::-webkit-calendar-picker-indicator) {
      .purchase-date input { padding-right: 42px; }
      .purchase-date input::-webkit-calendar-picker-indicator {
        position: absolute; right: 0; width: 42px; height: 100%; margin: 0; padding: 0; opacity: 0; cursor: pointer;
      }
      .purchase-date ion-icon {
        display: block; position: absolute; right: 11px; font-size: 20px; color: var(--mc-accent); pointer-events: none;
      }
    }
    .pays{text-align:left;border:0;width:100%;color:var(--mc-text);font-family:var(--mc-font);cursor:pointer;min-height:56px;box-sizing:border-box}
    .receipt { background:var(--mc-surface); border:1px solid var(--mc-text-muted); border-radius:var(--mc-radius-card); }
    .receipt label { padding:0 12px 12px; }
    .receipt mc-check-row:not(:first-child) { border-top:1px dashed var(--mc-text-muted); border-top-left-radius:0; border-top-right-radius:0; }
    .reason { width:100%; font-size:14px; text-align:center; font-weight:700; }
    .bar{flex:none;flex-wrap:wrap;display:flex;align-items:center;justify-content:space-between;gap:8px 16px;padding:12px max(16px,50% - 304px) calc(12px + env(safe-area-inset-bottom));background:var(--mc-bg);border-top:1px solid var(--mc-divider)}
    .total{white-space:nowrap;font:800 24px var(--mc-display);font-variant-numeric:tabular-nums}
    .pick{background:none;border:0;min-height:48px;color:var(--mc-text);font-family:var(--mc-font);cursor:pointer;width:100%;border-radius:12px;padding:4px 8px}
    .pick.on{background:var(--mc-surface-2)}`,
})
export class CheckoutPage implements OnInit {
  readonly storeLabel = storeLabel;
  protected readonly t = S.checkout;
  protected readonly common = S.common;
  protected readonly lists = S.lists;
  private readonly itemsApi = inject(ItemsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly listsApi = inject(ListsApi);
  private readonly meSvc = inject(MeService);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);

  id = input.required<string>();
  lines = signal<Line[]>([]);
  members = signal<MemberView[]>([]);
  purchaseDate = signal(formatDate(new Date(), 'yyyy-MM-dd', 'en-US'));
  shipping = signal('');
  payerId = signal<number | null>(null);
  payerOpen = signal(false);
  loading = signal(true); error = signal(''); error2 = signal(''); busy = signal(false);

  payer = computed(() => this.members().find((m) => m.userId === this.payerId()) ?? null);
  anyChecked = computed(() => this.lines().some((l) => l.checked));
  shippingCents = computed(() => centsFromEuros(this.shipping() || '0'));
  price(line: Line): number {
    const raw = line.receipt?.trim();
    if (!raw) return line.item.product.unitPriceCents;
    return /^\d{1,7}([.,]\d{1,2})?$/.test(raw) ? centsFromEuros(raw) : 0;
  }
  missingPrice = computed(() => this.lines().some(l => l.checked && !this.price(l)));
  blocker = computed(() => {
    if (!this.anyChecked()) return 'Marca algún artículo para cerrar la compra.';
    if (this.missingPrice()) return 'Completa los precios de los artículos marcados.';
    if (!this.purchaseDate()) return 'Elige la fecha de compra.';
    if (this.payerId() == null) return 'Elige quién ha pagado.';
    return '';
  });
  /** Total = líneas marcadas + envío. Solo para mostrar: el backend recalcula al guardar. */
  totalCents = computed(() => this.lines().filter((l) => l.checked).reduce((s, l) => s + l.quantity * this.price(l), 0) + this.shippingCents());

  ngOnInit() { this.load(); }

  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const id = Number(this.id());
      const [items, members, me] = await Promise.all([this.itemsApi.list(id), this.listsApi.members(id), this.meSvc.load()]);
      this.members.set(toMemberViews(members));
      this.payerId.set(me.id); // por defecto, quien cierra la compra
      this.lines.set(items.filter((i) => i.state === 'active').map((item) => ({ item, checked: true, quantity: item.quantity })));
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  patch(i: number, p: Partial<Line>) { this.lines.update((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...p } : l))); }

  async confirm() {
    if (this.busy() || this.blocker()) return;
    this.busy.set(true); this.error2.set('');
    try {
      await this.ordersApi.create(Number(this.id()), {
        purchaseDate: this.purchaseDate(), paidBy: this.payerId()!, shippingCents: this.shippingCents(),
        lines: this.lines().filter((l) => l.checked).map((l) => ({ itemId: l.item.id, quantity: l.quantity, unitPriceCents: l.receipt?.trim() ? this.price(l) : undefined })),
      });
      await this.router.navigate(['/lists', this.id()], { queryParams: { tab: 'pedidos' }, replaceUrl: true });
      this.toast.show(S.checkout.saved, { purchase: true });
    } catch (e) { this.error2.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
