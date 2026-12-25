export const individualStores = [
  { value: 'mercadona', label: 'Mercadona', logo: 'assets/stores/mercadona.png' },
  { value: 'lidl', label: 'Lidl', logo: 'assets/stores/lidl.svg' },
];

export const stores = [
  ...individualStores,
  { value: 'both', label: 'Ambas' },
];

export function storeLabel(store: string) {
  return store === 'both' ? 'Mercadona y Lidl' : store === 'lidl' ? 'Lidl' : 'Mercadona';
}

export const lidlNotice = 'Lidl usa la tienda de tu código postal. Si no hay coincidencia, se toma Cuenca como referencia.';
