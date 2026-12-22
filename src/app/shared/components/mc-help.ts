import { Component, input } from '@angular/core';
import { IonPopover } from '@ionic/angular';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-help',
  imports: [IonPopover],
  template: `
    <button type="button" aria-haspopup="dialog" [attr.aria-label]="'Ayuda sobre ' + help[topic()].title"
      (click)="$event.stopPropagation(); popover.present($event)" (keydown.enter)="$event.stopPropagation()">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
        stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
        <circle cx="10" cy="10" r="8.3" />
        <path d="M10 9.4v4.4M10 6.2v.2" />
      </svg>
    </button>
    <ion-popover #popover alignment="center" [attr.aria-label]="help[topic()].title">
      <ng-template>
        <div class="explanation">
          <strong>{{ help[topic()].title }}</strong>
          <p>{{ help[topic()].text }}</p>
        </div>
      </ng-template>
    </ion-popover>`,
  styles: `
    :host { display:inline-flex; vertical-align:middle; flex:none; }
    button { display:grid; place-items:center; width:36px; height:36px; padding:0; border:0;
      border-radius:50%; background:transparent; color:var(--mc-accent); cursor:pointer; }
    button:active, button:focus-visible { background:var(--mc-surface-2); }
    button svg { pointer-events:none; }
    ion-popover { --width:min(280px, 85vw); --background:var(--mc-surface); --backdrop-opacity:.15; }
    ion-popover::part(content) { border-radius:14px; }
    .explanation { padding:16px; font:400 14px/1.45 var(--mc-font); color:var(--mc-text); }
    p { margin:5px 0 0; }
  `,
})
export class McHelp {
  protected readonly help = S.help;
  topic = input.required<keyof typeof S.help>();
}
