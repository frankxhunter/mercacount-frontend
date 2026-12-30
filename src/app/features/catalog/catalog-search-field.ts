import { Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { arrowUndoOutline } from 'ionicons/icons';
import { S } from '../../core/i18n/strings';
import { SearchResult } from '../../core/models';

@Component({
  selector: 'mc-catalog-search',
  imports: [IonIcon],
  template: `<div class="search-box">
          <div class="search">
            <ion-icon class="search-icon" name="search-outline" aria-hidden="true"></ion-icon>
            <input #searchInput class="mc-input" type="search" autocomplete="off" [value]="query()" (input)="typed.emit(searchInput.value)" (keyup.enter)="searchInput.blur()" name="q" [placeholder]="placeholder()" [attr.aria-label]="label()" [disabled]="disabled()" />
            @if (query()) {
              <button type="button" class="search-clear" aria-label="Limpiar búsqueda" (click)="clear(); searchInput.focus()">
                <ion-icon name="close-circle-outline" aria-hidden="true"></ion-icon>
              </button>
            }
          </div>
          @if (completion(); as suggestion) {
            <button type="button" class="completion" (click)="typed.emit(suggestion); searchInput.focus()">
              <ion-icon [icon]="completeIcon" aria-hidden="true"></ion-icon>
              <span>{{ t.completions }}</span>
              <strong>{{ suggestion }}</strong>
            </button>
          }
        </div>`,
  styles: `:host{display:block}
    @media (hover:hover){.completion:hover strong{color:var(--mc-accent)}}
    .search{position:relative;display:flex;align-items:center}
    .search-box{background:var(--mc-surface);border-radius:var(--mc-radius-card);box-shadow:inset 0 0 0 1.5px var(--mc-text-muted)}
    .search-box:focus-within{box-shadow:inset 0 0 0 2px var(--mc-focus)}
    .search .mc-input{padding-inline:44px;min-width:0;background:transparent;border:0;outline:none;font-size:16px}
    .search-box:focus-within .search-icon{color:var(--mc-accent)}
    .completion{display:flex;align-items:center;text-align:start;gap:8px;min-height:44px;
      width:calc(100% - 24px);margin-inline:12px;padding:8px 2px;border-top:1px solid var(--mc-divider);
      background:transparent;font:inherit;font-size:14px;color:var(--mc-text-muted);cursor:pointer}
    .completion ion-icon{flex:none;color:var(--mc-accent);font-size:18px}
    .completion strong{color:var(--mc-text);overflow-wrap:anywhere}
    .completion:focus-visible{outline-offset:-3px;border-radius:8px}
    .search .mc-input::-webkit-search-cancel-button{display:none}
    .search-icon{position:absolute;inset-inline-start:14px;color:var(--mc-text-muted);font-size:18px;pointer-events:none}
    .search-clear{position:absolute;inset-inline-end:0;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:12px;background:transparent;color:var(--mc-text-muted);font-size:20px;cursor:pointer}`,
})
export class CatalogSearchField {
  readonly t = S.add;
  readonly query = input.required<string>();
  readonly hits = input.required<SearchResult[]>();
  readonly placeholder = input<string>(S.add.search);
  readonly label = input('Buscar en el catálogo');
  readonly disabled = input(false);
  readonly typed = output<string>();
  private field = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  blur() { this.field().nativeElement.blur(); }
  clear() {
    this.field().nativeElement.value = '';
    this.typed.emit('');
  }
  protected readonly completeIcon = arrowUndoOutline;
  readonly completion = computed(() => {
    const query = this.query().trim();
    if (!/^[\p{L}]{2,}$/u.test(query)) return '';
    const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const prefix = fold(query);
    for (const product of this.hits()) {
      if (product.related) continue;
      const word = product.name.match(/^[\p{L}]+/u)?.[0];
      if (word && fold(word).startsWith(prefix)) return fold(word) === prefix ? '' : word;
    }
    return '';
  });
}
