/** Reparte céntimos enteros a partes iguales; los céntimos sobrantes van a los primeros, así la suma es exacta. */
export function splitCents(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.floor(total / parts);
  let rest = total - base * parts;
  return Array.from({ length: parts }, () => base + (rest-- > 0 ? 1 : 0));
}

/**
 * PENDIENTE de confirmar con el backend (plan, sección 7): los precios de fruta, carne y pescado a granel pueden no ser
 * fiables. Cuando haya un criterio verificado, devuélvelo aquí y los totales dejarán de usar esos productos.
 */
export function hasReliablePrice(_product: { unitPriceCents: number }): boolean { return true; }
