import { individualStores } from '../../core/models/stores';
import { Component, computed, model } from '@angular/core';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-store-selector',
  template: `
    <div role="group" [attr.aria-label]="t.storeTitle">
      @for (store of stores; track store.value) {
        <button type="button" [attr.aria-pressed]="selected().includes(store.value)" (click)="toggleStore(store.value)">
          <img [src]="store.logo" width="23" height="23" alt="" />
          {{ store.label }}
          <span aria-hidden="true"></span>
        </button>
      }
    </div>
    @if (!selected().length) { <small class="mc-error-text" role="alert">{{ t.storeRequired }}</small> }
  `,
  styles: `
    div { display:grid; grid-template-columns:1fr 1fr; gap:8px }
    button { display:flex; align-items:center; gap:7px; padding:0 12px; height:50px; border-radius:14px;
      background:var(--mc-surface); border:1px solid var(--mc-divider); color:var(--mc-text); font:600 14px var(--mc-font) }
    [aria-pressed=true] { border-color:var(--mc-accent); background:color-mix(in srgb,var(--mc-accent) 9%,var(--mc-surface)) }
    span { margin-left:auto; width:17px; height:17px; border:1px solid var(--mc-text-muted); border-radius:50%; display:grid; place-items:center }
    [aria-pressed=true] span { background:var(--mc-accent); border-color:var(--mc-accent) }
    [aria-pressed=true] span::after { content:''; width:5px; height:9px; transform:translateY(-1px) rotate(45deg); border:solid var(--mc-on-accent); border-width:0 2px 2px 0 }
    @media(max-width:380px) { button {padding:0 7px; gap:4px; font-size:13px} img {width:19px;height:19px} }
  `,
})
export class StoreSelector {
  readonly value = model.required<string>();
  readonly stores = individualStores;
  readonly t = S.create;
  readonly allSelected = computed(() => this.value() === 'both');
  readonly selected = computed(() => this.allSelected()
    ? this.stores.map(store => store.value)
    : this.value() ? [this.value()] : []);

  toggleStore(value: string) {
    const current = this.selected();
    const next = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    this.value.set(next.length === this.stores.length ? 'both' : next[0] ?? '');
  }
}
