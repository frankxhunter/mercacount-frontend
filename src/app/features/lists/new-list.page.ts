import { stores, lidlNotice } from '../../core/models/stores';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { McTile, McSegment } from '../../shared/components';

@Component({
  selector: 'mc-new-list-page',
  imports: [IonContent, FormsModule, RouterLink, McTile, McSegment],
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
      <div class="mc-info-card">
        <div class="mc-row-title">{{ t.storeTitle }}</div>
        <mc-segment [options]="stores" [(value)]="store" ariaLabel="Tiendas de la lista" />
        @if (store() !== 'lidl') { <p class="mc-secondary">{{ t.storeText }}</p> }
        @if (store() !== 'mercadona') { <p class="mc-secondary">{{ lidlNotice }}</p> }
      </div>
      @if (error()) { <div class="mc-error-text" role="alert">{{ error() }}</div> }
      <div class="mc-spacer"></div>
      <button type="button" class="mc-btn-primary" [disabled]="!name().trim() || busy()" (click)="create()">{{ t.create }}</button>
    </div>
  </ion-content>`,
})
export class NewListPage {
  readonly stores = stores;
  readonly lidlNotice = lidlNotice;
  readonly store = signal('mercadona');
  protected readonly t = S.create;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly router = inject(Router);
  name = signal(''); busy = signal(false); error = signal('');

  async create() {
    const n = this.name().trim();
    if (!n || this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      const l = await this.api.create(n, this.store());
      await this.router.navigate(['/lists', l.id, 'invite'], { replaceUrl: true, state: { name: l.name } });
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
