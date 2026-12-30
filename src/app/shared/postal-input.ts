import { Component, input, output, signal } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular';
import { locateOutline } from 'ionicons/icons';

export const validPostal = (code: string) => /^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$/.test(code);

@Component({
  selector: 'mc-postal-input',
  imports: [IonIcon, IonSpinner],
  template: `
      <div class="mc-input-wrap">
        <input [id]="fieldId()" class="mc-input" inputmode="numeric" [attr.autocomplete]="autocomplete()" maxlength="5"
          [value]="postal()" (input)="changePostal($any($event.target))" placeholder="Ej. 08204"
          (blur)="commit.emit()" (keydown.enter)="commit.emit()" />
        <button type="button" class="mc-input-action" [disabled]="locating()" (click)="locate()"
          [attr.aria-label]="locating() ? 'Buscando código postal' : 'Usar mi ubicación'">
          @if (locating()) {
            <ion-spinner name="crescent" aria-hidden="true" />
          } @else {
            <ion-icon [icon]="locateOutline" aria-hidden="true" />
          }
        </button>
      </div>
      @if (locationError()) { <span role="alert" class="mc-error-text">{{ locationError() }}</span> }
  `,
  styles: [`
    :host {display:block}
    .mc-input {padding-right:52px}
    .mc-input-action {display:grid;place-items:center;width:44px;right:4px;border-radius:10px}
    ion-icon, ion-spinner {width:22px;height:22px;color:inherit}
  `],
})
export class PostalInput {
  readonly fieldId = input.required<string>();
  readonly autocomplete = input('off');
  readonly postal = input.required<string>();
  readonly postalChange = output<string>();
  readonly commit = output<void>();
  readonly locateOutline = locateOutline;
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
      if (typeof postalCode !== 'string' || !validPostal(postalCode)) throw new Error();
      if (!lookup.signal.aborted) {
        this.postalChange.emit(postalCode);
        this.commit.emit();
      }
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
    if (input.value !== this.postal()) this.postalChange.emit(input.value);
  }
}
