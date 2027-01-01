import type { Product } from '../../core/models';
import { storeLabel } from '../../core/models/stores';

const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' });

export function priceOrigin({ product: p }: { product: Product }) {
  if (!p.consultedAt) return '';
  const source = p.store === 'carrefour' ? 'ORDO · Referencia nacional'
    : storeLabel(p.store) + (p.store === 'lidl' ? ' · Sucursal ' : p.store === 'dia' ? ' · Reparto ' : ' · Almacén ') + (p.store === 'lidl' && p.warehouseCode === 'ES' ? 'ES0573' : p.warehouseCode);
  const expired = p.validUntil && Date.parse(p.validUntil) <= Date.now();
  return source + ' · Consultado ' + date.format(new Date(p.consultedAt)) +
    (expired ? ' · Precio caducado' : p.validUntil ? ' · Revisar antes del ' + date.format(new Date(p.validUntil)) : '');
}
