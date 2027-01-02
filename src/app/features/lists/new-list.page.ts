import { beginFirstSteps } from './first-steps';
import { Storage } from '../../core/storage/key-value-store';
import { ListZone, validZone } from './list-zone';
import { ShoppingZone } from '../../core/models';
import { MeService } from '../../core/services/me.service';
import { ListEmojiPicker } from './list-emoji-picker';
import { StoreSelector } from './store-selector';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { catchError, EMPTY, switchMap, timer } from 'rxjs';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { McTile } from '../../shared/components';

@Component({
  selector: 'mc-new-list-page',
  imports: [IonContent, FormsModule, RouterLink, McTile, StoreSelector, ListEmojiPicker, ListZone],
  styles: `
    /* Keep the scrollable form below the status bar when the keyboard opens. */
    ion-content::part(scroll) { top: env(safe-area-inset-top); }
    .mc-page { padding-top: 22px; }
    @media (max-height: 560px) {
      .mc-page { padding-block: 6px 12px; gap: 8px; }
    }
    .emoji-button { display: inline-flex; flex: none; padding: 0; background: transparent; border-radius: 12px; cursor: pointer; }
  `,
  template: `<ion-content>
    <div class="mc-page" style="max-width:480px">
      <div class="mc-topbar"><a class="mc-link" routerLink="/lists" style="min-height:44px;display:inline-flex;align-items:center">{{ common.cancel }}</a></div>
      <div class="mc-stack-12">
        <h1 class="mc-title">{{ t.title }}</h1>
        <p class="mc-muted" style="margin:0">{{ t.subtitle }}</p>
      </div>
      <div class="mc-row">
        <button type="button" class="emoji-button" [attr.aria-label]="iconText.change"
          aria-haspopup="dialog" [disabled]="busy()" (click)="emojiOpen.set(true)">
          <mc-tile [initial]="visibleEmoji() ?? (name().trim().charAt(0).toUpperCase() || '?')" aria-hidden="true" />
        </button>
        <input class="mc-input" style="border-color:var(--mc-accent)" [ngModel]="name()" (ngModelChange)="name.set($event)" name="name" maxlength="60" [placeholder]="t.placeholder" aria-label="Nombre de la lista" autofocus (keydown.enter)="create()" />
      </div>
      <mc-list-emoji-picker [(open)]="emojiOpen" [value]="visibleEmoji()"
        (confirmed)="chosenEmoji.set($event); emojiOpen.set(false)" />
      <mc-store-selector [(value)]="store" />
      <mc-list-zone [store]="store()" [(zone)]="zone" />
      @if (error()) { <div class="mc-error-text" role="alert">{{ error() }}</div> }
      <div class="mc-spacer"></div>
      <button type="button" class="mc-btn-primary" [disabled]="!name().trim() || !store() || !valid() || busy()" (click)="create()">{{ t.create }}</button>
    </div>
  </ion-content>`,
})
export class NewListPage {
  protected readonly iconText = S.listEmoji;
  protected readonly chosenEmoji = signal<string | undefined>(undefined);
  private readonly suggestedEmoji = signal<string | undefined>(undefined);
  protected readonly visibleEmoji = computed(() => this.chosenEmoji() ?? this.suggestedEmoji());
  protected readonly emojiOpen = signal(false);
  readonly zone = signal<ShoppingZone | null>(null);
  readonly valid = computed(() => validZone(this.zone()));
  readonly store = signal('both');
  protected readonly t = S.create;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly storage = inject(Storage);
  private firstList = false;
  private readonly router = inject(Router);
  name = signal(''); busy = signal(false); error = signal('');

  constructor() {
    // También se puede llegar directamente desde la portada, sin pasar por Mis listas.
    void this.api.list().then(lists => this.firstList = !lists.length).catch(() => {});
    void inject(MeService).load().then(me => {
      if (this.zone() || !me.postalCode) return;
      this.zone.set({ postalCode: me.postalCode });
    }).catch(() => this.error.set(S.common.generic));
    effect(onCleanup => {
      const name = this.name().trim();
      const chosenEmoji = this.chosenEmoji();
      this.suggestedEmoji.set(undefined);
      if (!name || chosenEmoji) return;

      const suggestion = timer(200).pipe(
        switchMap(() => this.api.suggestEmoji(name)),
        catchError(() => EMPTY),
      ).subscribe(({ emoji }) => this.suggestedEmoji.set(emoji ?? undefined));
      onCleanup(() => suggestion.unsubscribe());
    });
  }

  async create() {
    const n = this.name().trim();
    if (!n || !this.store() || !this.valid() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      const l = await this.api.create(n, this.store(), this.chosenEmoji(), this.zone());
      if (this.firstList) await beginFirstSteps(this.storage, l.createdBy, l.id);
      await this.router.navigate(['/lists', l.id, 'invite'], { replaceUrl: true, state: { name: l.name } });
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.busy.set(false); }
  }
}
