import { storeLabel } from '../../core/models/stores';
import { Component, OnInit, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { ListsApi } from '../../core/api/lists.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { ShoppingList } from '../../core/models';
import { LayoutService } from '../../core/services/layout.service';
import { McCardRow, McFab, McLogo, McSheet, McSkeletons, McState, McTile } from '../../shared/components';

/** Contenido de «Mis listas»: se usa a pantalla completa en móvil y como panel izquierdo (380 px) en pantallas anchas. */
@Component({
  selector: 'mc-lists-panel',
  imports: [IonIcon, FormsModule, McCardRow, McTile, McLogo, McSkeletons, McState, McSheet, McFab],
  template: `<div class="wrap" [class.side]="inSidePanel()">
    <div class="mc-stack">
      <div><mc-logo variant="wordmark" [height]="34" /></div>
      <p class="mc-muted" style="margin:-6px 0 0">{{ t.tagline }}</p>

      @if (loading()) { <mc-skeletons [count]="3" /> }
      @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="load()" /> }
      @else if (lists().length === 0) { <mc-state icon="basket-outline" [message]="t.empty" /> }
      @else {
        <div class="mc-stack-12">
          @for (l of lists(); track l.id) {
            <mc-card-row [pressable]="true" role="button" tabindex="0" [class.active]="layout.activeListId() === l.id" (click)="open(l)" (keydown.enter)="open(l)">
              <mc-tile slot="start" [initial]="l.emoji ?? l.name.charAt(0).toUpperCase()" aria-hidden="true" />
              <span class="mc-row-title">{{ l.name }}</span>
              <span class="mc-secondary">{{ storeLabel(l.defaultStore) }} · {{ t.members(l.memberCount) }}</span>
              <ion-icon slot="end" name="chevron-forward" class="mc-muted" aria-hidden="true"></ion-icon>
            </mc-card-row>
          }
        </div>
      }
      <div class="mc-center"><button type="button" class="mc-link" style="min-height:44px" (click)="joinOpen.set(true)">{{ t.join }}</button></div>
    </div>
  </div>
  @if (inSidePanel()) { <mc-fab [label]="t.newList" (pressed)="create()" /> }

  <mc-sheet [open]="joinOpen()" [initial]="0.5" (closed)="joinOpen.set(false)">
    <h2 class="mc-sheet-title">{{ t.join }}</h2>
    <div class="mc-field">
      <label for="code">{{ t.codeLabel }}</label>
      <input id="code" class="mc-input" autocapitalize="characters" autocomplete="off" spellcheck="false" [ngModel]="code()" (ngModelChange)="code.set(clean($event))" name="code" style="text-transform:uppercase;letter-spacing:2px" (keydown.enter)="join()" />
    </div>
    @if (joinError()) { <div class="mc-error-text" role="alert">{{ joinError() }}</div> }
    <button type="button" class="mc-btn-primary" [disabled]="!code() || joining()" (click)="join()">{{ t.joinButton }}</button>
  </mc-sheet>`,
  styles: `.wrap{padding:calc(22px + env(safe-area-inset-top)) 16px 110px;max-width:640px;margin:0 auto}
    .wrap.side{padding-top:22px}
    mc-card-row.active{background:var(--mc-surface-2)}`,
})
export class ListsPanel implements OnInit {
  readonly storeLabel = storeLabel;
  protected readonly t = S.lists;
  protected readonly common = S.common;
  private readonly api = inject(ListsApi);
  private readonly router = inject(Router);
  protected readonly layout = inject(LayoutService);

  inSidePanel = input(false);
  lists = signal<ShoppingList[]>([]);
  loading = signal(true); error = signal('');
  joinOpen = signal(false); code = signal(''); joinError = signal(''); joining = signal(false);

  constructor() {
    this.api.appearanceChanged.pipe(takeUntilDestroyed()).subscribe(updated => {
      this.lists.update(lists => lists.map(list => list.id === updated.id ? { ...list, emoji: updated.emoji, defaultStore: updated.defaultStore } : list));
    });
    // En el panel lateral se recarga en silencio al cambiar de ruta (lista creada, borrada, renombrada…).
    effect(() => { this.layout.url(); if (this.inSidePanel() && !this.loading()) this.load(true); });
  }

  ngOnInit() { this.load(); }

  async load(silent = false) {
    if (!silent) { this.loading.set(true); this.error.set(''); }
    try { this.lists.set(await this.api.list()); this.error.set(''); }
    catch (e) { if (!silent) this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  open(l: ShoppingList) { this.router.navigate(['/lists', l.id]); }
  create() { this.router.navigate(['/lists/new']); }
  clean(v: string) { return (v ?? '').replace(/\s+/g, '').toUpperCase(); }

  async join() {
    if (!this.code() || this.joining()) return;
    this.joining.set(true); this.joinError.set('');
    try {
      const l = await this.api.accept(this.code());
      this.joinOpen.set(false); this.code.set('');
      await this.router.navigate(['/lists', l.id]);
    } catch (e) {
      this.joinError.set(e instanceof ApiError && e.status === 404 ? S.errors.notFoundCode : e instanceof ApiError && e.status === 400 ? S.errors.inviteInvalid : e instanceof ApiError ? e.userMessage : S.common.generic);
    } finally { this.joining.set(false); }
  }
}
