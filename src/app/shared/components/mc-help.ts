import { Component, computed, input, output } from '@angular/core';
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
          @for (example of examples(); track example.query) {
            <button type="button" class="example" (click)="popover.dismiss(); tryExample.emit(example.query)">
              <span>{{ example.label }}</span>
              <strong>{{ example.query }}</strong>
              <span class="arrow" aria-hidden="true">↗</span>
            </button>
          }
        </div>
      </ng-template>
    </ion-popover>`,
  styles: `
    :host { display:inline-flex; vertical-align:middle; flex:none; }
    button[aria-haspopup] { display:grid; place-items:center; width:44px; height:44px; margin-block:-4px; padding:0; border:0;
      border-radius:50%; background:transparent; color:var(--mc-accent); cursor:pointer; }
    button:active, button:focus-visible { background:var(--mc-surface-2); }
    button svg { pointer-events:none; }
    ion-popover { --width:min(280px, 85vw); --background:var(--mc-surface); --backdrop-opacity:.15; }
    ion-popover::part(content) { border-radius:14px; }
    .explanation { padding:16px; font:400 14px/1.45 var(--mc-font); color:var(--mc-text); }
    p { margin:5px 0 0; }
    .example { display:grid; grid-template-columns:1fr auto; width:100%; text-align:start;
      background:transparent; color:inherit; font:inherit; padding:9px 0; border-top:1px solid var(--mc-divider); cursor:pointer; }
    .example:first-of-type { margin-top:12px; }
    .example:last-of-type { padding-bottom:0; }
    .example span:first-child { font-size:12px; color:var(--mc-text-muted); }
    .example strong { grid-column:1; }
    .arrow { grid-column:2; grid-row:1 / 3; align-self:center; color:var(--mc-accent); font-size:18px; }
    @media (hover:hover) { .example:hover strong { color:var(--mc-accent); } }
  `,
})
export class McHelp {
  protected readonly help = S.help;
  topic = input.required<keyof typeof S.help>();
  tryExample = output<string>();
  protected readonly examples = computed(() => {
    const entry = this.help[this.topic()];
    return 'examples' in entry ? entry.examples : [];
  });
}
