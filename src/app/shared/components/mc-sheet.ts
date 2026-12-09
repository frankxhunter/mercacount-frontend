import { Component, input, output } from '@angular/core';
import { IonModal } from '@ionic/angular';

/** Hoja inferior sobre ion-modal con breakpoints. Fondo surface, radio superior 22, padding 20 16, separación 12. */
@Component({
  selector: 'mc-sheet',
  imports: [IonModal],
  template: `<ion-modal class="mc-sheet-modal" [isOpen]="open()" [breakpoints]="[0, 0.6, 1]" [initialBreakpoint]="initial()" (didDismiss)="closed.emit()" [handle]="true" [keepContentsMounted]="false">
    <ng-template><div class="mc-sheet"><ng-content /></div></ng-template>
  </ion-modal>`,
})
export class McSheet {
  open = input(false);
  initial = input(0.6);
  closed = output<void>();
}
