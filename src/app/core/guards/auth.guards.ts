import { ProfilePreferences } from '../services/profile-preferences.service';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { rememberMcpRoute } from '../auth/mcp-return';

export const authGuard: CanActivateFn = (_, state) => {
  const auth = inject(AuthService);
  if (auth.loggedIn()) return true;
  const router = inject(Router);
  if (auth.firstLaunch && !router.navigated && state.url.split(/[?#]/)[0] === '/lists') {
    return router.parseUrl('/register');
  }
  rememberMcpRoute(state.url);
  return router.parseUrl('/login');
};
export const publicOnlyGuard: CanActivateFn = () => (inject(AuthService).loggedIn() ? inject(Router).parseUrl('/lists') : true);

// Al volver desde el detalle o pulsar la pestaña se muestran siempre todas las listas.
export const startListGuard: CanActivateFn = async () => {
  const router = inject(Router);
  if (router.navigated) return true;
  const url = await inject(ProfilePreferences).startUrl();
  return url === '/lists' ? true : router.parseUrl(url);
};
