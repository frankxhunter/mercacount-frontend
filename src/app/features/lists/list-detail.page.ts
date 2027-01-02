import { FirstSteps } from './first-steps';
import { storeLabel } from '../../core/models/stores';
import { Component, OnDestroy, OnInit, viewChild, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ActionSheetController, AlertController, IonModal, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonItemOption, IonItemOptions, IonItemSliding, IonToolbar, ViewWillEnter } from '@ionic/angular';
import { BalancesApi } from '../../core/api/balances.api';
import { ItemsApi } from '../../core/api/items.api';
import { ListsApi } from '../../core/api/lists.api';
import { OrdersApi } from '../../core/api/orders.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { Balance, ListItem, NewItem, Order, ShoppingList, ShoppingZone } from '../../core/models';
import { formatCents, shortDate } from '../../core/models/format';
import { MemberView, toMemberViews } from '../../core/models/members';
import { hasReliablePrice, splitCents, orderParts } from '../../core/models/split';
import { MeService } from '../../core/services/me.service';
import { Toast } from '../../core/services/toast.service';
import { ListEventType, RealtimeService } from '../../core/realtime/realtime.service';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { McHelp, McAvatar, McAvatarRow, McCardRow, McFab, McSegment, McSheet, McSkeletons, McState, McTile } from '../../shared/components';
import { ListEmojiPicker } from './list-emoji-picker';
import { ListZone, validZone } from './list-zone';
import { StoreSelector } from './store-selector';
import { ItemSheet } from '../items/item-sheet';

type Tab = 'lista' | 'recurrentes' | 'pedidos' | 'saldos';
const TABS: Tab[] = ['lista', 'recurrentes', 'pedidos', 'saldos'];

interface PersonSection {
  member: Pick<MemberView, 'userId' | 'name' | 'initial' | 'color'>;
  lines: { name: string; quantity: number; cents: number }[];
  shippingCents: number;
  subtotal: number;
}

