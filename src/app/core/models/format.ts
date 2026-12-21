const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
/** Los importes llegan en céntimos enteros; se divide entre 100 solo al mostrar. */
export const formatCents = (c: number) => eur.format(c / 100);
export const centsFromEuros = (v: string | number) => Math.round(Number(String(v).replace(',', '.')) * 100) || 0;
export const eurosFromCents = (c: number) => (c / 100).toFixed(2).replace('.', ',');

const MEMBER_COLORS = ['#B7ECC5', '#F6DDBE', '#BFD3FA', '#F4C6D7', '#DCCBF5', '#FFE9A8'];
export const memberColor = (index: number) => MEMBER_COLORS[((index % MEMBER_COLORS.length) + MEMBER_COLORS.length) % MEMBER_COLORS.length];
export const initialOf = (name: string | null | undefined, email: string) => ((name?.trim() || email).charAt(0) || '?').toUpperCase();
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: iso.length === 10 ? 'UTC' : undefined }).format(new Date(iso)).replace('.', '');
