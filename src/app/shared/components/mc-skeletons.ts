import { Component, input } from '@angular/core';

@Component({
  selector: 'mc-skeletons',
  template: `@for (n of rows(); track n) { <div class="mc-skeleton" aria-hidden="true"></div> }`,
  styles: `:host{display:flex;flex-direction:column;gap:12px}`,
})
export class McSkeletons {
  count = input(3);
  rows() { return Array.from({ length: this.count() }, (_, i) => i); }
}
