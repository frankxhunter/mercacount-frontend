import { Component, OnDestroy, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { IonButtons, IonContent, IonHeader, IonToolbar } from '@ionic/angular';
import { CatalogApi } from '../../core/api/catalog.api';
import { Line, Offer } from '../../core/api/comparison.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { SearchResult } from '../../core/models';
import { storeIds, storeLabel } from '../../core/models/stores';
import { McSkeletons, McState, McTile } from '../../shared/components';
import { offerSize } from './offer-size';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { CatalogSearchField } from '../catalog/catalog-search-field';

@Component({
  selector: 'mc-alternative-picker',
  imports: [IonHeader, IonButtons, IonToolbar, IonContent, CatalogSearchField, McTile, McSkeletons, McState, CentsPipe],
  templateUrl: './alternative-picker.html',
  styleUrl: './alternative-picker.scss',
})
export class AlternativePicker implements OnDestroy {
  private catalog = inject(CatalogApi);
  private content = viewChild(IonContent);
  private timer?: ReturnType<typeof setTimeout>;
  private sequence = 0;
  protected page = 0;
  readonly line = input.required<Line>();
  readonly listId = input.required<string>();
  readonly store = input.required<string>();
  readonly chains = computed(() => storeIds(this.store()));
  readonly filter = signal('');
  readonly destination = computed(() => this.filter() || this.store());
  readonly alternatives = computed(() => this.line().matches?.[this.destination()]
    ? this.line().matches![this.destination()].alternatives
    : this.line().match.alternatives);
  readonly error = input('');
  readonly busy = input(false);
  readonly exact = input(false);
  readonly picked = output<{ targetId: number | null; remember: boolean; store: string }>();
  readonly cancel = output<void>();
  readonly t = S.comparison;
  readonly s = S;
  readonly label = storeLabel;
  readonly size = offerSize;
  readonly remember = signal(true);
  readonly query = signal('');
  readonly hits = signal<(SearchResult & { offer?: Offer | null })[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly failure = signal('');
  readonly clearError = output<void>();

  ngOnDestroy() {
    clearTimeout(this.timer);
    this.sequence++;
  }

  type(value: string) {
    clearTimeout(this.timer);
    this.sequence++;
    this.clearError.emit();
    this.failure.set('');
    this.query.set(value);
    this.hits.set([]);
    this.total.set(0);
    this.page = 0;
    void this.content()?.scrollToTop();
    this.loading.set(!!value.trim());
    if (value.trim()) this.timer = setTimeout(() => this.search(), 300);
  }

  async search() {
    const seq = ++this.sequence;
    this.failure.set('');
    this.loading.set(true);
    try {
      const result = await this.catalog.search(this.query().trim(), this.page, 20, this.destination(), false, Number(this.listId()), this.line().itemId);
      if (seq !== this.sequence) return;
      const seen = new Set(this.hits().map(p => p.id));
      const hits = result.items.filter(p => !seen.has(p.id)).map(product => {
        if (!result.comparisonPrices) return product;
        const price = result.comparisonPrices[product.id];
        return { ...product, offer: price ? { ...price, product } : null };
      });
      this.hits.update(rows => [...rows, ...hits]);
      this.total.set(result.total);
      this.page++;
    } catch (e) {
      if (seq === this.sequence) this.failure.set(e instanceof ApiError ? e.userMessage : S.common.generic);
    } finally {
      if (seq === this.sequence) this.loading.set(false);
    }
  }

  pick(targetId: number | null, store = this.destination()) {
    if (!this.busy()) this.picked.emit({ targetId, store, remember: this.remember() });
  }
}
