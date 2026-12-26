import { Component, input, model, output, signal } from '@angular/core';
import { IonModal } from '@ionic/angular';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-list-emoji-picker',
  imports: [IonModal],
  template: `
    <ion-modal [isOpen]="open()" [canDismiss]="!saving()" [attr.aria-label]="t.title"
      (willPresent)="draft.set(value())" (didDismiss)="open.set(false)">
      <ng-template>
        <div class="picker">
          <h2 class="mc-title-26">{{ t.title }}</h2>
          <div class="choices" role="group" [attr.aria-label]="t.options">
            @for (choice of t.choices; track choice.emoji) {
              <button type="button" class="choice" [attr.aria-label]="choice.label"
                [attr.aria-pressed]="draft() === choice.emoji" [disabled]="saving()" (click)="draft.set(choice.emoji)">
                <span aria-hidden="true">{{ choice.emoji }}</span>
              </button>
            }
          </div>
          @if (error()) { <div class="mc-error-text" role="alert">{{ error() }}</div> }
          <div class="actions">
            <button type="button" class="mc-link" [disabled]="saving()" (click)="open.set(false)">{{ common.cancel }}</button>
            <button type="button" class="mc-btn-primary" [disabled]="saving() || !draft()"
              (click)="confirmed.emit(draft())">{{ common.save }}</button>
          </div>
        </div>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    ion-modal {
      --width: min(calc(100% - 24px), 370px);
      --height: fit-content;
      --max-height: calc(100dvh - 24px);
      --background: var(--mc-surface);
      --border-radius: 20px;
    }
    .picker { display: grid; gap: 12px; padding: 16px; max-height: calc(100dvh - 24px); overflow: auto; }
    h2 { margin: 0; }
    .choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(44px, 1fr)); gap: 6px; }
    .choice {
      min-height: 44px;
      border: 2px solid transparent;
      border-radius: 10px;
      background: var(--mc-surface-2);
      color: var(--mc-text);
      font-size: 24px;
      cursor: pointer;
    }
    .choice[aria-pressed="true"] { border-color: var(--mc-accent); }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  `,
})
export class ListEmojiPicker {
  readonly open = model(false);
  readonly value = input<string>();
  readonly saving = input(false);
  readonly error = input('');
  readonly confirmed = output<string | undefined>();
  protected readonly draft = signal<string | undefined>(undefined);
  protected readonly t = S.listEmoji;
  protected readonly common = S.common;
}
