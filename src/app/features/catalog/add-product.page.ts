import { RealtimeService } from '../../core/realtime/realtime.service';
import { ShoppingZone } from '../../core/models';
import { BranchPicker } from './branch-picker';
import { CatalogSearchField } from './catalog-search-field';
import { stores, storeLabel } from '../../core/models/stores';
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
  imports: [BranchPicker, CatalogSearchField, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, IonInfiniteScroll, IonInfiniteScrollContent, IonSpinner,
    McHelp, McSegment, McCardRow, McTile, McSkeletons, McState, McSheet, ItemSheet, CentsPipe],
  template: `<ion-header><ion-toolbar style="--background:var(--mc-bg);padding-top:env(safe-area-inset-top)">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="'/lists/' + id()" text="Lista" icon="chevron-back" style="--color:var(--mc-accent);font-weight:700;text-transform:none"></ion-back-button></ion-buttons>
    </ion-toolbar></ion-header>
    <ion-content>
      <div class="mc-page" style="padding-top:8px">
        <h1 class="mc-title-24">{{ t.title }}<mc-help topic="search" (tryExample)="onType($event)" /></h1>
        @if (zone(); as area) {
          <div class="mc-secondary">Zona de esta lista · {{ area.postalCode }}</div>
        }
        @if (selection() === 'both') {
          <mc-segment [options]="stores" [value]="store()" (valueChange)="filterStore($event)" ariaLabel="Filtrar por tienda" />
        }
        @if (store() && store() !== 'lidl') {
          <mc-branch-picker [zone]="zone()" (picked)="saveZone($event)" [attr.inert]="savingPostal() ? '' : null" store="mercadona" (changed)="filterStore(store())" />
        }
        @if (store() && store() !== 'mercadona') {
          <mc-branch-picker [zone]="zone()" (picked)="saveZone($event)" [attr.inert]="savingPostal() ? '' : null" store="lidl" [label]="lidlStore()" (changed)="lidlStore.set(null); filterStore(store())" />
          <div class="mc-secondary">Precios y disponibilidad de la última consulta</div>
        }
        <mc-catalog-search #searchInput [query]="q()" [hits]="view() === 'results' ? results() : []"
          [disabled]="!store() || needsPostal()" (typed)="onType($event)" />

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
            @if (showSuggestions()) {
              <h2 class="mc-sheet-title">{{ t.suggestions }}</h2>
            } @else if (q().trim()) {
              <h2 class="result-count" role="status">{{ t.resultCount(total()) }}</h2>
            }
            <div class="mc-stack-12" (pointercancel)="$event.pointerType === 'touch' && searchInput.blur()">
              @for (p of results(); track p.id; let i = $index) {
                @if (p.related && (!i || !results()[i-1].related)) {
                  <h2 class="mc-sheet-title">{{ t.related }}</h2>
                }
                <mc-card-row [pressable]="true" role="button" tabindex="0" (click)="pick(p)" (keydown.enter)="pick(p)">
                  <mc-tile slot="start" [store]="p.store" [src]="p.imageUrl" [name]="p.name" />
                  <span class="mc-row-title product-name">{{ p.name }}</span>
                  <span class="mc-secondary">{{ storeLabel(p.store) }} @if (p.packaging) { · {{ p.packaging }} }</span>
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
      </div>
    </ion-content>

    <mc-item-sheet [open]="!!picked()" [product]="picked()" [members]="members()" [meId]="meId()" (submitted)="addItem($event)" (closed)="picked.set(null)" />

    <mc-sheet [open]="needsPostal() && postalSheet()" [initial]="0.5" (closed)="postalSheet.set(false)">
      <h2 class="mc-sheet-title">{{ t.postalTitle }}</h2>
      <input class="mc-input" inputmode="numeric" maxlength="5" autocomplete="postal-code" [placeholder]="t.postalPlaceholder" [ngModel]="postal()" (ngModelChange)="postal.set(digits($event))" name="postal" aria-label="Código postal" (keydown.enter)="savePostal()" />
      @if (postalError()) { <div class="mc-error-text" role="alert">{{ postalError() }}</div> }
      <button type="button" class="mc-btn-primary" [disabled]="postal().length !== 5 || savingPostal()" (click)="savePostal()">{{ t.postalSave }}</button>
    </mc-sheet>`,
  styles: `.result-count{display:flex;align-items:center;gap:12px;margin:4px 0 0;color:var(--mc-text-muted);font-size:14px;font-weight:600}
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

  readonly stores = stores;
  readonly storeLabel = storeLabel;
  readonly selection = signal('');
  readonly store = signal('');
  readonly zone = signal<ShoppingZone | null>(null);
  readonly lidlStore = signal<string | null>(null);

  filterStore(value: string) {
    this.store.set(value);
    this.needsPostal.set(value !== 'lidl' && !this.zone() && !this.meSvc.me()?.postalCode && !this.meSvc.me()?.mercadonaStoreCode);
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
      this.lidlStore.set(null);
      this.selection.set(list.defaultStore);
      this.filterStore(list.defaultStore === 'both' ? this.store() : list.defaultStore);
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

  ngOnDestroy() { this.destroyed = true; this.unsubscribe?.(); ++this.seq; clearTimeout(this.debounce); clearTimeout(this.retry); }

  digits(v: string) { return (v ?? '').replace(/\D/g, '').slice(0, 5); }

  clearSearch() {
    this.searchField().clear();
  }

  onType(v: string) {
    this.q.set(v); clearTimeout(this.debounce); clearTimeout(this.retry);
    ++this.seq;
    if (!v.trim()) return void this.search(true);
    this.view.set('loading');
    this.debounce = setTimeout(() => this.search(true), 300); // retardo de 300 ms al escribir
  }

  async search(reset: boolean) {
    const q = this.q().trim(); if (!this.store()) return void this.ngOnInit();
    let suggestions = !q && (reset || this.showSuggestions());
    const seq = ++this.seq;
    if (reset) { this.page = 0; this.view.set('loading'); }
    try {
      let res = await this.catalog.search(q, this.page, 20, this.store(), suggestions, Number(this.id()));
      if (seq !== this.seq) return;
      if (suggestions && reset && !res.items.length && this.store() === 'lidl') {
        suggestions = false;
        res = await this.catalog.search('', 0, 20, this.store(), false, Number(this.id()));
      }
      if (seq !== this.seq) return;
      this.showSuggestions.set(suggestions);
      this.lidlStore.set(res.lidlStore ?? null);
      const merged = reset ? res.items : this.merge(this.results(), res.items);
      this.results.set(merged);
      this.total.set(res.total);
      this.view.set(this.results().length ? 'results' : suggestions ? 'idle' : 'empty');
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

  async saveZone(zone: ShoppingZone) {
    this.savingPostal.set(true);
    try {
      const list = await this.lists.changeStore(Number(this.id()), undefined, zone);
      this.zone.set(list.zone ?? null);
      this.lidlStore.set(null);
      this.filterStore(this.store());
    } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.savingPostal.set(false); }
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