/** Detalle de lista (artboard Lista y Saldos), ruta /lists/:id con ?tab=lista|recurrentes|pedidos|saldos. */
@Component({
  selector: 'mc-list-detail-page',
  imports: [FirstSteps, IonModal, McHelp, FormsModule, IonHeader, IonToolbar, IonButtons, IonBackButton, IonContent, IonIcon, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
    McTile, McAvatar, McAvatarRow, McSegment, McCardRow, McFab, McSheet, McSkeletons, McState, ItemSheet, ListZone, StoreSelector, ListEmojiPicker, CentsPipe],
  templateUrl: './list-detail.page.html',
  styleUrl: './list-detail.page.scss',
})
export class ListDetailPage implements OnInit, ViewWillEnter, OnDestroy {
  protected readonly t = S.detail;
  protected readonly s = S;
  private readonly lists = inject(ListsApi);
  private readonly itemsApi = inject(ItemsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly balancesApi = inject(BalancesApi);
  private readonly meSvc = inject(MeService);
  private readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly actions = inject(ActionSheetController);
  private readonly alerts = inject(AlertController);

  id = input.required<string>();
  tab = input<string>();

  current = computed<Tab>(() => (TABS.includes(this.tab() as Tab) ? (this.tab() as Tab) : 'lista'));
  options = TABS.map((value, i) => ({ value, label: S.detail.tabs[i] }));

  list = signal<ShoppingList | null>(null);
  members = signal<MemberView[]>([]);
  items = signal<ListItem[]>([]);
  orders = signal<Order[]>([]);
  balances = signal<Balance[]>([]);
  loading = signal(true); error = signal('');
  tabLoading = signal(false);
  searching = signal(false); filter = signal('');
  editing = signal<ListItem | null>(null);
  openOrder = signal<Order | null>(null);
  private readonly guide = viewChild(FirstSteps);
  private unsubscribe?: () => void;

  meId = computed(() => this.meSvc.me()?.id ?? null);
  listId = computed(() => Number(this.id()));
  memberMap = computed(() => new Map(this.members().map((m) => [m.userId, m])));
  isCreator = computed(() => this.list()?.createdBy === this.meId());

  active = computed(() => this.items().filter((i) => i.state === 'active' && hasReliablePrice(i.product)));
  activeAll = computed(() => this.items().filter((i) => i.state === 'active'));
  shown = computed(() => {
    const q = this.filter().trim().toLowerCase();
    return this.activeAll().filter((i) => !q || i.product.name.toLowerCase().includes(q));
  });
  recurring = computed(() => this.items().filter((i) => i.kind === 'recurring'));
  totalCents = computed(() => this.active().reduce((s, i) => s + i.quantity * i.product.unitPriceCents, 0));
  mineCents = computed(() => {
    const me = this.meId();
    return this.active().reduce((s, i) => {
      const idx = i.participantIds.indexOf(me ?? -1);
      return idx < 0 ? s : s + splitCents(i.quantity * i.product.unitPriceCents, i.participantIds.length)[idx];
    }, 0);
  });

  // Saldos
  savingPayment = signal(false);

  pendingDebts = computed(() => {
    const debts = this.balances().filter(b => b.balanceCents < 0);
    // Con varios acreedores el saldo neto no indica quién pagó a cada uno.
    return debts.length > 1 && debts.every(b => this.memberMap().has(b.userId))
      && debts.reduce((sum, b) => sum - b.balanceCents, 0) === this.myBalance() ? debts : [];
  });

  confirmAll() {
    const debts = this.pendingDebts();
    if (!debts.length) return;
    const detail = debts.map(b => `${this.memberMap().get(b.userId)?.name} · ${formatCents(-b.balanceCents)}`).join(', ');
    return this.savePayment(S.balances.confirmAll(formatCents(this.myBalance())), S.balances.markAllPaid,
      () => this.balancesApi.receiveAll(this.listId(), debts), S.balances.allSaved, detail);
  }

  confirmPayment(payerId: number, name: string, amount: number) {
    return this.savePayment(S.balances.confirmPayment(name, formatCents(amount)), S.balances.markPaid,
      () => this.balancesApi.receive(this.listId(), payerId, amount), S.balances.paymentSaved);
  }

  private async savePayment(header: string, label: string, save: () => Promise<Balance[]>, success: string, message?: string) {
    if (this.savingPayment()) return;
    const alert = await this.alerts.create({
      header, message,
      buttons: [
        { text: S.common.cancel, role: 'cancel' },
        { text: label, role: 'confirm' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm' || this.savingPayment()) return;
    this.savingPayment.set(true);
    try {
      this.balances.set(await save());
      this.toast.show(success);
    } catch {
      await this.loadTab(true);
      this.toast.show(S.balances.paymentFailed);
    } finally {
      this.savingPayment.set(false);
    }
  }

  myBalance = computed(() => this.balances().find((b) => b.userId === this.meId())?.balanceCents ?? 0);
  balanceRows = computed(() => {
    const me = this.meId();
    const rows = this.balances().map((b) => ({ ...b, payment: Math.min(this.myBalance(), -b.balanceCents), member: this.memberMap().get(b.userId), isMe: b.userId === me }));
    return rows.sort((a, b) => (a.isMe ? -1 : b.isMe ? 1 : b.balanceCents - a.balanceCents));
  });
  summaryText = computed(() => {
    const b = this.myBalance();
    return b > 0 ? S.balances.owed(formatCents(b)) : b < 0 ? S.balances.owe(formatCents(-b)) : S.balances.even;
  });
  summarySub = computed(() => {
    const b = this.myBalance();
    const names = this.balances().filter((x) => x.userId !== this.meId() && (b > 0 ? x.balanceCents < 0 : b < 0 ? x.balanceCents > 0 : false))
      .map((x) => this.memberMap().get(x.userId)?.name).filter(Boolean);
    return names.join(', ');
  });

  // Detalle de pedido «Por persona»
  sections = computed<PersonSection[]>(() => {
    const o = this.openOrder(); if (!o) return [];
    const shippingIds = o.shippingParticipantIds ?? this.members().map(m => m.userId);
    const ids = new Set([...this.memberMap().keys(), ...o.lines.flatMap(l => l.participantIds), o.paidBy, ...shippingIds]);
    const map = new Map(Array.from(ids, userId => {
      const member = this.memberMap().get(userId) ?? { userId, name: this.nameOf(userId), initial: '?', color: '#B7ECC5' };
      return [userId, { member, lines: [], shippingCents: 0, subtotal: 0 } as PersonSection] as const;
    }));
    for (const l of o.lines) {
      const ids = l.participantIds.length ? l.participantIds : [o.paidBy];
      orderParts(l.quantity * l.unitPriceCents, ids, l.shares).forEach((c, i) => {
        const sec = map.get(ids[i]); if (!sec) return;
        sec.lines.push({ name: l.name + ' · ' + storeLabel(l.store), quantity: l.quantity, cents: c }); sec.subtotal += c;
      });
    }
    if (o.shippingCents) orderParts(o.shippingCents, shippingIds, o.shippingShares).forEach((c, i) => {
      const section = map.get(shippingIds[i])!;
      section.shippingCents = c;
      section.subtotal += c;
    });
    return [...map.values()].filter((s) => s.subtotal > 0);
  });

  constructor() {
    this.itemsApi.addedToList.pipe(takeUntilDestroyed()).subscribe(id => {
      if (id === this.listId()) this.filter.set('');
    });
  }

  ngOnInit() {
    this.load();
    this.unsubscribe = this.realtime.subscribe(this.listId(), (type) => this.onRealtime(type));
  }
  ionViewWillEnter() { if (!this.loading()) { void this.refreshAppearance(); this.refreshItems(); this.loadTab(true); } }
  ngOnDestroy() { this.unsubscribe?.(); }

  private onRealtime(type: ListEventType) {
    if (this.loading()) return;
    if (type === 'members') {
      this.openOrder.set(null);
      void this.load();
    } else if (type === 'appearance') void this.refreshAppearance();
    else if (type === 'items') void this.refreshItems();
    else { void this.guide()?.checkOrders(); void this.loadTab(true); }
  }

  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const id = this.listId();
      const [list, members, items] = await Promise.all([this.lists.get(id), this.lists.members(id), this.itemsApi.list(id), this.meSvc.load()]);
      this.list.set(list); this.members.set(toMemberViews(members)); this.items.set(items);
      await this.loadTab();
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  async refreshItems() { try { this.items.set(await this.itemsApi.list(this.listId())); } catch { /* se mantiene lo que había */ } }

  async loadTab(silent = false) {
    const c = this.current();
    if (c !== 'pedidos' && c !== 'saldos') return;
    if (!silent) this.tabLoading.set(true);
    try {
      if (c === 'pedidos') this.orders.set(await this.ordersApi.list(this.listId()));
      else { const [b, o] = await Promise.all([this.balancesApi.get(this.listId()), this.ordersApi.list(this.listId())]); this.balances.set(b); this.orders.set(o); }
    } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.tabLoading.set(false); }
  }

  go(tab: string) { this.router.navigate([], { queryParams: { tab }, replaceUrl: true }).then(() => this.loadTab()); }

  // ----- helpers de vista -----
  nameOf(userId: number) { return this.memberMap().get(userId)?.name ?? S.members.former; }
  freq(i: ListItem) { return i.recurrence ? S.add.everyLabel(i.recurrence.every, i.recurrence.unit) : S.detail.once; }
  date(iso: string) { return shortDate(iso); }
  nextText(i: ListItem) { return i.state === 'active' ? 'En la lista ahora' : S.recurring.next(shortDate(i.nextAppearance!)); }
  fmt(c: number) { return formatCents(c); }
  absFmt(c: number) { return (c > 0 ? '+' : c < 0 ? '−' : '') + formatCents(Math.abs(c)); }

  // ----- artículos -----
  add() { this.router.navigate(['/lists', this.id(), 'add']); }
  compare() { this.guide()?.markComparison(); this.router.navigate(['/lists', this.id(), 'comparison']); }
  checkout() { this.router.navigate(['/lists', this.id(), 'checkout']); }

  async saveEdit(n: NewItem) {
    const it = this.editing(); if (!it) return;
    try {
      await this.itemsApi.update(this.listId(), it.id, { quantity: n.quantity, kind: n.kind, recurrence: n.recurrence, participantIds: n.participantIds });
      this.editing.set(null); await this.refreshItems();
    } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  async activateNow(it: ListItem) {
    try {
      await this.itemsApi.activateNow(this.listId(), it.id);
      this.editing.set(null); await this.refreshItems();
      this.toast.show(S.recurring.addedNow(it.product.name));
    } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  async removeItem(it: ListItem) {
    this.editing.set(null);
    await this.itemsApi.remove(this.listId(), it.id);
    await this.refreshItems();
    this.toast.show(S.detail.removed(it.product.name), { undo: async () => { await this.itemsApi.restore(this.listId(), it); await this.refreshItems(); } });
  }

  // ----- menú ⋯ -----
  readonly storeLabel = storeLabel;

  readonly storeEditorOpen = signal(false);
  readonly draftZone = signal<ShoppingZone | null>(null);
  readonly validZone = computed(() => validZone(this.draftZone()));
  readonly draftStore = signal('');
  readonly savingStore = signal(false);
  readonly storeError = signal('');

  changeStore() {
    const list = this.list();
    if (!list || this.savingStore()) return;
    this.draftStore.set(list.defaultStore);
    const me = this.meSvc.me();
    this.draftZone.set(list.zone ?? (me?.postalCode ? { postalCode: me.postalCode } : null));
    this.storeError.set('');
    this.storeEditorOpen.set(true);
  }

  async saveStore() {
    const value = this.draftStore();
    if (!value || !this.validZone() || this.savingStore()) return;
    this.savingStore.set(true);
    this.storeError.set('');
    try {
      const changed = JSON.stringify(this.draftZone()) !== JSON.stringify(this.list()?.zone ?? null);
      if (value !== this.list()?.defaultStore || changed) {
        this.list.set(await this.lists.changeStore(this.listId(), value, changed ? this.draftZone() : undefined));
      }
      this.storeEditorOpen.set(false);
    } catch (e) {
      this.storeError.set(e instanceof ApiError ? e.userMessage : S.common.generic);
    } finally {
      this.savingStore.set(false);
    }
  }

  readonly emojiOpen = signal(false);
  readonly savingEmoji = signal(false);
  readonly emojiError = signal('');

  changeEmoji() {
    this.emojiError.set('');
    this.emojiOpen.set(true);
  }

  async saveEmoji(emoji: string | undefined) {
    if (!emoji || this.savingEmoji()) return;
    if (emoji === this.list()?.emoji) {
      this.emojiOpen.set(false);
      return;
    }
    this.savingEmoji.set(true);
    this.emojiError.set('');
    try {
      const updated = await this.lists.changeEmoji(this.listId(), emoji);
      this.applyEmoji(updated);
      this.emojiOpen.set(false);
    } catch (e) {
      this.emojiError.set(e instanceof ApiError ? e.userMessage : S.common.generic);
    } finally {
      this.savingEmoji.set(false);
    }
  }

  private async refreshAppearance() {
    try {
      this.applyEmoji(await this.lists.refreshAppearance(this.listId()));
    } catch { /* se mantiene el icono hasta la siguiente carga */ }
  }

  private applyEmoji(updated: ShoppingList) {
    this.list.update(list => list?.id === updated.id ? { ...list, emoji: updated.emoji, defaultStore: updated.defaultStore, zone: updated.zone } : list);
  }

  async menu() {
    const sheet = await this.actions.create({
      cssClass: 'mc-action-sheet',
      header: S.detail.menu.settings,
      buttons: [
        { text: S.detail.menu.members, handler: () => { this.router.navigate(['/lists', this.id(), 'members']); } },
        { text: S.listEmoji.change, handler: () => { void sheet.onDidDismiss().then(() => this.changeEmoji()); } },
        { text: 'Cambiar tiendas', handler: () => { this.changeStore(); } },
        { text: S.detail.menu.rename, handler: () => { this.rename(); } },
        { text: S.detail.menu.leave, handler: () => { this.confirmLeave(); } },
        ...(this.isCreator() ? [{ text: S.detail.menu.delete, role: 'destructive', handler: () => { this.confirmDelete(); } }] : []),
        { text: S.common.cancel, role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async rename() {
    const a = await this.alerts.create({
      header: S.members.renameTitle, inputs: [{ name: 'name', type: 'text', value: this.list()?.name, attributes: { maxlength: 60 } }],
      buttons: [{ text: S.common.cancel, role: 'cancel' }, { text: S.common.save, handler: async (v) => {
        const name = String(v.name ?? '').trim(); if (!name) return false;
        try { this.list.set(await this.lists.rename(this.listId(), name)); } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
        return true;
      } }],
    });
    await a.present();
  }

  private async confirmLeave() {
    const a = await this.alerts.create({ header: S.members.leaveConfirm, buttons: [{ text: S.common.cancel, role: 'cancel' }, { text: S.detail.menu.leave, role: 'destructive', handler: async () => {
      try { await this.lists.leave(this.listId()); this.router.navigateByUrl('/lists', { replaceUrl: true }); } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
    } }] });
    await a.present();
  }

  private async confirmDelete() {
    const a = await this.alerts.create({ header: S.members.deleteConfirm, buttons: [{ text: S.common.cancel, role: 'cancel' }, { text: S.detail.menu.delete, role: 'destructive', handler: async () => {
      try { await this.lists.remove(this.listId()); this.router.navigateByUrl('/lists', { replaceUrl: true }); } catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
    } }] });
    await a.present();
  }
}
