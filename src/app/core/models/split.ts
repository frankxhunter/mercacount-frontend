/** Reparte céntimos enteros a partes iguales; los céntimos sobrantes van a los primeros, así la suma es exacta. */
export function splitCents(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor(total / parts);
  let rest = total - base * parts;
  return Array.from({ length: parts }, () => base + (rest-- > 0 ? 1 : 0));
}

export function hasReliablePrice(product: { unitPriceCents: number }): boolean {
  return product.unitPriceCents > 0;
}

export function orderParts(total: number, ids: number[], shares?: Record<number, number>): number[] {
  return shares && Object.keys(shares).length ? ids.map(id => shares[id]) : splitCents(total, ids.length);
}
