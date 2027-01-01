import { priceOrigin } from './price-origin';
import { Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { arrowForwardOutline } from 'ionicons/icons';
import type { Offer } from '../../core/api/comparison.api';
import { storeLabel } from '../../core/models/stores';
import { McTile } from '../../shared/components';
import { CentsPipe } from '../../shared/pipes/cents.pipe';
import { offerSize } from './offer-size';

@Component({
  selector: 'mc-offer-pair',
  imports: [McTile, IonIcon, CentsPipe],
  template: `
    @for (offer of [original(), alternative()]; track $index; let first = $first) {
      <div class="offer">
        <span class="mc-visually-hidden">{{ first ? 'En tu lista' : 'Alternativa' }} · {{ label(offer.product.store) }}</span>
        <div class="pack">
          <mc-tile [productId]="offer.product.id" [src]="offer.product.imageUrl" [store]="offer.product.store" [name]="offer.product.name" [size]="50" />
          <div>
            <b [class.good]="offer.totalCents < (first ? alternative() : original()).totalCents">{{ offer.totalCents | cents }}</b>
            <span>{{ size(offer) }}</span>
          </div>
        </div>
        <strong>{{ offer.product.name }}</strong>
        @if (details()) {
          <span>{{ label(offer.product.store) }} · {{ offer.perUnitCents | cents }}/{{ offer.size?.unit }}</span>
          <span>{{ priceOrigin(offer) }}</span>
        }
      </div>
      @if (first) { <ion-icon [icon]="arrow" aria-hidden="true" /> }
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr); gap: clamp(6px, 4vw - 9px, 32px); }
    .offer { overflow-wrap: anywhere; display: flex; flex-direction: column; gap: 8px; }
    .pack { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    mc-tile { z-index: 1; }
    b { white-space:nowrap; font-size: 17px; font-weight: 800; }
    .good { color: var(--mc-positive); }
    strong { flex: 1; font-size: 16px; line-height: 1.3; }
    span { display: block; font-size: 13px; color: var(--mc-text-muted); }
    ion-icon { margin-top: 13px; font-size: 24px; color: var(--mc-text-muted); }
    @media (max-width: 360px) {
      :host { gap: 3px; }
      .pack { column-gap: 7px; }
      b { font-size: 15px; }
      span { font-size: 12px; }
    }
  `,
})
export class OfferPair {
  original = input.required<Offer>();
  alternative = input.required<Offer>();
  details = input(false);
  readonly arrow = arrowForwardOutline;
  readonly size = offerSize;
  readonly label = storeLabel;
  readonly priceOrigin = priceOrigin;
}
