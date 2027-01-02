import { ProfilePreferences } from './profile-preferences.service';
import { takeMcpRoute } from '../auth/mcp-return';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ListsApi } from '../api/lists.api';
import { ApiError } from '../i18n/api-error';
import { S } from '../i18n/strings';
import { Storage } from '../storage/key-value-store';
import { Toast } from './toast.service';

/** Guarda el código de /join/:code y lo acepta tras iniciar sesión. */
@Injectable({ providedIn: 'root' })
export class SessionFlow {
  private readonly preferences = inject(ProfilePreferences);
  private readonly store = inject(Storage);
  private readonly lists = inject(ListsApi);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);

  setPending(code: string) { return this.store.set('pendingInvite', code); }
  getPending() { return this.store.get('pendingInvite'); }

  /** Acepta una invitación y navega a la lista. Devuelve true si se unió. */
  async accept(code: string): Promise<boolean> {
    try {
      const list = await this.lists.accept(code);
      await this.store.remove('pendingInvite');
      await this.router.navigate(['/lists', list.id], { replaceUrl: true });
      return true;
    } catch (e) {
      await this.store.remove('pendingInvite');
      const msg = e instanceof ApiError && e.status === 404 ? S.errors.notFoundCode
        : e instanceof ApiError && e.status === 400 ? S.errors.inviteInvalid
        : e instanceof ApiError ? e.userMessage : S.common.generic;
      this.toast.show(msg);
      await this.router.navigateByUrl('/lists', { replaceUrl: true });
      return false;
    }
  }

  /** Tras login correcto: volver a la revisión MCP, la invitación, la creación o las listas. */
  async afterLogin() {
    const review = takeMcpRoute();
    if (review && review !== '/lists/new') {
      await this.router.navigateByUrl(review, { replaceUrl: true });
      return;
    }
    const code = await this.getPending();
    if (code) { await this.accept(code); return; }
    await this.router.navigateByUrl(review ?? await this.preferences.startUrl(), { replaceUrl: true });
  }
}
