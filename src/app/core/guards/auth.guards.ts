import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

export const authGuard: CanActivateFn = () => (inject(AuthService).loggedIn() ? true : inject(Router).parseUrl('/login'));
export const publicOnlyGuard: CanActivateFn = () => (inject(AuthService).loggedIn() ? inject(Router).parseUrl('/lists') : true);
