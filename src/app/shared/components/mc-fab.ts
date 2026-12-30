import { Component, input, output } from '@angular/core';

@Component({
  selector: 'mc-fab',
  template: `<button type="button" class="mc-fab-action" (click)="pressed.emit()">
    <span aria-hidden="true">+</span>{{ label() }}
  </button>`,
  styles: `:host{position:absolute;inset-inline:16px;display:flex;justify-content:center;pointer-events:none;z-index:5}
    button{pointer-events:auto;width:auto;padding-inline:clamp(10px,4vw,20px)}
    span{font-size:22px;line-height:1}`,
  host: {
    '[style.bottom]': "withTabs() ? '16px' : 'calc(20px + env(safe-area-inset-bottom))'",
  },
})
export class McFab {
  label = input.required<string>();
  withTabs = input(false);
  pressed = output<void>();
}
