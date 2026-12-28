import { storeLabel } from '../../core/models/stores';
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { S } from '../../core/i18n/strings';
import { ListItem, NewItem, Product, Recurrence, RecurrenceUnit } from '../../core/models';
import { MemberView } from '../../core/models/members';
import { McHelp, McAvatar, McSegment, McSheet, McStepper } from '../../shared/components';

/** Hoja de producto: la misma para «Añadir producto» y para editar un artículo (5.5 pantallas 2 y 3). */
@Component({
  selector: 'mc-item-sheet',
  imports: [McHelp, FormsModule, McSheet, McStepper, McSegment, McAvatar],
  template: `<mc-sheet [open]="open()" [initial]="0.7" (closed)="closed.emit()">
    @if (product(); as p) {
      <h2 class="mc-sheet-title">{{ p.name }}</h2>
      <div class="mc-secondary">{{ storeLabel(p.store) }} @if (p.packaging) { · {{ p.packaging }} }</div>
      @if (p.nearbyName || item()?.nearbyName; as origin) {
        <div class="mc-secondary">Precio de referencia de {{ origin }}. Comprueba el precio y la disponibilidad en tu tienda.</div>
      }
      <div class="mc-row"><span style="flex:1">{{ t.quantity }}</span><mc-stepper [(value)]="quantity" /></div>
      <div class="mc-row"><mc-segment style="flex:1;min-width:0" [options]="kinds" [(value)]="kind" ariaLabel="Tipo de artículo" /><mc-help topic="kind" /></div>
      @if (kind() === 'recurring') {
        <div class="mc-row">
          <span style="flex:1">{{ t.repeatsEvery }}</span>
          <input class="mc-input num" type="number" inputmode="numeric" min="1" max="99" [ngModel]="every()" (focus)="clearEvery()" (ngModelChange)="every.set($event)" (blur)="restoreEvery()" name="every" aria-label="Cada cuánto" />
          <select class="mc-input unit" [ngModel]="unit()" (ngModelChange)="unit.set($event)" name="unit" aria-label="Unidad">
            @for (u of units; track u) { <option [value]="u">{{ unitLabel(u) }}</option> }
          </select>
        </div>
      }
      <div class="mc-stack-12">
        <div class="mc-row">
          <span>{{ t.forWhom }}<mc-help topic="audience" /></span>
          @if (memberIds().length > 1 && meId() !== null) {
            <button type="button" class="mc-link audience" (click)="toggleAudience()">
              {{ onlyMe() ? t.everyone : t.onlyMe }}
            </button>
          }
        </div>
        <div class="participants" role="group" [attr.aria-label]="t.forWhom">
          @for (m of members(); track m.userId) {
            <mc-avatar [initial]="m.initial" [color]="m.color" [selectable]="true"
              [label]="m.name" [caption]="captionFor(m)"
              [selected]="participants().includes(m.userId)" (toggle)="toggle(m.userId)" />
          }
        </div>
      </div>
      <button type="button" class="mc-btn-primary" [disabled]="!participants().length" (click)="submit()">{{ item() ? t.save : t.add }}</button>
      @if (item()?.kind === 'recurring' && item()?.state === 'scheduled') { <div class="mc-row"><button type="button" class="mc-btn-outline" (click)="activate.emit()">{{ recurringText.addNow }}</button><mc-help topic="now" /></div> }
      @if (item()) { <button type="button" class="mc-btn-outline" style="color:var(--mc-negative);border-color:var(--mc-negative)" (click)="remove.emit()">Quitar de la lista</button> }
    }
  </mc-sheet>`,
  styles: `.num{width:72px;text-align:center;color:var(--mc-accent);font-weight:700}
    .participants{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;
      padding:6px 4px;scroll-padding-inline:4px;scrollbar-width:thin}
    .participants mc-avatar{flex:0 0 68px;min-width:0;scroll-snap-align:start}
    .audience{margin-inline-start:auto;min-height:44px;font-size:13px}
    .unit{width:120px;color:var(--mc-accent);font-weight:700;appearance:auto}`,
})
export class ItemSheet {
  readonly storeLabel = storeLabel;
  protected readonly t = S.add;
  protected readonly units: RecurrenceUnit[] = ['day', 'week', 'month', 'year'];
  protected readonly kinds = [{ value: 'once', label: S.add.once }, { value: 'recurring', label: S.add.recurring }];

  open = input(false);
  product = input<Product | null>(null);
  /** Si se pasa, la hoja edita ese artículo. */
  item = input<ListItem | null>(null);
  members = input<MemberView[]>([]);
  meId = input<number | null>(null);

  submitted = output<NewItem>();
  remove = output<void>();
  activate = output<void>();
  protected readonly recurringText = S.recurring;
  closed = output<void>();

  quantity = signal(1);
  kind = signal<string>('once');
  every = signal<number | null>(1);
  private previousEvery = 1;
  unit = signal<RecurrenceUnit>('week');
  participants = signal<number[]>([]);
  protected readonly memberIds = computed(() => this.members().map(m => m.userId));
  protected readonly onlyMe = computed(() => this.participants().length === 1 && this.participants()[0] === this.meId());

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const it = this.item();
      this.quantity.set(it?.quantity ?? 1);
      this.kind.set(it?.kind ?? 'once');
      this.every.set(it?.recurrence?.every ?? 1);
      this.unit.set(it ? (it.recurrence?.unit ?? 'month') : 'week');
      this.participants.set(it?.participantIds ?? this.memberIds());
    });
  }

  protected captionFor(member: MemberView) {
    const first = member.name.split(/\s+/)[0];
    const shared = this.members().some(m => m.userId !== member.userId
      && m.name.split(/\s+/)[0] === first);
    return shared ? member.name : first;
  }

  toggleAudience() {
    const me = this.meId();
    if (me !== null) this.participants.set(this.onlyMe() ? this.memberIds() : [me]);
  }

  unitLabel(u: string) { return S.add.units[u]; }
  clearEvery() {
    this.previousEvery = this.every() ?? 1;
    this.every.set(null);
  }

  restoreEvery() {
    this.every.set(Math.min(99, Math.max(1, Math.round(this.every() ?? this.previousEvery))));
  }

  toggle(id: number) { this.participants.update((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); }

  submit() {
    const product = this.product(); if (!product) return;
    this.restoreEvery();
    const recurrence: Recurrence | null = this.kind() === 'recurring' ? { every: this.every()!, unit: this.unit() } : null;
    this.submitted.emit({ product, quantity: this.quantity(), kind: this.kind() as 'once' | 'recurring', recurrence, participantIds: this.participants() });
  }
}
