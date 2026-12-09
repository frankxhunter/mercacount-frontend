import { Component, input } from '@angular/core';

/** Tarjeta surface, radio 14: [slot=start] (tile) · texto (título 15/700 + subtítulo 13 muted) · [slot=end] (importe o chevron). */
@Component({
  selector: 'mc-card-row',
  template: `<ng-content select="[slot=start]" />
    <div class="text"><ng-content /></div>
    <ng-content select="[slot=end]" />`,
  styles: `:host{display:flex;align-items:center;gap:12px;padding:12px;background:var(--mc-surface);border-radius:14px;min-height:44px;text-align:left;color:var(--mc-text);width:100%;box-sizing:border-box}
    :host(.pressable){cursor:pointer}
    :host(.pressable:active){background:var(--mc-surface-2)}
    .text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}`,
  host: { '[class.pressable]': 'pressable()' },
})
export class McCardRow { pressable = input(false); }
