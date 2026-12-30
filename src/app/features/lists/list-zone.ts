import { storeIds } from '../../core/models/stores';
import { Component, computed, input, model, signal } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular';
import { locateOutline } from 'ionicons/icons';
import { ShoppingZone } from '../../core/models';
import { BranchPicker } from '../catalog/branch-picker';

export const validZone = (zone: ShoppingZone | null) =>
  !!zone && /^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$/.test(zone.postalCode);

@Component({
  selector: 'mc-list-zone',
  imports: [BranchPicker, IonIcon, IonSpinner],
  template: `
    <div class="mc-field">
      <label for="list-postal">Código postal</label>
      <div class="mc-input-wrap">
        <input id="list-postal" class="mc-input" inputmode="numeric" autocomplete="off" maxlength="5"
          [value]="postal()" (input)="changePostal($any($event.target))" placeholder="Ej. 08204" />
        <button type="button" class="mc-input-action" [disabled]="locating()" (click)="locate()"
          [attr.aria-label]="locating() ? 'Buscando código postal' : 'Usar mi ubicación'">
          @if (locating()) {
            <ion-spinner name="crescent" aria-hidden="true" />
          } @else {
            <ion-icon [icon]="locateOutline" aria-hidden="true" />
          }
        </button>
      </div>
      <span class="mc-secondary">Código postal y tiendas de esta lista. Los comparten todos sus miembros.</span>
      @if (locationError()) { <span role="alert" class="mc-error-text">{{ locationError() }}</span> }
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
    .mc-input {padding-right:52px}
    .mc-input-action {display:grid;place-items:center;width:44px;right:4px;border-radius:10px}
    ion-icon, ion-spinner {width:22px;height:22px;color:inherit}
    .mc-secondary {font-size:13px}
    mc-branch-picker + mc-branch-picker {border-top:1px solid var(--mc-divider)}
  `],
})
export class ListZone {
  readonly locateOutline = locateOutline;
  readonly zone = model.required<ShoppingZone | null>();
  readonly store = input.required<string>();
  readonly selected = computed(() => storeIds(this.store()));
  readonly postal = computed(() => this.zone()?.postalCode ?? '');
  readonly valid = computed(() => validZone(this.zone()));

  readonly locating = signal(false);
  readonly locationError = signal('');
  private lookup?: AbortController;

  ngOnDestroy() {
    this.lookup?.abort();
  }

  async locate() {
    const lookup = this.lookup = new AbortController();
    this.locating.set(true);
    this.locationError.set('');
    const timeout = setTimeout(() => lookup.abort(), 20000);
    try {
      const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
        lookup.signal.onabort = () => reject(new Error('Timeout'));
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000, enableHighAccuracy: true });
      });
      if (lookup.signal.aborted) return;
      const params = new URLSearchParams({ lon: coords.longitude.toFixed(4), lat: coords.latitude.toFixed(4) });
      const response = await fetch('https://www.cartociudad.es/geocoder/api/geocoder/reverseGeocode?' + params, {
        signal: lookup.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      });
      if (!response.ok) throw new Error();
      const { postalCode } = await response.json();
      if (typeof postalCode !== 'string' || !validZone({ postalCode })) throw new Error();
      if (!lookup.signal.aborted && postalCode !== this.postal()) this.zone.set({ postalCode });
    } catch (error) {
      if (this.lookup === lookup) {
        this.locationError.set((error as GeolocationPositionError)?.code === 1
          ? 'Sin permiso de ubicación. Escribe el código postal a mano.'
          : 'No se pudo detectar el código postal. Escríbelo a mano o vuelve a intentarlo.');
      }
    } finally {
      clearTimeout(timeout);
      if (this.lookup === lookup) this.locating.set(false);
    }
  }

  changePostal(input: HTMLInputElement) {
    this.lookup?.abort();
    this.lookup = undefined;
    this.locating.set(false);
    this.locationError.set('');
    input.value = input.value.replace(/\D/g, '').slice(0, 5);
    if (input.value !== this.postal()) this.zone.set({ postalCode: input.value });
  }
}
