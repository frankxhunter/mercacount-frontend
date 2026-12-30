import { storeIds } from '../../core/models/stores';
import { Component, computed, input, model } from '@angular/core';
import { ShoppingZone } from '../../core/models';
import { BranchPicker } from '../catalog/branch-picker';

export const validZone = (zone: ShoppingZone | null) =>
  !!zone && /^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$/.test(zone.postalCode);

@Component({
  selector: 'mc-list-zone',
  imports: [BranchPicker],
  template: `
    <div class="mc-field">
      <div class="heading">
        <label for="list-postal">Código postal</label>
      </div>
      <input id="list-postal" class="mc-input" inputmode="numeric" autocomplete="off" maxlength="5"
        [value]="postal()" (input)="changePostal($any($event.target))" placeholder="Ej. 08204" />
      <span class="mc-secondary">Código postal y tiendas de esta lista. Los comparten todos sus miembros.</span>
      @if (zone() && !valid()) { <span role="alert" class="mc-error-text">Introduce un código postal válido de cinco cifras.</span> }
    </div>
    @if (zone() && valid()) {
      @if (selected().includes('mercadona')) {
        <mc-branch-picker store="mercadona" [zone]="zone()" (picked)="zone.set($event)" />
      }
      @if (selected().includes('lidl')) {
        <mc-branch-picker store="lidl" [zone]="zone()" (picked)="zone.set($event)" />
      }
      @if (selected().includes('carrefour')) {
        <mc-branch-picker store="carrefour" [zone]="zone()" (picked)="zone.set($event)" />
      }
      @if (selected().includes('dia')) {
        <mc-branch-picker store="dia" [zone]="zone()" (picked)="zone.set($event)" />
      }
    }`,
  styles: [`
    :host {display:block}
    .mc-field {margin:10px 0 12px}
    label {font-size:14px;font-weight:700}
    .heading {min-height:40px}
    .mc-secondary {font-size:13px}
    mc-branch-picker + mc-branch-picker {border-top:1px solid var(--mc-divider)}
    .heading {display:flex;align-items:center;justify-content:space-between;gap:8px}
  `],
})
export class ListZone {
  readonly zone = model.required<ShoppingZone | null>();
  readonly store = input.required<string>();
  readonly selected = computed(() => storeIds(this.store()));
  readonly postal = computed(() => this.zone()?.postalCode ?? '');
  readonly valid = computed(() => validZone(this.zone()));

  changePostal(input: HTMLInputElement) {
    input.value = input.value.replace(/\D/g, '').slice(0, 5);
    if (input.value !== this.postal()) this.zone.set({ postalCode: input.value });
  }
}
