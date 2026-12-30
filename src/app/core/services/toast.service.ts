import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { S } from '../i18n/strings';

@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly ctrl = inject(ToastController);
  private current?: HTMLIonToastElement;

  async show(message: string, opts: { undo?: () => void; duration?: number; purchase?: boolean } = {}) {
    await this.current?.dismiss();
    const buttons = opts.undo
      ? [{ text: S.common.undo, role: 'cancel', handler: () => opts.undo!() }]
      : [];
    this.current = await this.ctrl.create({ message, duration: opts.duration ?? (opts.undo ? 5000 : 2500), position: 'bottom', buttons, cssClass: opts.purchase ? 'mc-purchase' : 'mc-toast' });
    await this.current.present();
  }
}
