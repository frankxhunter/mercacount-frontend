import { individualStores, lidlNotice } from '../../core/models/stores';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { McTile } from '../../shared/components';

@Component({
  selector: 'mc-new-list-page',
  imports: [IonContent, FormsModule, RouterLink, McTile],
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
  template: `<ion-content>
    <div class="mc-page" style="max-width:480px">
      <div class="mc-topbar"><a class="mc-link" routerLink="/lists" style="min-height:44px;display:inline-flex;align-items:center">{{ common.cancel }}</a></div>
      <div class="mc-stack-12">
        <h1 class="mc-title">{{ t.title }}</h1>
        <p class="mc-muted" style="margin:0">{{ t.subtitle }}</p>
      </div>
      <div class="mc-row">
        <mc-tile [initial]="name().trim().charAt(0).toUpperCase() || '?'" />
        <input class="mc-input" style="border-color:var(--mc-accent)" [ngModel]="name()" (ngModelChange)="name.set($event)" name="name" maxlength="60" [placeholder]="t.placeholder" aria-label="Nombre de la lista" autofocus (keydown.enter)="create()" />
      </div>
      <div class="mc-info-card" role="group" aria-labelledby="store-title">
        <div class="store-header">
          <div class="mc-row-title" id="store-title">{{ t.storeTitle }}</div>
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
      @if (error()) { <div class="mc-error-text" role="alert">{{ error() }}</div> }
      <div class="mc-spacer"></div>
      <button type="button" class="mc-btn-primary" [disabled]="!name().trim() || !selected().length || busy()" (click)="create()">{{ t.create }}</button>
    </div>
  </ion-content>`,
})
export class NewListPage {
  readonly stores = individualStores;
  readonly lidlNotice = lidlNotice;
  readonly selected = signal<string[]>(['mercadona']);
  readonly allSelected = computed(() => this.selected().length === this.stores.length);
  protected readonly t = S.create;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly router = inject(Router);
  name = signal(''); busy = signal(false); error = signal('');

  toggleStore(value: string) {
    this.selected.update(values => values.includes(value)
      ? values.filter(v => v !== value)
      : [...values, value]);
  }

  toggleAll() {
    this.selected.set(this.allSelected() ? [] : this.stores.map(store => store.value));
  }

  async create() {
    const n = this.name().trim();
    const selected = this.selected();
    if (!n || !selected.length || this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      const l = await this.api.create(n, selected.length === 2 ? 'both' : selected[0]);
      await this.router.navigate(['/lists', l.id, 'invite'], { replaceUrl: true, state: { name: l.name } });
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
