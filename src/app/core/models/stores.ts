export const stores = [
  { value: 'mercadona', label: 'Mercadona' },
  { value: 'lidl', label: 'Lidl' },
  { value: 'both', label: 'Ambas' },
];

export function storeLabel(store: string) {
  return store === 'both' ? 'Mercadona y Lidl' : store === 'lidl' ? 'Lidl' : 'Mercadona';
}

export const lidlNotice = 'Lidl usa la tienda de tu código postal. Si no hay coincidencia, se toma Cuenca como referencia.';
