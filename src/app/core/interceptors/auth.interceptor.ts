import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { isApiUrl, isAuthUrl } from '../config';
import { ApiError } from '../i18n/api-error';

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Añade Authorization a todo /api/** salvo /api/auth/**. Un 403 con cuerpo vacío es
 * un token caducado: se renueva una sola vez (promesa compartida) y se repite la petición.
 * Un 403 con texto es un permiso denegado real y sigue su camino como error.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url) || isAuthUrl(req.url)) return next(req);
  const auth = inject(AuthService);
  return next(withToken(req, auth.accessToken)).pipe(
    catchError((err) => {
      if (err instanceof ApiError && err.kind === 'token-expired') {
        return from(auth.refresh()).pipe(switchMap((t) => next(withToken(req, t))));
      }
      return throwError(() => err);
    }),
  );
};
