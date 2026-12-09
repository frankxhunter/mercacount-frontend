import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { S } from '../../core/i18n/strings';
import { ListItem, NewItem, Product, Recurrence, RecurrenceUnit } from '../../core/models';
import { MemberView } from '../../core/models/members';
import { McAvatar, McSegment, McSheet, McStepper } from '../../shared/components';

/** Hoja de producto: la misma para «Añadir producto» y para editar un artículo (5.5 pantallas 2 y 3). */
@Component({
  selector: 'mc-item-sheet',
  imports: [FormsModule, McSheet, McStepper, McSegment, McAvatar],
  template: `<mc-sheet [open]="open()" [initial]="0.7" (closed)="closed.emit()">
    @if (product(); as p) {
      <h2 class="mc-sheet-title">{{ p.name }}</h2>
      <div class="mc-row"><span style="flex:1">{{ t.quantity }}</span><mc-stepper [(value)]="quantity" /></div>
      <mc-segment [options]="kinds" [(value)]="kind" ariaLabel="Tipo de artículo" />
      @if (kind() === 'recurring') {
        <div class="mc-row">
          <span style="flex:1">{{ t.repeatsEvery }}</span>
          <input class="mc-input num" type="number" inputmode="numeric" min="1" max="99" [ngModel]="every()" (ngModelChange)="setEvery($event)" name="every" aria-label="Cada cuánto" />
          <select class="mc-input unit" [ngModel]="unit()" (ngModelChange)="unit.set($event)" name="unit" aria-label="Unidad">
            @for (u of units; track u) { <option [value]="u">{{ unitLabel(u) }}</option> }
          </select>
        </div>
      }
      <div class="mc-stack-12">
        <span>{{ t.forWhom }}</span>
        <div class="mc-row" style="flex-wrap:wrap;gap:12px">
          @for (m of members(); track m.userId) {
            <mc-avatar [initial]="m.initial" [color]="m.color" [label]="m.name" [selectable]="true" [selected]="participants().includes(m.userId)" (toggle)="toggle(m.userId)" />
          }
        </div>
      </div>
      <button type="button" class="mc-btn-primary" [disabled]="!participants().length" (click)="submit()">{{ item() ? t.save : t.add }}</button>
      @if (item()?.kind === 'recurring' && item()?.state === 'scheduled') { <button type="button" class="mc-btn-outline" (click)="activate.emit()">{{ recurringText.addNow }}</button> }
      @if (item()) { <button type="button" class="mc-btn-outline" style="color:var(--mc-negative);border-color:var(--mc-negative)" (click)="remove.emit()">Quitar de la lista</button> }
    }
  </mc-sheet>`,
  styles: `.num{width:72px;text-align:center;color:var(--mc-accent);font-weight:700}
    .unit{width:120px;color:var(--mc-accent);font-weight:700;appearance:auto}`,
})
export class ItemSheet {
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
  kind = signal<string>('recurring');
  every = signal(1);
  unit = signal<RecurrenceUnit>('week');
  participants = signal<number[]>([]);

  constructor() {
    // Cada vez que se abre, se reinicia con el artículo (edición) o con los valores por defecto (solo el usuario actual).
    effect(() => {
      if (!this.open()) return;
      const it = this.item();
      this.quantity.set(it?.quantity ?? 1);
      this.kind.set(it?.kind ?? 'recurring');
      this.every.set(it?.recurrence?.every ?? 1);
      this.unit.set(it ? (it.recurrence?.unit ?? 'month') : 'week');
      const me = this.meId();
      this.participants.set(it?.participantIds ?? (me != null ? [me] : []));
    });
  }

  unitLabel(u: string) { return S.add.units[u]; }
  setEvery(v: number | string) { const n = Math.round(Number(v)); this.every.set(Math.min(99, Math.max(1, Number.isFinite(n) ? n : 1))); }
  toggle(id: number) { this.participants.update((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); }

  submit() {
    const product = this.product(); if (!product) return;
    const recurrence: Recurrence | null = this.kind() === 'recurring' ? { every: this.every(), unit: this.unit() } : null;
    this.submitted.emit({ product, quantity: this.quantity(), kind: this.kind() as 'once' | 'recurring', recurrence, participantIds: this.participants() });
  }
}
