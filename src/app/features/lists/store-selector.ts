import { individualStores, lidlNotice } from '../../core/models/stores';
import { Component, computed, model } from '@angular/core';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-store-selector',
  styles: `
    .store-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      column-gap: 8px;
    }
    .store-header button { min-height: 44px; font-size: 14px; }
    .store-option { min-height: 48px; cursor: pointer; }
    .store-option input { width: 20px; height: 20px; margin: 0; accent-color: var(--mc-accent); }
  `,
  template: `
    <div class="mc-info-card" role="group" [attr.aria-label]="t.storeTitle">
      <div class="store-header">
        <div class="mc-row-title">{{ t.storeTitle }}</div>
        <button type="button" class="mc-link" (click)="toggleAll()">
          {{ allSelected() ? t.deselectAll : t.selectAll }}
        </button>
      </div>
      @for (store of stores; track store.value) {
        <label class="mc-row store-option">
          <input type="checkbox" [checked]="selected().includes(store.value)" (change)="toggleStore(store.value)" />
          <img [src]="store.logo" width="28" height="28" alt="" />
          {{ store.label }}
        </label>
      }
      @if (!selected().length) { <p class="mc-secondary" role="status">{{ t.storeRequired }}</p> }
      @if (selected().includes('mercadona')) { <p class="mc-secondary">{{ t.storeText }}</p> }
      @if (selected().includes('lidl')) { <p class="mc-secondary">{{ lidlNotice }}</p> }
    </div>
  `,
})
export class StoreSelector {
  readonly value = model.required<string>();
  readonly stores = individualStores;
  readonly lidlNotice = lidlNotice;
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

  toggleAll() {
    this.value.set(this.allSelected() ? '' : 'both');
  }
}
