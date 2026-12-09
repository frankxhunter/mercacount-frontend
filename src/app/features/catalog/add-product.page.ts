import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner, IonToolbar } from '@ionic/angular';
import { CatalogApi } from '../../core/api/catalog.api';
import { ItemsApi } from '../../core/api/items.api';
import { ListsApi } from '../../core/api/lists.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { NewItem, Product } from '../../core/models';
import { MemberView, toMemberViews } from '../../core/models/members';
import { MeService } from '../../core/services/me.service';
import { Toast } from '../../core/services/toast.service';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { McCardRow, McSheet, McSkeletons, McState, McTile } from '../../shared/components';
import { ItemSheet } from '../items/item-sheet';

type View = 'idle' | 'loading' | 'results' | 'empty' | 'preparing' | 'error';

function norm(s: string): string {
  return (s ?? '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function matchScore(name: string, q: string): number {
  const n = norm(name);
  const t = norm(q);
  if (!t) return 0;
  if (n === t) return 1000;
  let score = 0;
  if (n.startsWith(t + ' ')) score = Math.max(score, 900); // "agua mineral"
  else if (n.startsWith(t)) score = Math.max(score, 800);    // "aguacate" / "agua..."
  if (n.includes(' ' + t + ' ')) score = Math.max(score, 700);
  else if (n.includes(' ' + t)) score = Math.max(score, 650);
  else if (n.includes(t)) score = Math.max(score, 500);
  // prefer closer length (more coincidence)
  score += Math.max(0, 100 - Math.abs(n.length - t.length));
  return score;
}

/** Añadir producto (artboard Buscar), ruta /lists/:id/add. */
@Component({
  selector: 'mc-add-product-page',
  imports: [FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner,
    McCardRow, McTile, McSkeletons, McState, McSheet, ItemSheet, CentsPipe],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <h1 class="mc-title-24">{{ t.title }}</h1>
        <div class="search">
          <ion-icon class="search-icon" name="search-outline" aria-hidden="true"></ion-icon>
          <input #searchInput class="mc-input" type="search" [ngModel]="q()" (ngModelChange)="onType($event)" name="q" [placeholder]="t.search" aria-label="Buscar en el catálogo" [disabled]="needsPostal()" />
          @if (q()) {
            <button type="button" class="search-clear" aria-label="Limpiar búsqueda" (click)="onType(''); searchInput.focus()">
              <ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon>
            </button>
          }
        </div>

        @switch (view()) {
          @case ('idle') {
            <mc-state icon="basket-outline" message="Escribe lo que te falta en la nevera." [actionLabel]="needsPostal() ? t.postalSave.replace('Guardar', 'Poner') : ''" (action)="postalSheet.set(true)" />
          }
          @case ('loading') { <mc-skeletons [count]="4" /> }
          @case ('preparing') { <mc-state [message]="t.preparing" [hint]="t.preparingJoke" />
            <div class="mc-center"><ion-spinner name="crescent" aria-label="Preparando el catálogo"></ion-spinner></div> }
          @case ('empty') { <mc-state icon="search-outline" [message]="t.noResults(q())" /> }
          @case ('error') { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="search(true)" /> }
          @case ('results') {
            <div class="mc-stack-12">
              @for (p of results(); track p.id) {
                <mc-card-row [pressable]="true" role="button" tabindex="0" (click)="pick(p)" (keydown.enter)="pick(p)">
                  <mc-tile slot="start" [src]="p.imageUrl" [initial]="p.name.charAt(0)" />
                  <span class="mc-row-title">{{ p.name }}</span>
                  @if (p.packaging) { <span class="mc-secondary">{{ p.packaging }}</span> }
                  <span slot="end" class="mc-row-title">{{ p.unitPriceCents | cents }}</span>
                </mc-card-row>
              }
            </div>
            <ion-infinite-scroll [disabled]="results().length >= total()" (ionInfinite)="more($event)">
              <ion-infinite-scroll-content loadingSpinner="crescent"></ion-infinite-scroll-content>
            </ion-infinite-scroll>
          }
        }
      </div>
    </ion-content>

    <mc-item-sheet [open]="!!picked()" [product]="picked()" [members]="members()" [meId]="meId()" (submitted)="addItem($event)" (closed)="picked.set(null)" />

    <mc-sheet [open]="needsPostal() && postalSheet()" [initial]="0.5" (closed)="postalSheet.set(false)">
      <h2 class="mc-sheet-title">{{ t.postalTitle }}</h2>
      <input class="mc-input" inputmode="numeric" maxlength="5" autocomplete="postal-code" [placeholder]="t.postalPlaceholder" [ngModel]="postal()" (ngModelChange)="postal.set(digits($event))" name="postal" aria-label="Código postal" (keydown.enter)="savePostal()" />
      @if (postalError()) { <div class="mc-error-text" role="alert">{{ postalError() }}</div> }
      <button type="button" class="mc-btn-primary" [disabled]="postal().length !== 5 || savingPostal()" (click)="savePostal()">{{ t.postalSave }}</button>
    </mc-sheet>`,
  styles: `.search{position:relative;display:flex;align-items:center}
    .search .mc-input{padding-inline:42px 44px}
    .search .mc-input::-webkit-search-cancel-button{display:none}
    .search-icon{position:absolute;inset-inline-start:14px;color:var(--mc-text-muted);font-size:18px;pointer-events:none}
    .search-clear{position:absolute;inset-inline-end:0;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:12px;background:transparent;color:var(--mc-text-muted);font-size:20px;cursor:pointer}`,
})
export class AddProductPage implements OnInit, OnDestroy {
  protected readonly t = S.add;
  protected readonly common = S.common;
  private readonly catalog = inject(CatalogApi);
  private readonly itemsApi = inject(ItemsApi);
  private readonly lists = inject(ListsApi);
  private readonly orders = inject(OrdersApi);
  private readonly meSvc = inject(MeService);
  private readonly toast = inject(Toast);

  id = input.required<string>();
  q = signal(''); view = signal<View>('idle'); error = signal('');
  results = signal<Product[]>([]); total = signal(0); page = 0;
  members = signal<MemberView[]>([]);
  picked = signal<Product | null>(null);
  needsPostal = signal(false); postalSheet = signal(false); postal = signal(''); postalError = signal(''); savingPostal = signal(false);
  meId = computed(() => this.meSvc.me()?.id ?? null);
  private priorityIds = new Set<number>();

  private debounce?: ReturnType<typeof setTimeout>;
  private retry?: ReturnType<typeof setTimeout>;
  private seq = 0;

  async ngOnInit() {
    try {
      const [me, members] = await Promise.all([this.meSvc.load(), this.lists.members(Number(this.id()))]);
      this.members.set(toMemberViews(members));
      if (!me.postalCode) { this.needsPostal.set(true); this.postalSheet.set(true); } // sin código postal no se deja buscar
      void this.loadPriorityIds();
    } catch (e) { this.view.set('error'); this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  private async loadPriorityIds() {
    const id = Number(this.id());
    const ids = new Set<number>();
    try {
      const [items, orders] = await Promise.all([
        this.itemsApi.list(id).catch(() => []),
        this.orders.list(id).catch(() => []),
      ]);
      for (const it of items) ids.add(it.product.id);
      for (const o of orders) for (const l of o.lines) ids.add(l.productId);
      this.priorityIds = ids;
      if (this.results().length) this.results.set(this.rank(this.results(), this.q()));
    } catch { /* no bloquea la búsqueda */ }
  }
  ngOnDestroy() { clearTimeout(this.debounce); clearTimeout(this.retry); }

  digits(v: string) { return (v ?? '').replace(/\D/g, '').slice(0, 5); }

  onType(v: string) {
    this.q.set(v); clearTimeout(this.debounce); clearTimeout(this.retry);
    if (!v.trim()) {
      ++this.seq;
      this.results.set([]);
      this.total.set(0);
      this.page = 0;
      this.error.set('');
      this.view.set('idle');
      return;
    }
    this.debounce = setTimeout(() => this.search(true), 300); // retardo de 300 ms al escribir
  }

  async search(reset: boolean) {
    const q = this.q().trim(); if (!q) return;
    const seq = ++this.seq;
    if (reset) { this.page = 0; this.view.set('loading'); }
    try {
      const res = await this.catalog.search(q, this.page, 20);
      if (seq !== this.seq) return;
      const merged = reset ? res.items : this.merge(this.results(), res.items);
      this.results.set(this.rank(merged, q));
      this.total.set(res.total);
      this.view.set(this.results().length ? 'results' : 'empty');
    } catch (e) {
      if (seq !== this.seq) return;
      if (e instanceof ApiError && e.kind === 'postal-required') { this.needsPostal.set(true); this.postalSheet.set(true); this.view.set('idle'); return; }
      if (e instanceof ApiError && e.kind === 'catalog-loading') {
        this.view.set('preparing');
        this.retry = setTimeout(() => this.search(true), 5000); // reintento cada 5 s
        return;
      }
      this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); this.view.set('error');
    }
  }

  async more(ev: Event) {
    this.page += 1;
    await this.search(false);
    (ev as CustomEvent).target && ((ev as CustomEvent).target as HTMLIonInfiniteScrollElement).complete();
  }

  private merge(current: Product[], incoming: Product[]): Product[] {
    const seen = new Set(current.map((p) => p.id));
    const out = [...current];
    for (const p of incoming) if (!seen.has(p.id)) { seen.add(p.id); out.push(p); }
    return out;
  }

  private rank(items: Product[], q: string): Product[] {
    const nq = norm(q);
    return [...items].sort((a, b) => {
      const sa = matchScore(a.name, nq);
      const sb = matchScore(b.name, nq);
      if (sa !== sb) return sb - sa;
      const pa = this.priorityIds.has(a.id) ? 1 : 0;
      const pb = this.priorityIds.has(b.id) ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return norm(a.name).localeCompare(norm(b.name));
    });
  }

  pick(p: Product) { this.picked.set(p); }

  async addItem(n: NewItem) {
    try {
      await this.itemsApi.add(Number(this.id()), this.meId()!, n);
      this.picked.set(null);
      this.toast.show(S.add.added(n.product.name));
    } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  async savePostal() {
    if (this.postal().length !== 5) return;
    this.savingPostal.set(true); this.postalError.set('');
    try {
      await this.meSvc.update({ postalCode: this.postal() });
      this.needsPostal.set(false);
      if (this.q().trim()) this.search(true);
    } catch (e) {
      this.postalError.set(e instanceof ApiError ? (e.kind === 'catalog-loading' ? S.errors.catalogDown : e.status === 400 && e.userMessage === S.common.generic ? S.errors.postalInvalid : e.userMessage) : S.common.generic);
    } finally { this.savingPostal.set(false); }
  }
}
