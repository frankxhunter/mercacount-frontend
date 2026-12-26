import { Component, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonToolbar, ViewWillEnter, ViewWillLeave } from '@ionic/angular';
import { optionsOutline } from 'ionicons/icons';
import { AlternativePicker } from './alternative-picker';
import { Action, ComparisonApi, Line, Offer, Options, Policy, Report } from '../../core/api/comparison.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { individualStores, storeLabel } from '../../core/models/stores';
import { RealtimeService } from '../../core/realtime/realtime.service';
import { Toast } from '../../core/services/toast.service';
import { McSheet, McSkeletons, McState, McTile } from '../../shared/components';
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
  readonly expanded = signal<number | null>(null);
  readonly settings = signal(false);
  readonly pending = signal(false);
  id = input.required<string>();
  t = S.comparison;
  common = S.common;
  label = storeLabel;
  stores = individualStores;
  filters = Object.entries(this.t.filters);
  filter = signal('all');
  filterLabel = computed(() => this.filters.find(([key]) => key === this.filter())?.[1]);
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

  rows = computed(() => (this.report()?.lines ?? []).filter(line => {
    if (this.pending() === Boolean(line.match.selected)) return false;
    const f = this.filter();
    if (f === 'all') return true;
    if (f === 'review') return line.match.status === 'review';
    if (f === 'missing') return !line.match.selected && line.match.status !== 'review';
    return this.cheaper(line)?.product.store === f;
  }));
  storeDifference = computed(() => {
    const r = this.report();
    return r ? Math.abs(r.mercadonaCents - r.lidlCents) : 0;
  });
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
      return line.match.selected ? [line.match.selected] : [];
    });
  });
  plannedCents = computed(() => this.planned().reduce((sum, offer) => sum + offer.totalCents, 0));
  ionViewWillEnter() {
    const p = this.route.snapshot.queryParamMap.get('policy');
    void this.load({ policy: p === 'exact' || p === 'cheapest' ? p : 'standard', choices: {} });
    this.stop = this.live.subscribe(Number(this.id()), () => {
      this.stale.set(true);
      this.editing.set(null);
    });
  }
  ionViewWillLeave() { this.stop?.(); }
  cheaper(line: Line): Offer | null {
    const target = line.match.selected;
    return !target || target.totalCents === line.original.totalCents ? null :
      target.totalCents < line.original.totalCents ? target : line.original;
  }
  difference(line: Line) { return Math.abs(line.original.totalCents - (line.match.selected?.totalCents ?? 0)); }
  opposite(line: Line) { return line.original.product.store === 'lidl' ? 'mercadona' : 'lidl'; }
  toggle(id: number) {
    this.selected.update(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);
  }
  changePolicy(policy: string) {
    this.settings.set(false);
    this.showPending(false);
    void this.load({ policy: policy as Policy, choices: {} });
  }
  message(e: unknown) { return e instanceof ApiError ? e.userMessage : S.common.generic; }
  async load(options: Options = { policy: this.options.policy, choices: {} }) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.stale.set(false);
    this.selected.set([]);
    this.expanded.set(null);
    try {
      const report = await this.api.preview(this.id(), options);
      this.report.set(report);
      if (!report.compared || report.compared === report.lines.length) this.showPending(!report.compared);
      this.options = options;
    } catch (e) {
      this.error.set(this.message(e));
      this.stale.set(true);
    } finally { this.busy.set(false); }
  }
  edit(line: Line) {
    this.sheetError.set('');
    this.editing.set(line);
  }
  async choose(line: Line, { targetId, remember }: { targetId: number | null; remember: boolean }) {
    if (this.busy() || this.stale()) return;
    this.busy.set(true);
    this.sheetError.set('');
    try {
      const choices = { ...this.options.choices };
      if (remember || targetId === null) {
        await this.api.remember(this.id(), line, targetId);
        for (const item of this.report()?.lines ?? []) {
          if (item.original.product.id === line.original.product.id) delete choices[item.itemId];
        }
        // Exact matching ignores positive preferences. Keep this explicit pick for the current preview.
        if (targetId && this.options.policy === 'exact') choices[line.itemId] = targetId;
      } else choices[line.itemId] = targetId;
      const next = { ...this.options, choices };
      const updated = await this.api.preview(this.id(), next);
      this.report.set(updated);
      this.options = next;
      this.selected.update(ids => ids.filter(id => id !== line.itemId &&
        this.report()?.lines.some(row => row.itemId === id && !!row.match.selected)));
      this.editing.set(null);
      if (!updated.compared || updated.compared === updated.lines.length) this.showPending(!updated.compared);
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
      this.stale.set(true);
      this.error.set(this.message(e));
    } finally { this.busy.set(false); }
  }
}
