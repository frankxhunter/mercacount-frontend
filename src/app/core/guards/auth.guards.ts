import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { rememberMcpRoute } from '../auth/mcp-return';

export const authGuard: CanActivateFn = (_, state) => {
  if (inject(AuthService).loggedIn()) return true;
  rememberMcpRoute(state.url);
  return inject(Router).parseUrl('/login');
};
export const publicOnlyGuard: CanActivateFn = () => (inject(AuthService).loggedIn() ? inject(Router).parseUrl('/lists') : true);
