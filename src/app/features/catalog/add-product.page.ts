import { priceOrigin } from '../comparison/price-origin';
import { RealtimeService } from '../../core/realtime/realtime.service';
import { NearbyResults, ShoppingZone } from '../../core/models';
import { CatalogSearchField } from './catalog-search-field';
import { individualStores, localStores, storeIds, storeLabel, storeSelection } from '../../core/models/stores';
import { Component, OnDestroy, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner, IonToolbar } from '@ionic/angular';
import { CatalogApi } from '../../core/api/catalog.api';
import { ItemsApi } from '../../core/api/items.api';
import { ListsApi } from '../../core/api/lists.api';
import { star } from 'ionicons/icons';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { NewItem, Product, SearchResult } from '../../core/models';
import { MemberView, toMemberViews } from '../../core/models/members';
import { MeService } from '../../core/services/me.service';
import { Toast } from '../../core/services/toast.service';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { McHelp, McSegment, McCardRow, McSheet, McSkeletons, McState, McTile } from '../../shared/components';
import { ItemSheet } from '../items/item-sheet';

type View = 'idle' | 'loading' | 'results' | 'empty' | 'preparing' | 'error';

/** Añadir producto (artboard Buscar), ruta /lists/:id/add. */
@Component({
  selector: 'mc-add-product-page',
  imports: [CatalogSearchField, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner,
    McHelp, McSegment, McCardRow, McTile, McSkeletons, McState, McSheet, ItemSheet, CentsPipe],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <h1 class="mc-title-24">{{ t.title }}<mc-help topic="search" (tryExample)="onType($event)" /></h1>
        @if (store()) {
          <div class="mc-secondary">{{ storeLabel(store()) }}@if (zone(); as area) { · {{ area.postalCode }} }</div>
        }
        @if (filters().length > 1) {
          <mc-segment [options]="filters()" [value]="store()" (valueChange)="filterStore($event)" ariaLabel="Filtrar por tienda" />
        }
        @if (currentStores().includes('carrefour')) {
          <div class="mc-secondary">Carrefour · <a href="https://www.ordomarket.es/" target="_blank" rel="noopener noreferrer">Precios de referencia vía ORDO</a></div>
        }
        @if (currentStores().includes('dia')) {
          <div class="mc-secondary">Dia · Precios online de la zona de reparto. Escribe al menos 3 caracteres para buscar.</div>
        }
        @if (diaWarning() && currentStores().includes('dia')) {
          <div class="mc-secondary" role="status">{{ diaWarning() === 'NO_DELIVERY'
            ? 'Dia no ofrece reparto en esta zona. Se muestran las demás tiendas.'
            : 'No se ha podido actualizar Dia. Los resultados pueden estar incompletos.' }}</div>
        }
        <mc-catalog-search #searchInput [query]="q()" [hits]="view() === 'results' ? displayed() : []"
          [disabled]="!store() || needsPostal()" (typed)="onType($event)" />

        @switch (view()) {
          @case ('idle') {
            <mc-state icon="basket-outline" message="Escribe lo que te falta en la nevera." [actionLabel]="needsPostal() ? t.postalSave.replace('Guardar', 'Poner') : ''" (action)="postalSheet.set(true)" />
          }
          @case ('loading') { <mc-skeletons [count]="4" /> }
          @case ('preparing') { <mc-state [message]="t.preparing" [hint]="t.preparingJoke" />
            <div class="mc-center"><ion-spinner name="crescent" aria-label="Preparando el catálogo"></ion-spinner></div> }
          @case ('empty') {
            @if (canExpand()) { <p class="mc-secondary">Sin coincidencias en tus tiendas habituales.</p> }
            @else { <mc-state icon="search-outline" [message]="t.noResults(q())" /> }
          }
          @case ('error') { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="search(true)" /> }
          @case ('results') {
            @if (showSuggestions()) {
              <h2 class="mc-sheet-title">{{ t.suggestions }}</h2>
            } @else if (q().trim()) {
              <h2 class="result-count" role="status">{{ t.resultCount(total() + favorites().length) }}</h2>
            }
            <div class="mc-stack-12" (pointercancel)="$event.pointerType === 'touch' && searchInput.blur()">
              @for (p of displayed(); track p.id; let i = $index) {
                @if (p.related && (!i || !displayed()[i-1].related)) {
                  <h2 class="mc-sheet-title">{{ t.related }}</h2>
                }
                <mc-card-row [pressable]="true" role="button" tabindex="0" (click)="pick(p)" (keydown.enter)="pick(p)">
                  <mc-tile slot="start" [store]="p.store" [productId]="p.id" [src]="p.imageUrl" [name]="p.name" />
                  <span class="mc-row-title product-name">{{ p.name }}</span>
                  <span class="mc-secondary">{{ storeLabel(p.store) }} @if (p.packaging) { · {{ p.packaging }} }</span>
                  @if (p.consultedAt) { <span class="mc-secondary product-name">{{ priceOrigin({ product: p }) }}</span> }
                  @if (p.nearbyName) {
                    <span class="mc-secondary product-name">Precio de referencia · {{ p.nearbyName }}</span>
                  }
                  <span slot="end" class="mc-row-title price">
                    @if (p.favorite) {
                      <ion-icon class="favorite" [icon]="star" role="img" aria-label="Favorito"></ion-icon>
                    }
                    {{ p.unitPriceCents | cents }}
                  </span>
                </mc-card-row>
              }
            </div>
            <ion-infinite-scroll [disabled]="results().length >= total()" (ionInfinite)="more($event)">
              <ion-infinite-scroll-content loadingSpinner="crescent"></ion-infinite-scroll-content>
            </ion-infinite-scroll>
          }
        }
        @if (canExpand() && (view() === 'empty' || view() === 'results')) {
          <section class="nearby mc-stack-12" aria-live="polite">
            @if (nearby(); as data) {
              @if (otherOffers().length) {
                <h2 class="result-count">En otras tiendas cercanas</h2>
                <div class="mc-secondary">Precios de referencia. El precio y la disponibilidad pueden variar en tu tienda.</div>
                @for (offer of otherOffers(); track offer.product.id) {
                  @let p = offer.product;
                  <mc-card-row [pressable]="true" role="button" tabindex="0" (click)="pickNearby(offer)"
                    (keydown.enter)="pickNearby(offer)" (keydown.space)="$event.preventDefault(); pickNearby(offer)">
                    <mc-tile slot="start" [store]="p.store" [productId]="p.id" [src]="p.imageUrl" [name]="p.name" />
                    <span class="mc-row-title product-name">{{ p.name }}</span>
                    <span class="mc-secondary">{{ storeLabel(p.store) }} @if (p.packaging) { · {{ p.packaging }} }</span>
                    <span class="mc-secondary product-name">{{ offer.nearbyName }} · {{ distance(offer.distanceKm) }} km</span>
                    <span slot="end" class="mc-row-title price">{{ p.unitPriceCents | cents }}</span>
                  </mc-card-row>
                }
              } @else if (!data.pending && !data.partial && expandedStore() === nearbySelection()) {
                <div class="mc-secondary">No hay más coincidencias en tiendas cercanas.</div>
              }
              @if (data.pending) { <div class="mc-secondary">Se están preparando otros catálogos cercanos.</div> }
            }
            @if (nearbyBusy()) {
              <div class="mc-secondary">Buscando en tiendas cercanas…</div>
            } @else if (nearbyFailed() || nearby()?.partial || nearby()?.pending) {
              @if (nearbyFailed() || nearby()?.partial) { <div class="mc-secondary">No se pudieron consultar todas las tiendas.</div> }
              <button type="button" class="mc-link" (click)="expand()">Volver a buscar cerca</button>
            } @else if (!nearby() || expandedStore() !== nearbySelection()) {
              <button type="button" class="mc-link" (click)="expand()">Buscar también en otras tiendas cercanas</button>
            }
          </section>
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
  styles: `.nearby{margin:20px 0}.nearby button{min-height:44px;white-space:normal}
    .result-count{display:flex;align-items:center;gap:12px;margin:4px 0 0;color:var(--mc-text-muted);font-size:14px;font-weight:600}
    .result-count::after{content:"";flex:1;height:1px;background:var(--mc-divider)}
    .product-name{line-height:1.35;overflow-wrap:anywhere;text-wrap:pretty}
    .price{display:flex;flex-direction:column;align-items:flex-end;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:16px}
    .favorite{color:var(--mc-accent);font-size:14px}
    @media (hover:hover){mc-card-row:hover{background:var(--mc-surface-2)}}
    @media (max-width:400px){mc-card-row{gap:10px;padding:12px 10px}.price{font-size:15px}}`,
})
export class AddProductPage implements OnInit, OnDestroy {
  protected readonly t = S.add;
  protected readonly common = S.common;
  private readonly realtime = inject(RealtimeService);
  private unsubscribe?: () => void;
  private destroyed = false;
  private readonly catalog = inject(CatalogApi);
  private readonly itemsApi = inject(ItemsApi);
  private readonly lists = inject(ListsApi);
  protected readonly star = star;
  private readonly meSvc = inject(MeService);
  private readonly toast = inject(Toast);

  id = input.required<string>();
  private readonly searchField = viewChild.required(CatalogSearchField);
  private readonly content = viewChild(IonContent);
  readonly showSuggestions = signal(false);
  q = signal(''); view = signal<View>('idle'); error = signal('');
  results = signal<SearchResult[]>([]); total = signal(0); page = 0;
  members = signal<MemberView[]>([]);
  picked = signal<Product | null>(null);
  needsPostal = signal(false); postalSheet = signal(false); postal = signal(''); postalError = signal(''); savingPostal = signal(false);
  meId = computed(() => this.meSvc.me()?.id ?? null);

  private debounce?: ReturnType<typeof setTimeout>;
  private retry?: ReturnType<typeof setTimeout>;
  private seq = 0;
  private nearbySeq = 0;
  private nearbyRetry?: ReturnType<typeof setTimeout>;
  readonly nearby = signal<NearbyResults | null>(null);
  private readonly savedOffers = signal<NearbyResults['items']>([]);
  private reference(p: Product) { return p.store + ':' + p.externalId; }
  readonly favorites = computed(() => {
    const seen = new Set(this.results().map(p => this.reference(p)));
    const offers = [...this.savedOffers(), ...(this.nearby()?.items ?? [])];
    const favorites: SearchResult[] = [];
    for (const { product, nearbyName, nearbyCode } of offers) {
      const key = this.reference(product);
      if (!product.favorite || seen.has(key)) continue;
      seen.add(key);
      favorites.push({ ...product, nearbyName, nearbyCode });
    }
    return favorites;
  });
  readonly displayed = computed(() => {
    const results = this.results();
    if (!this.favorites().length) return results;
    const first = (p: SearchResult) => p.favorite && !p.related;
    return [...results.filter(first), ...this.favorites(), ...results.filter(p => !first(p))];
  });
  readonly otherOffers = computed(() => {
    const seen = new Set(this.displayed().map(p => this.reference(p)));
    return this.nearby()?.items.filter(o => !seen.has(this.reference(o.product))) ?? [];
  });
  readonly nearbyBusy = signal(false);
  readonly expandedStore = signal('');
  readonly nearbyFailed = signal(false);
  readonly canExpand = computed(() => !!this.nearbySelection() && /[\p{L}\d]{3}/u.test(this.q()));
  distance(km: number) { return km.toLocaleString('es-ES', { maximumFractionDigits: 1 }); }

  private resetNearby() {
    ++this.nearbySeq;
    clearTimeout(this.nearbyRetry);
    this.nearby.set(null);
    this.savedOffers.set([]);
    this.expandedStore.set('');
    this.nearbyBusy.set(false);
    this.nearbyFailed.set(false);
  }

  async expand(store = this.nearbySelection(), attempt = 0) {
    this.expandedStore.set(store);
    const seq = ++this.nearbySeq;
    clearTimeout(this.nearbyRetry);
    this.nearbyBusy.set(true);
    this.nearbyFailed.set(false);
    try {
      const data = await this.catalog.nearby(this.q().trim(), store, Number(this.id()));
      if (seq !== this.nearbySeq) return;
      this.nearby.set(data);
      if (this.view() === 'empty' && this.displayed().length) this.view.set('results');
      if (data.pending && attempt < 4) {
        this.nearbyRetry = setTimeout(() => this.expand(store, attempt + 1), 5000 * (attempt + 1));
      }
    } catch {
      if (seq === this.nearbySeq) this.nearbyFailed.set(true);
    } finally {
      if (seq === this.nearbySeq) this.nearbyBusy.set(false);
    }
  }

  pickNearby(offer: NearbyResults['items'][number]) {
    this.pick({ ...offer.product, nearbyCode: offer.nearbyCode, nearbyName: offer.nearbyName });
  }

  readonly filters = computed(() => {
    const ids = storeIds(this.selection());
    const options = individualStores.filter(s => ids.includes(s.value));
    if (options.length < 2) return options;
    return [...options, { value: this.selection(), label: ids.length === 2 ? 'Ambas' : 'Todas' }];
  });
  readonly currentStores = computed(() => storeIds(this.store()));
  readonly nearbyStores = computed(() => localStores.map(s => s.value).filter(id => this.currentStores().includes(id)));
  readonly nearbySelection = computed(() => storeSelection(this.nearbyStores()));
  readonly storeLabel = storeLabel;
  readonly priceOrigin = priceOrigin;
  readonly diaWarning = signal<string | null>(null);
  readonly selection = signal('');
  readonly store = signal('');
  readonly zone = signal<ShoppingZone | null>(null);

  filterStore(value: string) {
    this.resetNearby();
    this.store.set(value);
    this.needsPostal.set(this.currentStores().includes('mercadona') && !this.zone() && !this.meSvc.me()?.postalCode && !this.meSvc.me()?.mercadonaStoreCode);
    ++this.seq;
    clearTimeout(this.debounce);
    clearTimeout(this.retry);
    if (this.needsPostal()) {
      this.view.set('idle');
      this.postalSheet.set(true);
    } else {
      void this.search(true);
    }
  }

  private async refreshZone() {
    try {
      const list = await this.lists.get(Number(this.id()));
      if (this.destroyed || this.savingPostal()) return;
      const zone = list.zone ?? null;
      if (list.defaultStore === this.selection() && JSON.stringify(zone) === JSON.stringify(this.zone())) return;
      this.zone.set(zone);
      this.selection.set(list.defaultStore);
      this.filterStore(this.filters().some(s => s.value === this.store()) ? this.store() : list.defaultStore);
    } catch (e) {
      this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic);
      this.view.set('error');
    }
  }

  async ngOnInit() {
    try {
      const [, members, list] = await Promise.all([this.meSvc.load(), this.lists.members(Number(this.id())), this.lists.get(Number(this.id()))]);
      if (this.destroyed) return;
      this.unsubscribe ??= this.realtime.subscribe(Number(this.id()), event => {
        if (event === 'appearance') void this.refreshZone();
      });
      this.zone.set(list.zone ?? null);
      this.selection.set(list.defaultStore);
      this.members.set(toMemberViews(members));
      this.filterStore(list.defaultStore);
    } catch (e) { this.view.set('error'); this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  ngOnDestroy() { this.resetNearby(); this.destroyed = true; this.unsubscribe?.(); ++this.seq; clearTimeout(this.debounce); clearTimeout(this.retry); }

  digits(v: string) { return (v ?? '').replace(/\D/g, '').slice(0, 5); }

  clearSearch() {
    this.searchField().clear();
  }

  onType(v: string) {
    this.resetNearby();
    this.q.set(v); clearTimeout(this.debounce); clearTimeout(this.retry);
    ++this.seq;
    if (!v.trim()) return void this.search(true);
    this.view.set('loading');
    this.debounce = setTimeout(() => this.search(true), 300); // retardo de 300 ms al escribir
  }

  async search(reset: boolean) {
    const q = this.q().trim(); if (!this.store()) return void this.ngOnInit();
    if (this.store() === 'dia' && q.length > 0 && q.length < 3) return this.view.set('idle');
    let suggestions = !q && (reset || this.showSuggestions());
    const seq = ++this.seq;
    if (reset) { this.diaWarning.set(null); this.resetNearby(); this.page = 0; this.view.set('loading'); }
    try {
      let res = await this.catalog.search(q, this.page, 20, this.store(), suggestions, Number(this.id()));
      if (seq !== this.seq) return;
      if (suggestions && reset && !res.items.length) {
        suggestions = false;
        res = await this.catalog.search('', 0, 20, this.store(), false, Number(this.id()));
      }
      if (seq !== this.seq) return;
      if (reset) this.diaWarning.set(res.diaWarning ?? null);
      this.showSuggestions.set(suggestions);
      const merged = reset ? res.items : this.merge(this.results(), res.items);
      this.results.set(merged);
      if (reset) this.savedOffers.set(res.nearbyFavorites ?? []);
      this.total.set(res.total);
      if (reset && this.canExpand()) {
        const chains = this.nearbyStores();
        const missing = chains.filter(chain => !merged.some(p => !p.related && p.store === chain));
        if (missing.length) void this.expand(storeSelection(missing));
      }
      this.view.set(this.displayed().length ? 'results' : suggestions || (!q && this.store() === 'dia') ? 'idle' : 'empty');
    } catch (e) {
      if (seq !== this.seq) return;
      if (e instanceof ApiError && e.kind === 'postal-required') { this.needsPostal.set(true); this.postalSheet.set(true); this.view.set('idle'); return; }
      if (e instanceof ApiError && e.kind === 'catalog-loading') {
        if (this.store() === 'dia') {
          this.error.set('No se pudo consultar Dia. Vuelve a intentarlo en unos minutos.');
          this.view.set('error');
          return;
        }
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

  private merge(current: SearchResult[], incoming: SearchResult[]): SearchResult[] {
    const seen = new Set(current.map((p) => p.id));
    const out = [...current];
    for (const p of incoming) if (!seen.has(p.id)) { seen.add(p.id); out.push(p); }
    return out;
  }

  pick(p: Product) { this.picked.set(p); }

  async addItem(n: NewItem) {
    try {
      await this.itemsApi.add(Number(this.id()), this.meId()!, n);
      this.clearSearch();
      void this.content()?.scrollToTop();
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
      void this.search(true);
    } catch (e) {
      this.postalError.set(e instanceof ApiError ? (e.kind === 'catalog-loading' ? S.errors.catalogDown : e.status === 400 && e.userMessage === S.common.generic ? S.errors.postalInvalid : e.userMessage) : S.common.generic);
    } finally { this.savingPostal.set(false); }
  }
}
