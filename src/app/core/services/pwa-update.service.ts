import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { ToastController } from '@ionic/angular';
import { exhaustMap, filter, firstValueFrom, from, fromEvent, merge, timeout, timer } from 'rxjs';
import { S } from '../i18n/strings';

@Injectable({ providedIn: 'root' })
export class PwaUpdateService {
  private readonly toast = inject(ToastController);

  private readonly updates = inject(SwUpdate);
  private ready = false;
  private showing = false;
  readonly enabled = this.updates.isEnabled;

  async check() {
    if (!this.enabled || !navigator.onLine) throw new Error('Update unavailable');
    if (!this.ready) {
      const found = await firstValueFrom(from(this.updates.checkForUpdate()).pipe(timeout(15000)));
      if (found) this.ready = true;
    }
    if (this.ready) void this.offerReload();
    return this.ready;
  }

  constructor() {
    const updates = this.updates;
    if (!updates.isEnabled) return;

    updates.versionUpdates.pipe(
      filter(event => event.type === 'VERSION_READY'),
      exhaustMap(() => this.offerReload()),
      takeUntilDestroyed(),
    ).subscribe();

    merge(
      timer(0, 30 * 60_000),
      fromEvent(document, 'visibilitychange'),
      fromEvent(window, 'online'),
    ).pipe(
      filter(() => !document.hidden && navigator.onLine),
      // Si falla la red, conservar la versión actual y reintentar en la siguiente ocasión.
      exhaustMap(() => updates.checkForUpdate().catch(() => false)),
      takeUntilDestroyed(),
    ).subscribe();
  }

  private async offerReload() {
    this.ready = true;
    if (this.showing) return;
    this.showing = true;
    const toast = await this.toast.create({
      message: S.update.ready,
      cssClass: 'mc-update',
      layout: 'stacked',
      icon: 'refresh-outline',
      position: 'top',
      buttons: [
        { text: S.update.later, role: 'cancel' },
        { text: S.update.reload, handler: () => window.location.reload() },
      ],
    });
    await toast.present();
    await toast.onDidDismiss();
    this.showing = false;
  }
}
