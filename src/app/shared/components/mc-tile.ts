import { ProductImages } from '../../core/api/product-images';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { individualStores } from '../../core/models/stores';
import { IonIcon, IonModal } from '@ionic/angular';

@Component({
  selector: 'mc-tile',
  imports: [IonIcon, IonModal],
  template: `
    @if (image(); as url) {
      <button type="button" class="thumbnail" aria-haspopup="dialog"
        [attr.aria-label]="'Ampliar imagen de ' + name()"
        (keydown.enter)="$event.stopPropagation()" (click)="$event.stopPropagation(); preview.set(true)">
        <img [src]="url" alt="" loading="lazy" (error)="imageFailed(url)" />
      </button>
      @if (preview()) {
        <ion-modal #modal class="mc-image-modal" [isOpen]="true" [attr.aria-label]="name()" (didDismiss)="preview.set(false)">
          <ng-template>
            <div class="viewer">
              <header>
                <span class="mc-row-title">{{ name() }}</span>
                <button type="button" aria-label="Cerrar imagen" (click)="modal.dismiss()">
                  <ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon>
                </button>
              </header>
              <img [src]="url" [alt]="name()" />
            </div>
          </ng-template>
        </ion-modal>
      }
    } @else {
      <span class="initial">{{ initial() || name().charAt(0) }}</span>
    }
    @if (storeLogo(); as logo) {
      <img class="store-logo" [src]="logo" width="16" height="16" alt="" />
    }`,
  styles: `:host{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--s,48px);height:var(--s,48px);border-radius:12px;background:var(--mc-surface-2);position:relative}
    .store-logo{position:absolute;bottom:-3px;inset-inline-end:-3px;pointer-events:none;object-fit:contain;background:white;border-radius:4px;box-shadow:0 0 0 2px var(--mc-surface)}
    .thumbnail,.thumbnail img{display:block;width:100%;height:100%;object-fit:cover}
    .thumbnail{overflow:hidden;padding:0;background:transparent;cursor:zoom-in;border-radius:inherit}
    .thumbnail:focus-visible{outline-offset:-2px}
    .initial{font:800 21px var(--mc-display);color:var(--mc-ink);background:var(--tile-color,#b6dcfb);display:grid;place-items:center;width:100%;height:100%;border-radius:inherit}
    .viewer{display:flex;flex-direction:column;color:var(--mc-text)}
    header{display:flex;align-items:center;gap:12px;padding:6px 6px 6px 16px}
    header span{flex:1;overflow-wrap:anywhere}
    header button{display:grid;place-items:center;flex:none;width:44px;height:44px;background:transparent;color:inherit;font-size:26px}
    .viewer img{display:block;width:100%;aspect-ratio:1;max-height:70dvh;object-fit:contain;background:white}`,
  host: { '[style.--s.px]': 'size()' },
})
export class McTile {
  productId = input<number>();
  private readonly images = inject(ProductImages);

  protected async imageFailed(url: string) {
    const id = this.productId();
    this.image.set(null);
    this.preview.set(false);
    if (!id || url !== this.src() || !['carrefour', 'dia'].includes(this.store())) return;
    const fallback = await this.images.load(id);
    if (this.productId() === id && this.src() === url) this.image.set(fallback);
  }

  src = input<string | null>(null);
  store = input('');
  protected readonly storeLogo = computed(() => individualStores.find(s => s.value === this.store())?.logo);
  name = input('');
  initial = input('');
  size = input(48);
  protected readonly image = linkedSignal(this.src);
  protected readonly preview = signal(false);
}
