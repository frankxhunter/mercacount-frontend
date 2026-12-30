import { Component, computed, effect, ElementRef, viewChild, inject, input, output, signal } from '@angular/core';
import { CatalogApi } from '../../core/api/catalog.api';
import { BranchDirectory, ShoppingZone } from '../../core/models';
import { MeService } from '../../core/services/me.service';

import { individualStores } from '../../core/models/stores';

const keys = {
  mercadona: 'mercadonaStoreCode',
  lidl: 'lidlStoreCode',
  dia: 'diaStoreCode',
  carrefour: 'carrefourStoreCode',
} as const;

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

@Component({
  selector: 'mc-branch-picker',
  templateUrl: './branch-picker.html',
  styleUrl: './branch-picker.scss',
})
export class BranchPicker {
  private readonly profile = inject(MeService);
  private readonly api = inject(CatalogApi);
  readonly store = input.required<keyof typeof keys>();
  readonly label = input<string | null>(null);
  readonly zone = input<ShoppingZone | null>(null);
  readonly picked = output<ShoppingZone>();
  readonly changed = output<void>();
  readonly geographic = computed(() => this.store() !== 'lidl');
  readonly brand = computed(() => individualStores.find(s => s.value === this.store())!);
  readonly chain = computed(() => this.brand().label);
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly query = signal('');
  readonly limit = signal(30);
  readonly error = signal('');
  readonly data = signal<BranchDirectory | null>(null);
  readonly branches = computed(() => this.data()?.branches ?? []);
  readonly postal = computed(() => this.zone()?.postalCode ?? this.profile.me()?.postalCode ?? '');
  readonly key = computed(() => keys[this.store()]);
  readonly chosen = computed(() => (this.zone() ?? this.profile.me())?.[this.key()]);
  readonly current = computed(() => {
    const code = this.chosen() || this.data()?.automatic;
    return this.branches().find(s => s.code === code);
  });
  readonly fallback = computed(() => !this.chosen() && !!this.current() && this.current()?.postalCode !== this.postal());
  readonly title = computed(() => {
    const branch = this.current();
    if (branch && !this.geographic() && !this.chosen() && branch.distanceKm != null) return branch.name + " · " + this.distance(branch.distanceKm) + " km";
    if (branch) return branch.name + (this.fallback() ? ' (referencia)' : '');
    const label = this.label();
    if (label) return label;
    if (this.chosen()) return 'Revisar tienda';
    return this.postal() ? 'Zona ' + this.postal() : 'Elegir tienda';
  });
  readonly matches = computed(() => {
    const q = normalize(this.query());
    if (!q) return this.branches();
    return this.branches().filter(s => normalize([s.name, s.locality, s.address, s.postalCode].join(' ')).includes(q));
  });

  private version = 0;
  constructor() {
    effect(() => { void this.load(this.postal(), this.store()); });
  }

  async load(postal: string, store: string) {
    const version = ++this.version;
    this.loading.set(true);
    this.data.set(null);
    this.error.set('');
    try {
      const data = await this.api.branches(store, postal);
      if (version === this.version) this.data.set(data);
    } catch {
      if (version === this.version) this.error.set('No se pudieron cargar las tiendas. Cierra y vuelve a abrir el selector.');
    } finally { if (version === this.version) this.loading.set(false); }
  }

  distance(km: number) { return km.toLocaleString('es-ES', { maximumFractionDigits: 1 }); }

  more() { this.limit.update(n => n + 30); }

  closeOutside(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }

  show() {
    this.dialog().nativeElement.showModal();
    this.query.set('');
    this.limit.set(30);
    this.error.set('');
    if (!this.loading() && !this.branches().length) void this.load(this.postal(), this.store());
  }

  shortName(name: string) {
    if (!this.geographic()) return name;
    const [locality, ...parts] = name.split(' · ');
    const address = parts.join(' · ');
    const coordinates = /^-?\d+\.\d+,\s*-?\d+\.\d+/;
    if (coordinates.test(address)) return locality + (address.endsWith('(referencia)') ? ' (referencia)' : '');
    return address || name;
  }

  async choose(code: string) {
    const zone = this.zone();
    if (zone) {
      this.picked.emit({ ...zone, [this.key()]: code || null });
      this.dialog().nativeElement.close();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      const me = await this.profile.update({ [this.key()]: code });
      if ((me[this.key()] ?? '') !== code) throw new Error();
      this.dialog().nativeElement.close();
      this.changed.emit();
    } catch {
      this.error.set(this.store() === 'mercadona' ? 'No se pudo usar el catálogo de esa zona. Prueba otra tienda o inténtalo más tarde.'
        : 'No se pudo guardar la tienda. Inténtalo de nuevo.');
    } finally { this.saving.set(false); }
  }
}
