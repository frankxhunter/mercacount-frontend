import { Component, input, model } from '@angular/core';
import { IonSegment, IonSegmentButton, IonLabel } from '@ionic/angular';

/** Control segmentado sobre ion-segment. Fondo surface, radio 10; activo: segment-active, radio 8, peso 700. */
@Component({
  selector: 'mc-segment',
  imports: [IonSegment, IonSegmentButton, IonLabel],
  template: `<ion-segment [value]="value()" (ionChange)="onChange($event)" [attr.aria-label]="ariaLabel()">
    @for (o of options(); track o.value) {
      <ion-segment-button [value]="o.value" layout="icon-hide"><ion-label>{{ o.label }}</ion-label></ion-segment-button>
    }</ion-segment>`,
  styles: `ion-segment{--background:var(--mc-surface);background:var(--mc-surface);border-radius:10px;padding:3px;min-height:44px}
    ion-segment-button{--background:transparent;--background-checked:var(--mc-segment-active);--indicator-color:transparent;--color:var(--mc-text-muted);--color-checked:var(--mc-text);--border-radius:8px;--indicator-box-shadow:none;min-height:38px;min-width:0;--padding-start:2px;--padding-end:2px;font:400 13px var(--mc-font);text-transform:none;letter-spacing:0;margin:0}
    ion-segment-button::part(indicator-background){border-radius:8px}
    ion-segment-button.segment-button-checked{font-weight:700}
    ion-label{font-size:13px;overflow:visible;text-overflow:clip}`,
})
export class McSegment {
  options = input.required<{ value: string; label: string }[]>();
  value = model('');
  ariaLabel = input('');
  onChange(ev: CustomEvent) { const v = ev.detail.value; if (typeof v === 'string' && v !== this.value()) this.value.set(v); }
}
