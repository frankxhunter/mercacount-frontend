import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const WIDE_MIN = 1024;
export const PANEL_WIDTH = 380;

/** A partir de 1024 px, lista y detalle se muestran en dos paneles (lista a la izquierda, 380 px). */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly wide = signal(innerWidth >= WIDE_MIN);
  readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });
  readonly emptyPanel = signal(false);
  readonly panelVisible = computed(() => this.wide() && this.auth.loggedIn() && /^\/lists(\/|\?|$)/.test(this.url()));
  /** id de la lista abierta, para resaltarla en el panel. */
  readonly activeListId = computed(() => { const m = /^\/lists\/(\d+)/.exec(this.url()); return m ? Number(m[1]) : null; });

  constructor() { addEventListener('resize', () => this.wide.set(innerWidth >= WIDE_MIN)); }
}
