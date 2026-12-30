import { Component, input } from '@angular/core';

@Component({
  selector: 'mc-card-row',
  template: `<ng-content select="[slot=start]" />
    <div class="text"><ng-content /></div>
    <ng-content select="[slot=end]" />`,
  styles: `:host{display:flex;align-items:center;gap:12px;padding:12px;background:var(--mc-surface);border-radius:var(--mc-radius-card);min-height:44px;text-align:left;color:var(--mc-text);width:100%;box-sizing:border-box}
    :host(.pressable){cursor:pointer}
    :host(.pressable:active){background:var(--mc-surface-2)}
    .text{overflow-wrap:anywhere;flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}`,
  host: { '(keydown.space)': 'onSpace($event)', '[class.pressable]': 'pressable()' },
})
export class McCardRow {
  pressable = input(false);
  onSpace(event: Event) {
    if (this.pressable() && event.target === event.currentTarget) {
      event.preventDefault();
      (event.currentTarget as HTMLElement).click();
    }
  }
}
