import assert from 'node:assert/strict';
import test from 'node:test';
import { unitDifference } from '../src/app/features/comparison/offer-size.ts';

const offer = (amount, quantity, totalCents, unit = 'ud') => ({ size: { amount, unit }, quantity, totalCents });
const difference = (from, to) => unitDifference(from, to)?.replaceAll('\u00a0', ' ');

test('compara por huevo antes de redondear aunque sobren unidades', () => {
  const eggs = offer(24, 1, 525);
  assert.equal(difference(eggs, offer(18, 2, 878)), '36 ud · +0,025 €/ud');
  assert.equal(difference(eggs, offer(12, 2, 668)), '24 ud · +0,06 €/ud');
  assert.equal(difference(eggs, offer(24, 1, 524)), '24 ud · Ahorro < 0,001 €/ud');
});

test('un total mayor puede ser más barato por kilo, y solo se comparan medidas compatibles', () => {
  const kilo = offer(1, 1, 200, 'kg');
  assert.equal(difference(kilo, offer(0.75, 2, 280, 'kg')), '1,5 kg · -0,133 €/kg');
  assert.equal(unitDifference(kilo, offer(1, 1, 200, 'l')), null);
  assert.equal(difference(offer(0.5, 2, 120, 'l'), offer(1, 1, 120, 'l')), '1 l · Mismo precio por l');
});
