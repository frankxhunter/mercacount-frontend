import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { S } from '../../core/i18n/strings';

/** Tabs inferiores en móvil: Listas y Perfil (alto 64, icono de Ionicons y etiqueta). */
@Component({
  selector: 'mc-tabs-page',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `<ion-tabs>
    <ion-tab-bar slot="bottom">
      <ion-tab-button tab="lists" href="/lists"><ion-icon name="list-outline" aria-hidden="true"></ion-icon><ion-label>{{ t.lists }}</ion-label></ion-tab-button>
      <ion-tab-button tab="profile" href="/profile"><ion-icon name="person-outline" aria-hidden="true"></ion-icon><ion-label>{{ t.profile }}</ion-label></ion-tab-button>
    </ion-tab-bar>
  </ion-tabs>`,
})
export class TabsPage { protected readonly t = S.tabs; }
