import { Component, input, model } from '@angular/core';
import { IonSegment, IonSegmentButton, IonLabel } from '@ionic/angular';

/** Control segmentado sobre ion-segment. */
@Component({
  selector: 'mc-segment',
  imports: [IonSegment, IonSegmentButton, IonLabel],
  template: `<ion-segment [value]="value()" (ionChange)="onChange($event)" [attr.aria-label]="ariaLabel()">
    @for (o of options(); track o.value) {
      <ion-segment-button [value]="o.value">
        @if (o.logo && options().length > 3) {
          <img [src]="o.logo" [alt]="o.label" width="24" height="24" />
        } @else { <ion-label>{{ o.label }}</ion-label> }
      </ion-segment-button>
    }</ion-segment>`,
  styles: `ion-segment{--background:var(--mc-surface-2);background:var(--mc-surface-2);border-radius:28px;padding:3px;min-height:44px}
    ion-segment-button{flex:1 1 auto;--background:transparent;--background-checked:var(--mc-segment-active);--indicator-color:transparent;--color:var(--mc-text-muted);--color-checked:var(--mc-bg);--border-radius:26px;--indicator-box-shadow:none;min-height:44px;min-width:0;--padding-start:2px;--padding-end:2px;font:600 13px var(--mc-font);text-transform:none;letter-spacing:0;margin:0}
    ion-segment-button::part(indicator-background){border-radius:26px}
    ion-segment-button.segment-button-checked{font-weight:700}
    img{object-fit:contain}
    ion-label{font-size:clamp(11px,3.4vw,14px);overflow:visible;text-overflow:clip}`,
})
export class McSegment {
  options = input.required<{ value: string; label: string; logo?: string }[]>();
  value = model('');
  ariaLabel = input('');
  onChange(ev: CustomEvent) { const v = ev.detail.value; if (typeof v === 'string' && v !== this.value()) this.value.set(v); }
}
