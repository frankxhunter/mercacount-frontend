import { Component, input, linkedSignal, signal } from '@angular/core';
import { IonIcon, IonModal } from '@ionic/angular';

@Component({
  selector: 'mc-tile',
  imports: [IonIcon, IonModal],
  template: `
    @if (image(); as url) {
      <button type="button" class="thumbnail" aria-haspopup="dialog"
        [attr.aria-label]="'Ampliar imagen de ' + name()"
        (keydown.enter)="$event.stopPropagation()" (click)="$event.stopPropagation(); preview.set(true)">
        <img [src]="url" alt="" loading="lazy" (error)="image.set(null)" />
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
    }`,
  styles: `:host{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--s,48px);height:var(--s,48px);border-radius:12px;background:var(--mc-surface-2);overflow:hidden}
    .thumbnail,.thumbnail img{display:block;width:100%;height:100%;object-fit:cover}
    .thumbnail{padding:0;background:transparent;cursor:zoom-in;border-radius:inherit}
    .thumbnail:focus-visible{outline-offset:-2px}
    .initial{font-size:20px;font-weight:800;color:var(--mc-accent)}
    .viewer{display:flex;flex-direction:column;color:var(--mc-text)}
    header{display:flex;align-items:center;gap:12px;padding:6px 6px 6px 16px}
    header span{flex:1;overflow-wrap:anywhere}
    header button{display:grid;place-items:center;flex:none;width:44px;height:44px;background:transparent;color:inherit;font-size:26px}
    .viewer img{display:block;width:100%;aspect-ratio:1;max-height:70dvh;object-fit:contain;background:white}`,
  host: { '[style.--s.px]': 'size()' },
})
export class McTile {
  src = input<string | null>(null);
  name = input('');
  initial = input('');
  size = input(48);
  protected readonly image = linkedSignal(this.src);
  protected readonly preview = signal(false);
}
