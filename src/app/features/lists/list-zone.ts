import { Component, computed, inject, input, model } from '@angular/core';
import { ShoppingZone } from '../../core/models';
import { MeService } from '../../core/services/me.service';
import { BranchPicker } from '../catalog/branch-picker';

export const validZone = (zone: ShoppingZone | null) =>
  !zone || /^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$/.test(zone.postalCode);

@Component({
  selector: 'mc-list-zone',
  imports: [BranchPicker],
  template: `
    <div class="mc-field">
      <div class="heading">
        <label for="list-postal">Código postal</label>
        @if (zone()) {
          <button type="button" class="mc-link" (click)="zone.set(null)">Usar perfil</button>
        }
      </div>
      <input id="list-postal" class="mc-input" inputmode="numeric" autocomplete="off" maxlength="5"
        [value]="postal()" (input)="changePostal($any($event.target))" placeholder="Ej. 08204" />
      @if (zone()) {
        <span class="mc-secondary">Zona compartida solo en esta lista</span>
        @if (!valid()) { <span role="alert" class="mc-error-text">Introduce un código postal válido de cinco cifras.</span> }
      } @else {
        <span class="mc-secondary">Cada miembro usa su perfil.</span>
      }
    </div>
    @if (zone() && valid()) {
      @if (store() === 'mercadona' || store() === 'both') {
        <mc-branch-picker store="mercadona" [zone]="zone()" (picked)="zone.set($event)" />
      }
      @if (store() === 'lidl' || store() === 'both') {
        <mc-branch-picker store="lidl" [zone]="zone()" (picked)="zone.set($event)" />
      }
    } @else if (!zone() && postal()) {
      <button type="button" class="mc-link" (click)="zone.set({ postalCode: postal() })">Personalizar tiendas</button>
    }`,
  styles: [`
    :host {display:block}
    .mc-field {margin:10px 0 12px}
    label {font-size:14px;font-weight:700}
    .heading {min-height:40px}
    .mc-secondary {font-size:13px}
    mc-branch-picker + mc-branch-picker {border-top:1px solid var(--mc-divider)}
    .heading {display:flex;align-items:center;justify-content:space-between;gap:8px}
    button {min-height:44px;font-size:14px}
  `],
})
export class ListZone {
  readonly zone = model.required<ShoppingZone | null>();
  readonly store = input.required<string>();
  private readonly profile = inject(MeService);
  readonly postal = computed(() => this.zone()?.postalCode ?? this.profile.me()?.postalCode ?? '');
  readonly valid = computed(() => validZone(this.zone()));

  changePostal(input: HTMLInputElement) {
    input.value = input.value.replace(/\D/g, '').slice(0, 5);
    if (input.value !== this.postal()) this.zone.set({ postalCode: input.value });
  }
}
