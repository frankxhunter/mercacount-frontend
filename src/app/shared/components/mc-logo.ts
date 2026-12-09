import { Component, inject, input } from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';

/** Logo: símbolo suelto o wordmark, con la variante que toca según el tema activo. */
@Component({
  selector: 'mc-logo',
  template: `<img [src]="src()" alt="MercaCount" [style.height.px]="height()" [style.width.px]="width()" />`,
  styles: `:host{display:inline-flex}img{display:block;max-width:100%}`,
})
export class McLogo {
  private readonly theme = inject(ThemeService);
  variant = input<'symbol' | 'wordmark'>('wordmark');
  height = input<number | null>(null);
  width = input<number | null>(null);
  src() {
    const d = this.theme.dark();
    return this.variant() === 'symbol'
      ? `assets/brand/mercacount-simbolo${d ? '-oscuro' : ''}.svg`
      : `assets/brand/mercacount-logo-${d ? 'oscuro' : 'claro'}.svg`;
  }
}
