import { Component, input, model } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { McTile } from './mc-tile';
import { McStepper } from './mc-stepper';
import { CentsPipe } from '../pipes/cents.pipe';

/** Fila de cierre de compra: casilla 24 px, nombre + precio unitario, stepper compacto y subtotal. Desmarcada: opacidad .5. */
@Component({
  selector: 'mc-check-row',
  imports: [IonIcon, McTile, McStepper, CentsPipe],
  template: `<button type="button" class="box" role="checkbox" [attr.aria-checked]="checked()" [attr.aria-label]="name()" (click)="checked.set(!checked())">
      @if (checked()) { <ion-icon name="checkmark" aria-hidden="true"></ion-icon> }
    </button>
    <mc-tile [store]="store()" [src]="imageUrl()" [productId]="productId()" [name]="name()" />
    <div class="text" [class.off]="!checked()">
      <span class="mc-row-title">{{ name() }}</span>
      <span class="mc-secondary">{{ checked() ? (unitCents() ? (unitCents() | cents) : 'Sin precio') : 'No entra en este pedido' }}</span>
    </div>
    <mc-stepper class="compact" [(value)]="quantity" [disabled]="!checked()" />
    <span class="sub" [class.off]="!checked()">{{ checked() && unitCents() ? (unitCents() * quantity() | cents) : '—' }}</span>`,
  styles: `:host{display:flex;align-items:center;gap:10px;padding:12px;background:var(--mc-surface);border-radius:var(--mc-radius-card);box-sizing:border-box}
    .box{flex:none;width:44px;height:44px;margin:-10px;padding:10px;background:none;border:0;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .box::before{content:'';position:absolute}
    .box ion-icon,.box{color:var(--mc-on-accent)}
    .box{position:relative}
    .box::after{content:'';position:absolute;inset:10px;border-radius:7px;border:2px solid var(--mc-accent);background:transparent;z-index:0}
    .box[aria-checked='true']::after{background:var(--mc-accent)}
    .box ion-icon{position:relative;z-index:1;font-size:18px}
    .text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;overflow-wrap:anywhere}
    .off{opacity:.5}
    .sub{white-space:nowrap;min-width:64px;text-align:right;font:800 16px var(--mc-font);font-variant-numeric:tabular-nums}
    @media(max-width:520px){
      :host{display:grid;grid-template-columns:24px 48px minmax(0,1fr) auto}
      .text{grid-column:3/-1}
      mc-stepper{grid-column:2/4;justify-self:start}
      .sub{grid-column:4}
    }`,
})
export class McCheckRow {
  name = input.required<string>();
  store = input('');
  productId = input<number>();
  imageUrl = input.required<string | null>();
  unitCents = input.required<number>();
  checked = model(true);
  quantity = model(1);
}
