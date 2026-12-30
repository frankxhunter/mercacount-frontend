export const localStores = [
  { value: 'mercadona', label: 'Mercadona', logo: 'assets/stores/mercadona.png' },
  { value: 'lidl', label: 'Lidl', logo: 'assets/stores/lidl.svg' },
];

export const individualStores = [
  ...localStores,
  { value: 'carrefour', label: 'Carrefour', logo: 'assets/stores/carrefour.svg' },
  { value: 'dia', label: 'Dia', logo: 'assets/stores/dia.webp' },
];

// «both» conserva el significado de las listas creadas con las dos cadenas originales.
export function storeIds(selection: string) {
  return selection === 'both' ? localStores.map(s => s.value) : selection.split(',').filter(Boolean);
}

export function storeSelection(ids: string[]) {
  const values = individualStores.filter(s => ids.includes(s.value)).map(s => s.value);
  return values.join(',') === 'mercadona,lidl' ? 'both' : values.join(',');
}

const names = new Intl.ListFormat('es');

export function storeLabel(store: string) {
  if (!store) return 'Tienda sin especificar';
  return names.format(storeIds(store).map(id => individualStores.find(s => s.value === id)?.label ?? id));
}
