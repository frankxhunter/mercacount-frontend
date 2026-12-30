import { Shares } from '../../core/models';
import { centsFromEuros, formatCents } from '../../core/models/format';
import { splitCents } from '../../core/models/split';

export interface Draft {
  ids: number[];
  amounts: Record<number, string>;
}

export function validAmount(raw: string): boolean {
  return /^\d{1,8}([.,]\d{1,2})?$/.test(raw.trim());
}

export function allocate(total: number, draft: Draft) {
  const shares: Shares = {};
  const automatic: number[] = [];
  let remaining = total;
  let error = draft.ids.length ? '' : 'Elige al menos una persona.';
  for (const id of draft.ids) {
    const raw = draft.amounts[id]?.trim();
    if (!raw) {
      automatic.push(id);
    } else if (!validAmount(raw)) {
      error = 'Usa importes positivos o cero con hasta dos decimales.';
    } else {
      shares[id] = centsFromEuros(raw);
      remaining -= shares[id];
    }
  }
  if (!error && remaining < 0) error = 'Sobran ' + formatCents(-remaining) + '.';
  if (!error && remaining > 0 && !automatic.length) error = 'Faltan ' + formatCents(remaining) + '.';
  splitCents(Math.max(0, remaining), automatic.length).forEach((value, i) => shares[automatic[i]] = value);
  return { shares, error, draft, total };
}
