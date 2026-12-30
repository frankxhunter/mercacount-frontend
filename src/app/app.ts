import { PwaUpdateService } from './core/services/pwa-update.service';
import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline, alertCircleOutline, basketOutline, calendarOutline, cashOutline, checkmark, checkmarkCircleOutline, chevronBack, chevronDown, chevronForward,
  closeCircleOutline, cloudOfflineOutline, copyOutline, createOutline, ellipsisHorizontal, listOutline, mailOutline, peopleOutline,
  personOutline, refreshOutline, removeOutline, searchOutline, shareOutline, trashOutline, repeatOutline,
} from 'ionicons/icons';
import { LayoutService, PANEL_WIDTH } from './core/services/layout.service';
import { ListsPanel } from './features/lists/lists-panel';
import { McOfflineBanner } from './shared/components';

addIcons({
  addOutline, alertCircleOutline, basketOutline, calendarOutline, cashOutline, checkmark, checkmarkCircleOutline, chevronBack, chevronDown, chevronForward,
  closeCircleOutline, cloudOfflineOutline, copyOutline, createOutline, ellipsisHorizontal, listOutline, mailOutline, peopleOutline,
  personOutline, refreshOutline, removeOutline, searchOutline, shareOutline, trashOutline, repeatOutline,
  'add-outline': addOutline, 'remove-outline': removeOutline, 'search-outline': searchOutline, 'chevron-forward': chevronForward,
});

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet, McOfflineBanner, ListsPanel],
  template: `<ion-app>
    <mc-offline-banner />
    <div class="layout">
      @if (layout.panelVisible()) {
        <aside class="panel" [style.width.px]="panelWidth"><mc-lists-panel [inSidePanel]="true" /></aside>
      }
      <main class="main"><ion-router-outlet /></main>
    </div>
  </ion-app>`,
  styles: `.layout{display:flex;width:100%;flex:1;min-height:0}
    .panel{position:relative;flex:none;height:100%;overflow-y:auto;border-right:1px solid var(--mc-divider);background:var(--mc-bg);padding-top:env(safe-area-inset-top)}
    .main{position:relative;flex:1;min-width:0;height:100%}`,
})
export class App {
  constructor() { inject(PwaUpdateService); }

  protected readonly layout = inject(LayoutService);
  protected readonly panelWidth = PANEL_WIDTH;
}
