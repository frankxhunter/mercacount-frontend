import { Component, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, ViewWillEnter } from '@ionic/angular';
import { S } from '../../core/i18n/strings';
import { LayoutService } from '../../core/services/layout.service';
import { McFab, McState } from '../../shared/components';
import { ListsPanel } from './lists-panel';

/** Mis listas (artboard Main), ruta /lists. En pantallas anchas el panel de listas ya está a la izquierda. */
@Component({
  selector: 'mc-lists-page',
  imports: [IonContent, ListsPanel, McFab, McState],
  template: `<ion-content>
      @if (layout.wide()) { <div class="mc-page" style="justify-content:center"><mc-state icon="basket-outline" [message]="t.pickOne" /></div> }
      @else { <mc-lists-panel /> }
    </ion-content>
    @if (!layout.wide()) { <mc-fab [label]="t.newList" [withTabs]="true" (pressed)="router.navigate(['/lists/new'])" /> }`,
})
export class ListsPage implements ViewWillEnter {
  protected readonly t = S.lists;
  protected readonly layout = inject(LayoutService);
  protected readonly router = inject(Router);
  @ViewChild(ListsPanel) panel?: ListsPanel;
  ionViewWillEnter() { this.panel?.load(true); }
}
