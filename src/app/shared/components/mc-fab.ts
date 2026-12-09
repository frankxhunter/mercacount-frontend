import { Component, input, output } from '@angular/core';

/**
 * Botón «+» circular de 56 px con etiqueta debajo, centrado. En páginas con barra de pestañas queda 16 px sobre la barra
 * (80 px del borde de pantalla); sin ella, a 20 px. `reserveRight` deja sitio a otro control (p. ej. «Cerrar compra»).
 */
@Component({
  selector: 'mc-fab',
  template: `<button type="button" class="fab" (click)="pressed.emit()" [attr.aria-label]="label()"><span aria-hidden="true">+</span></button>
    <span class="lbl" aria-hidden="true">{{ label() }}</span>`,
  styles: `:host{position:absolute;left:0;display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;z-index:5}
    .fab{pointer-events:auto;width:56px;height:56px;border-radius:50%;border:0;background:var(--mc-accent);color:var(--mc-on-accent);font:800 32px/1 var(--mc-font);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0 0 3px}
    .lbl{font:700 12px var(--mc-font);color:var(--mc-accent);white-space:nowrap}`,
  host: {
    '[style.right.px]': 'reserveRight()',
    '[style.bottom]': "withTabs() ? '16px' : 'calc(20px + env(safe-area-inset-bottom))'",
  },
})
export class McFab {
  label = input.required<string>();
  withTabs = input(false);
  reserveRight = input(0);
  pressed = output<void>();
}
