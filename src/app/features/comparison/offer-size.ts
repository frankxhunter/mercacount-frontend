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

const signedPrice = new Intl.NumberFormat('es-ES', {
  style: 'currency', currency: 'EUR', signDisplay: 'exceptZero', maximumFractionDigits: 3,
});

export function unitDifference(original: Offer, alternative: Offer): string | null {
  const size = alternative.size;
  if (!size || !original.size || original.size.unit !== size.unit) return null;
  const needed = original.size.amount * original.quantity;
  const bought = size.amount * alternative.quantity;
  if (!(needed > 0 && bought > 0)) return null;

  // Compare before rounding. A one-cent difference across 24 eggs is smaller than a cent per egg.
  const difference = (alternative.totalCents / bought - original.totalCents / needed) / 100;
  const price = Math.abs(difference) < 1e-10 ? 'Mismo precio por ' + size.unit
    : Math.abs(difference) < 0.0005 ? (difference < 0 ? 'Ahorro' : 'Sobrecoste') + ' < 0,001 €/' + size.unit
    : signedPrice.format(difference) + '/' + size.unit;
  return amount.format(bought) + ' ' + size.unit + ' · ' + price;
}
