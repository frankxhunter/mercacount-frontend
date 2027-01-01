import { priceOrigin } from './price-origin';
import { Component, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonToolbar, ViewWillEnter, ViewWillLeave } from '@ionic/angular';
import { optionsOutline } from 'ionicons/icons';
import { AlternativePicker } from './alternative-picker';
import { Action, ComparisonApi, Line, Offer, Options, Policy, Report } from '../../core/api/comparison.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { individualStores, storeLabel, storeSelection } from '../../core/models/stores';
import { RealtimeService } from '../../core/realtime/realtime.service';
import { Toast } from '../../core/services/toast.service';
import { McSheet, McSkeletons, McState, McTile } from '../../shared/components';
import { unitDifference } from './offer-size';
import { OfferPair } from './offer-pair';
import { CentsPipe } from '../../shared/pipes/cents.pipe';

@Component({
  selector: 'mc-comparison',
  imports: [AlternativePicker, OfferPair, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonToolbar, McSheet, McSkeletons, McState, McTile, CentsPipe],
  templateUrl: './comparison.page.html',
  styleUrl: './comparison.page.scss',
})
export class ComparisonPage implements ViewWillEnter, ViewWillLeave {
  private api = inject(ComparisonApi);
  readonly settingsIcon = optionsOutline;
  private router = inject(Router);
  private toast = inject(Toast);
  private live = inject(RealtimeService);
  private route = inject(ActivatedRoute);
  private stop?: () => void;
  private retry?: ReturnType<typeof setTimeout>;
  private visible = false;
  readonly expanded = signal<number | null>(null);
  readonly settings = signal(false);
  readonly pending = signal(false);
  id = input.required<string>();
  t = S.comparison;
  common = S.common;
  readonly label = storeLabel;
  readonly priceOrigin = priceOrigin;
  readonly unitDifference = unitDifference;
  readonly allStores = individualStores;
  readonly draftStores = signal<string[]>([]);
  readonly stores = computed(() => this.report()?.stores ?? ['mercadona', 'lidl']);
  readonly requiredStores = computed(() => new Set(this.report()?.lines.map(l => l.original.product.store)));
  readonly filters = computed(() => Object.entries(this.t.filters).filter(([id]) =>
    ['all', 'review', 'missing'].includes(id) || this.stores().includes(id)));
  filter = signal('all');
  filterLabel = computed(() => this.filters().find(([key]) => key === this.filter())?.[1]);
  report = signal<Report | null>(null);
  options: Options = { policy: 'standard', choices: {} };
  selected = signal<number[]>([]);
  editing = signal<Line | null>(null);
  busy = signal(false);
  stale = signal(false);
  error = signal('');
  sheetError = signal('');
  action = signal<Action | null>(null);
  showActions = signal(false);
  singleChange = signal<Line | null>(null);

