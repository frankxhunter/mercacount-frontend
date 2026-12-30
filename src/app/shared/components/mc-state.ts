import { Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';

/** Estado vacío, de error o de espera: icono opcional, texto cercano y acción opcional. */
@Component({
  selector: 'mc-state',
  imports: [IonIcon],
  template: `<div class="mc-state" role="status">
    @if (icon()) { <ion-icon [name]="icon()" aria-hidden="true"></ion-icon> }
    <p>{{ message() }}</p>
    @if (hint()) { <p class="mc-secondary">{{ hint() }}</p> }
    @if (actionLabel()) { <button type="button" class="mc-pill-button" (click)="action.emit()">{{ actionLabel() }}</button> }
  </div>`,
  styles: `ion-icon{font-size:32px;color:var(--mc-accent);padding:14px;background:var(--mc-surface-2);border-radius:50%}`,
})
export class McState {
  icon = input('');
  message = input.required<string>();
  hint = input('');
  actionLabel = input('');
  action = output<void>();
}
