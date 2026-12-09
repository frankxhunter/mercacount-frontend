import { Component, input } from '@angular/core';

/** Cuadrado de 48 px, radio 12, fondo surface-2: imagen del producto o inicial de la lista. */
@Component({
  selector: 'mc-tile',
  template: `@if (src()) { <img [src]="src()" alt="" loading="lazy" (error)="broken = true" [hidden]="broken" /> }
    @if (!src() || broken) { <span>{{ initial() }}</span> }`,
  styles: `:host{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--s,48px);height:var(--s,48px);border-radius:12px;background:var(--mc-surface-2);overflow:hidden}
    img{width:100%;height:100%;object-fit:cover}
    span{font-size:20px;font-weight:800;color:var(--mc-accent)}`,
  host: { '[style.--s.px]': 'size()' },
})
export class McTile {
  src = input<string | null>(null);
  initial = input('');
  size = input(48);
  broken = false;
}
