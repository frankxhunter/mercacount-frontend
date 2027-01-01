import { storeLabel } from '../../core/models/stores';
import { formatDate } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonToolbar } from '@ionic/angular';
import { ItemsApi } from '../../core/api/items.api';
import { ListsApi } from '../../core/api/lists.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { ListItem } from '../../core/models';
import { allocate, Draft, validAmount } from './allocation';
import { centsFromEuros, eurosFromCents } from '../../core/models/format';
import { MemberView, toMemberViews } from '../../core/models/members';
import { MeService } from '../../core/services/me.service';
import { Toast } from '../../core/services/toast.service';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { McHelp, McTile, McAvatar, McCheckRow, McSheet, McSkeletons, McState } from '../../shared/components';

interface Line { item: ListItem; checked: boolean; quantity: number; receipt?: string; }

/** Cerrar compra (artboard Cerrar), ruta /lists/:id/checkout. */
@Component({
  selector: 'mc-checkout-page',
  imports: [McHelp, McTile, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, McCheckRow, McAvatar, McSheet, McSkeletons, McState, CentsPipe],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start">
        @if (reviewing()) {
          <button type="button" class="mc-link back" [disabled]="busy()" (click)="changeStep(false)">‹ Editar compra</button>
        } @else { <ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button> }</ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <div class="mc-stack-12">
          <h1 class="mc-title-24">{{ reviewing() ? 'Reparto por persona' : t.title }}</h1>
          @if (!reviewing()) { <p class="mc-muted">{{ t.subtitle }}</p> }
        </div>
        @if (loading()) { <mc-skeletons [count]="4" /> }
        @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="load()" /> }
        @else if (lines().length === 0) { <mc-state icon="basket-outline" [message]="lists.itemsEmpty" /> }
        @else {
          @if (reviewing()) {
          <section class="mc-info-card totals">
            @for (row of summary(); track row.member.userId) {
              <details class="person">
                <summary>
                  <mc-avatar [initial]="row.member.initial" [color]="row.member.color" [label]="row.member.name" />
                  <span class="grow">{{ row.member.name }}</span>
                  <strong>{{ row.products + row.shipping | cents }}</strong>
                </summary>
                <div class="mc-secondary breakdown">
                  @for (entry of entries(); track entry.key) {
                    @if (entry.shares[row.member.userId]; as amount) {
                      <div class="mc-row"><span class="grow">{{ entry.name }}</span>{{ amount | cents }}</div>
                    }
                  }
                  @if (!row.products && !row.shipping) { Sin gastos asignados }
                </div>
              </details>
            }
            <button type="button" class="mc-row payer" (click)="payerOpen.set(true)" aria-haspopup="dialog">
              <span class="grow"><strong>{{ payer()?.name }} paga la compra</strong>
                @if (!invalidSplit() && refund()) { <span class="mc-secondary">Le deben {{ refund() | cents }}</span> }
              </span>
              <span class="mc-link">Cambiar</span>
            </button>
          </section>
          <h2 class="mc-row-title">Ajustar reparto</h2>
          <section class="mc-info-card expenses">
          @for (entry of entries(); track entry.key) {
            <div class="expense-row">
              @if (entry.product; as product) {
                <mc-tile [productId]="product.id" [src]="product.imageUrl" [name]="product.name" [store]="product.store" [size]="42" />
              } @else {
                <ion-icon name="basket-outline" aria-hidden="true" />
              }
              <details class="expense">
                <summary>
                  <span class="grow">{{ entry.title }}<span class="mc-secondary split-preview">{{ entry.preview }}</span></span>
                  <strong>{{ entry.total | cents }}</strong>
                </summary>
                <div class="editor">
                <p class="mc-secondary">Marca quién participa. Fija importes en euros o deja campos vacíos para repartir el resto.</p>
              @for (m of members(); track m.userId) {
                @let selected = entry.draft.ids.includes(m.userId);
                <div class="mc-row choice">
                  <label class="mc-row grow">
                    <input type="checkbox" [checked]="selected" (change)="toggle(entry.key, entry.draft, m.userId)" />
                    {{ m.name }}
                  </label>
                  @if (selected) {
                    <input class="mc-input amount" inputmode="decimal" [attr.aria-label]="m.name + ' · ' + entry.name + ' en euros'"
                      [placeholder]="euros(entry.shares[m.userId])" [ngModel]="entry.draft.amounts[m.userId] || ''"
                      (ngModelChange)="setAmount(entry.key, entry.draft, m.userId, $event)" /> €
                  }
                </div>
              }
              <button type="button" class="mc-link" (click)="saveDraft(entry.key, {ids: entry.draft.ids, amounts: {}})">A partes iguales</button>
                </div>
              </details>
            </div>
            @if (entry.error) { <div class="mc-error-text" role="alert">{{ entry.error }}</div> }
          }
          </section>
          <p class="mc-secondary">Los cambios solo afectan a este pedido.</p>
          } @else {
          <div class="receipt">
            @for (l of lines(); track l.item.id; let i = $index) {
              <mc-check-row [store]="l.item.product.store" [productId]="l.item.product.id" [imageUrl]="l.item.product.imageUrl" [name]="l.item.product.name + ' · ' + storeLabel(l.item.product.store)" [unitCents]="price(l)"
                [checked]="l.checked" (checkedChange)="patch(i, { checked: $event })" [quantity]="l.quantity" (quantityChange)="patch(i, { quantity: $event })" />
              @if (l.checked && (l.item.product.store !== 'mercadona' || l.item.product.consultedAt)) {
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
          }

        }
      </div>
    </ion-content>

    @if (!loading() && !error() && lines().length) {
      <div class="bar">
        @if (error2()) { <div class="mc-error-text reason" role="alert">{{ error2() }}</div> }
        @if (blocker(); as reason) { <div role="status" class="reason">{{ reason }}</div> }
        <div><div class="mc-summary-label">{{ missingPrice() ? 'Total parcial' : t.total }}</div><div class="total">{{ totalCents() | cents }}</div></div>
        <button type="button" class="mc-btn-primary" style="width:auto;flex:1;max-width:240px" [disabled]="busy() || !!blocker()" (click)="reviewing() ? confirm() : changeStep(true)">{{ reviewing() ? t.confirm : 'Revisar reparto' }}</button>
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
    .back { padding: 12px; }
    .totals,.expenses { padding: 0 14px; }
    summary,.payer { display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: 700; }
    summary::-webkit-details-marker { display:none; }
    summary::after { content: ''; width: 7px; height: 7px; border-right: 2px solid; border-bottom: 2px solid; transform: rotate(45deg); margin: 0 2px 4px; color: var(--mc-text-muted); flex:none; }
    details[open] > summary::after { transform:rotate(225deg); margin: 4px 2px 0; }
    summary strong { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .person summary { min-height: 52px; }
    .person strong { font-size: 18px; }
    .breakdown { padding: 0 0 10px 42px; line-height: 1.8; }
    .payer { text-align:left; width:100%; padding:12px 0; background:none; color:inherit; font:inherit; }
    .payer .mc-secondary { display:block; margin-top:3px; }
    .person + .person,.choice,.expense-row + .expense-row,.payer { border-top: 1px solid var(--mc-divider); }
    .expense-row { display:flex; gap:12px; }
    .expense-row > ion-icon,mc-tile { margin-top:13px; }
    .expense-row > ion-icon { width:42px; height:42px; padding:9px; box-sizing:border-box; background:var(--mc-surface-2); border-radius:12px; }
    .expense { flex:1; min-width:0; }
    .expense summary { min-height:68px; padding: 8px 0; }
    .editor { margin-left:-54px; padding:6px 0; }
    .editor p { margin-bottom:10px; }
    .choice { padding: 6px 0; }
    .grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .amount { width: 92px; text-align: right; }
    .choice label { min-height: 44px; cursor: pointer; }
    .choice input[type=checkbox] { width: 20px; height: 20px; flex: none; accent-color: var(--mc-accent); }
    .split-preview { display: block; margin-top: 5px; font-weight: 400; }
    .expense button { min-height: 44px; }
    h2,p { margin: 0; }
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
    .bar button { min-width: 135px; }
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
    if (this.shipping() && !validAmount(this.shipping())) return 'Revisa los gastos de envío.';
    if (this.totalCents() > 2147483647) return 'El total supera el máximo permitido.';
    if (this.reviewing() && this.invalidSplit()) return 'Corrige los importes del reparto antes de confirmar.';
    if (!this.purchaseDate()) return 'Elige la fecha de compra.';
    if (this.payerId() == null) return 'Elige quién ha pagado.';
    return '';
  });
  /** Total = líneas marcadas + envío. Solo para mostrar: el backend recalcula al guardar. */
  totalCents = computed(() => this.lines().filter((l) => l.checked).reduce((s, l) => s + l.quantity * this.price(l), 0) + this.shippingCents());

  readonly euros = eurosFromCents;
  reviewing = signal(false);
  private content = viewChild.required(IonContent);
  private drafts = signal<Record<string, Draft>>({});
  entries = computed(() => {
    const names = new Map(this.members().map(m => [m.userId, m.name]));
    const expense = (key: string, name: string, total: number, ids: number[], line?: Line) => {
      const draft = this.drafts()[key] ?? { ids, amounts: {} };
      const result = allocate(total, draft);
      const title = line ? line.quantity + ' × ' + line.item.product.name : name;
      const participants = draft.ids.map(id => names.get(id));
      const compact = participants.length > 2 ? participants.length + ' personas' : participants.join(' y ');
      return { key, name, title, product: line?.item.product, preview: compact || 'Sin asignar', ...result };
    };
    const entries = this.lines().filter(l => l.checked).map(l => {
      const ids = l.item.participantIds.filter(id => names.has(id));
      return expense(String(l.item.id), l.quantity + ' × ' + l.item.product.name + ' · ' + storeLabel(l.item.product.store),
        l.quantity * this.price(l), ids.length ? ids : [this.payerId()!], l);
    });
    if (this.shippingCents()) entries.unshift(expense('shipping', this.t.shipping, this.shippingCents(), [...names.keys()]));
    return entries;
  });
  invalidSplit = computed(() => this.entries().some(e => e.error));
  summary = computed(() => this.members().map(member => {
    let products = 0, shipping = 0;
    for (const e of this.entries()) {
      const amount = e.shares[member.userId] ?? 0;
      if (e.key === 'shipping') shipping = amount;
      else products += amount;
    }
    return { member, products, shipping };
  }));
  refund = computed(() => this.summary().reduce((sum, row) =>
    row.member.userId === this.payerId() ? sum : sum + row.products + row.shipping, 0));

  saveDraft(key: string, draft: Draft) {
    this.drafts.update(all => ({ ...all, [key]: draft }));
  }

  toggle(key: string, draft: Draft, id: number) {
    const ids = draft.ids.includes(id) ? draft.ids.filter(i => i !== id) : [...draft.ids, id];
    this.saveDraft(key, { ids, amounts: { ...draft.amounts, [id]: '' } });
  }

  setAmount(key: string, draft: Draft, id: number, value: string) {
    this.saveDraft(key, { ...draft, amounts: { ...draft.amounts, [id]: value } });
  }

  changeStep(review: boolean) {
    this.reviewing.set(review);
    this.error2.set('');
    void this.content().scrollToTop();
  }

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
    if (!this.reviewing() || this.busy() || this.blocker()) return;
    this.busy.set(true); this.error2.set('');
    try {
      const shares = new Map(this.entries().map(e => [e.key, e.shares]));
      await this.ordersApi.create(Number(this.id()), {
        purchaseDate: this.purchaseDate(), paidBy: this.payerId()!, shippingCents: this.shippingCents(),
        shippingShares: shares.get('shipping'),
        lines: this.lines().filter((l) => l.checked).map((l) => ({ itemId: l.item.id, shares: shares.get(String(l.item.id)), quantity: l.quantity, unitPriceCents: l.receipt?.trim() ? this.price(l) : undefined })),
      });
      await this.router.navigate(['/lists', this.id()], { queryParams: { tab: 'pedidos' }, replaceUrl: true });
      this.toast.show(S.checkout.saved, { purchase: true });
    } catch (e) { this.error2.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