  editStore = signal('');
  destinations(line: Line) { return this.stores().filter(id => id !== line.original.product.store); }
  covered(line: Line) { return this.destinations(line).filter(id => line.matches?.[id]?.selected).length; }
  incomplete(line: Line) {
    return !line.match.selected || this.destinations(line).some(id => line.matches && !line.matches[id]?.selected);
  }
  pendingCount = computed(() => this.report()?.lines.filter(line => this.incomplete(line)).length ?? 0);
  rows = computed(() => (this.report()?.lines ?? []).filter(line => {
    if (this.pending() ? !this.incomplete(line) : !line.match.selected) return false;
    const f = this.filter();
    if (f === 'all') return true;
    if (f === 'review' || f === 'missing') {
      const matches = line.matches ? Object.values(line.matches) : [line.match];
      return matches.some(m => !m.selected && (m.status === 'review') === (f === 'review'));
    }
    return this.cheaper(line)?.product.store === f;
  }));
  readonly totals = computed(() => {
    const report = this.report();
    if (!report) return [];
    return this.allStores.filter(s => this.stores().includes(s.value)).map(s => {
      const legacy = s.value === 'lidl' ? report.lidlCents : report.mercadonaCents;
      const total = report.totals?.[s.value] ?? { cents: legacy, count: report.compared };
      return { ...s, ...total, partial: !!report.totals && total.count < report.lines.length };
    });
  });
  readonly ranking = computed(() => {
    const totals = this.totals();
    const ranked = this.report()?.rankedStores;
    if (ranked) return ranked.map(id => totals.find(t => t.value === id)!);
    return this.report()?.diaPartial || totals.some(t => t.partial) ? [] : [...totals].sort((a, b) => a.cents - b.cents);
  });
  advisory(store: string) {
    const reason = this.report()?.advisoryStores?.[store];
    return reason === 'national' ? 'Referencia nacional' : reason === 'paused' ? 'Fuente en revisión'
      : reason === 'reference' ? 'Zona sin verificar' : '';
  }
  readonly changes = signal<string[]>([]);
  openSettings() {
    this.draftStores.set(this.stores());
    this.settings.set(true);
  }
  toggleStore(value: string) {
    this.draftStores.update(ids => ids.includes(value) ? ids.filter(id => id !== value) : [...ids, value]);
  }
  updateStores() {
    this.settings.set(false);
    this.showPending(false);
    const stores = this.allStores.map(s => s.value).filter(id => this.draftStores().includes(id));
    void this.load({ policy: this.options.policy, choices: {}, ...(this.report()?.stores && { stores }) });
  }
  createCopy(store: string) { this.action.set(store as Action); }
  showPending(value: boolean) {
    this.pending.set(value);
    this.filter.set('all');
    this.expanded.set(null);
  }
  setFilter(value: string) {
    this.showPending(value === 'review' || value === 'missing');
    this.filter.set(value);
    this.settings.set(false);
  }
  split = computed(() => {
    const totals = new Map<string, number>();
    for (const line of this.report()?.lines ?? []) {
      if (!line.match.selected) continue;
      const best = this.cheaper(line) ?? line.original;
      const store = best.product.store;
      totals.set(store, (totals.get(store) ?? 0) + best.totalCents);
    }
    return [...totals.entries()];
  });
  percent(saved: number, original: number) {
    return (saved / original).toLocaleString('es-ES', { style: 'percent', maximumFractionDigits: 1 });
  }
  planned = computed(() => {
    const action = this.action();
    return (this.report()?.lines ?? []).flatMap(line => {
      if (line.match.status === 'unavailable') return [];
      if (action === 'replace') return this.selected().includes(line.itemId) && line.match.selected ? [line.match.selected] : [];
      if (action === 'optimized') return [this.cheaper(line) ?? line.original];
      if (line.original.product.store === action) return [line.original];
      const offer = line.matches && action ? line.matches[action]?.selected : line.match.selected;
      return offer ? [offer] : [];
    });
  });
  plannedCents = computed(() => this.planned().reduce((sum, offer) => sum + offer.totalCents, 0));
  ionViewWillEnter() {
    this.visible = true;
    const p = this.route.snapshot.queryParamMap.get('policy');
    const requested = this.route.snapshot.queryParamMap.get('stores')?.split(',');
    const stores = this.allStores.map(s => s.value).filter(id => requested?.includes(id));
    void this.load({ ...(stores.length >= 2 && { stores }), policy: p === 'exact' || p === 'cheapest' ? p : 'standard', choices: {} });
    this.stop = this.live.subscribe(Number(this.id()), () => {
      this.stale.set(true);
      this.editing.set(null);
    });
  }
  ionViewWillLeave() { this.visible = false; clearTimeout(this.retry); this.stop?.(); }
  cheaper(line: Line): Offer | null {
    const target = line.match.selected;
    return line.withinMargin || !target || target.totalCents === line.original.totalCents ? null :
      target.totalCents < line.original.totalCents ? target : line.original;
  }
  difference(line: Line) { return Math.abs(line.original.totalCents - (line.match.selected?.totalCents ?? 0)); }
  opposite(line: Line) { return storeSelection(this.destinations(line)); }
  toggle(id: number) {
    this.selected.update(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);
  }
  changePolicy(policy: string) {
    this.settings.set(false);
    this.showPending(false);
    void this.load({ ...this.options, policy: policy as Policy, choices: {}, storeChoices: undefined });
  }
  message(e: unknown) { return e instanceof ApiError ? e.userMessage : S.common.generic; }
  async load(options: Options = { ...this.options, choices: {}, storeChoices: undefined }) {
    if (this.busy()) return;
    this.busy.set(true);
    clearTimeout(this.retry);
    this.changes.set([]);
    this.options = options;
    this.error.set('');
    this.stale.set(false);
    this.selected.set([]);
    this.expanded.set(null);
    try {
      const report = await this.api.preview(this.id(), options);
      this.report.set(report);
      if (!report.compared || !this.pendingCount()) this.showPending(!report.compared);

    } catch (e) {
      if (e instanceof ApiError && e.status === 503 && e.raw.startsWith('Comparison catalogs unavailable:')) {
        const names = this.label(e.raw.split(':')[1].trim());
        this.error.set('Catálogo no disponible de momento en ' + names + '. Volveremos a comprobarlo automáticamente.');
        if (this.visible) this.retry = setTimeout(() => this.load(options), 15000);
      } else this.error.set(this.message(e));
      this.stale.set(true);
    } finally { this.busy.set(false); }
  }
  edit(line: Line, store = '') {
    this.editStore.set(store);
    this.sheetError.set('');
    this.editing.set(line);
  }
  async choose(line: Line, { targetId, remember, store }: { targetId: number | null; remember: boolean; store: string }) {
    if (this.busy() || this.stale()) return;
    this.busy.set(true);
    this.sheetError.set('');
    try {
      const choices = { ...this.options.choices };
      const storeChoices = structuredClone(this.options.storeChoices ?? {});
      const multiple = this.destinations(line).length > 1;
      if (remember || targetId === null) {
        await this.api.remember(this.id(), line, targetId, this.options.stores, multiple ? store : undefined);
        for (const item of this.report()?.lines ?? []) {
          if (item.original.product.id !== line.original.product.id) continue;
          delete choices[item.itemId];
          if (storeChoices[item.itemId]) delete storeChoices[item.itemId][store];
        }
      }
      if (targetId !== null && (!remember || (targetId && this.options.policy === 'exact'))) {
        if (multiple) (storeChoices[line.itemId] ??= {})[store] = targetId;
        else choices[line.itemId] = targetId;
      }
      const next = { ...this.options, choices, ...(multiple && { storeChoices }) };
      const updated = await this.api.preview(this.id(), next);
      this.report.set(updated);
      this.options = next;
      this.selected.update(ids => ids.filter(id => id !== line.itemId &&
        this.report()?.lines.some(row => row.itemId === id && !!row.match.selected)));
      this.editing.set(null);
      if (!updated.compared || !this.pendingCount()) this.showPending(!updated.compared);
      else if (!this.rows().length) this.filter.set('all');
      void this.toast.show(targetId === null ? this.t.forgotten : !targetId ? this.t.ignored :
        remember ? this.t.remembered : this.t.chosen);
    } catch (e) { this.sheetError.set(this.message(e)); }
    finally { this.busy.set(false); }
  }
  async apply(report: Report, action: Action, ids: number[] = []) {
    if (this.busy() || this.stale()) return;
    this.busy.set(true);
    try {
      const result = await this.api.apply(this.id(), report.revision, this.options, action, ids);
      this.singleChange.set(null);
      this.showActions.set(false);
      void this.toast.show(action !== 'replace' ? this.t.saved : result.count === 1 ? this.t.replacedOne : this.t.replaced);
      await this.router.navigate(['/lists', result.listId], { replaceUrl: true });
    } catch (e) {
      this.singleChange.set(null);
      this.showActions.set(false);
      if (e instanceof ApiError && /Comparison changed|Incompatible alternative/i.test(e.raw)) {
        this.busy.set(false);
        await this.load();
        if (!this.stale()) {
          const money = (n: number) => (n / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
          const updates = report.lines.flatMap(old => {
            const row = this.report()?.lines.find(l => l.itemId === old.itemId);
            if (!row) return [old.original.product.name + ' ya no está en la lista.'];
            const before = [old.original, old.match.selected];
            const after = [row.original, row.match.selected];
            return before.flatMap((offer, i) => {
              const next = after[i];
              if (!offer || (offer.totalCents === next?.totalCents && offer.product.id === next.product.id)) return [];
              return [offer.product.name + ' · ' + money(offer.totalCents) + ' → ' +
                (next ? next.product.name + ' · ' + money(next.totalCents) : 'sin alternativa vigente')];
            });
          });
          this.changes.set(['Han cambiado los precios o las condiciones. Revisa la nueva comparación y vuelve a confirmar.', ...updates]);
        }
        return;
      }
      this.stale.set(true);
      this.error.set(this.message(e));
    } finally { this.busy.set(false); }
  }
}
