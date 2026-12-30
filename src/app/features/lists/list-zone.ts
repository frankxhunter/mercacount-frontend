import { storeIds } from '../../core/models/stores';
import { Component, computed, input, model } from '@angular/core';
import { PostalInput, validPostal } from '../../shared/postal-input';
import { ShoppingZone } from '../../core/models';
import { BranchPicker } from '../catalog/branch-picker';

export const validZone = (zone: ShoppingZone | null) =>
  !!zone && validPostal(zone.postalCode);

@Component({
  selector: 'mc-list-zone',
  imports: [BranchPicker, PostalInput],
  template: `
    <div class="mc-field">
      <label for="list-postal">Código postal</label>
      <mc-postal-input fieldId="list-postal" [postal]="postal()" (postalChange)="changePostal($event)" />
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
    .mc-secondary {font-size:13px}
    mc-branch-picker + mc-branch-picker {border-top:1px solid var(--mc-divider)}
  `],
})
export class ListZone {
  readonly zone = model.required<ShoppingZone | null>();
  readonly store = input.required<string>();
  readonly selected = computed(() => storeIds(this.store()));
  readonly postal = computed(() => this.zone()?.postalCode ?? '');
  readonly valid = computed(() => validZone(this.zone()));

  changePostal(postalCode: string) {
    if (postalCode !== this.postal()) this.zone.set({ postalCode });
  }
}
