import type { Offer } from '../../core/api/comparison.api';

const amount = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 });

export function offerSize(offer: Offer): string {
  if (!offer.size) return offer.product.packaging || '—';
  let { amount: value, unit } = offer.size;
  if (value < 1 && (unit === 'kg' || unit === 'l')) {
    value *= 1000;
    unit = unit === 'kg' ? 'g' : 'ml';
  }
  const count = offer.quantity > 1 ? offer.quantity + ' × ' : '';
  return count + amount.format(value) + ' ' + unit;
}
