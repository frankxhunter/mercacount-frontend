import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { isApiUrl, isAuthUrl } from '../config';
import { ApiError } from '../i18n/api-error';

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Añade Authorization a todo /api/** salvo /api/auth/**. Un 403 se considera token
 * caducado si el cuerpo viene vacío o si el `exp` del token que enviamos ya pasó
 * (no dependemos solo del cuerpo, que Spring puede rellenar con JSON). En ese caso se
 * renueva una sola vez (promesa compartida) y se repite la petición. Si el refresh o el
 * reintento vuelven a fallar por autenticación, se cierra la sesión y se va al login.
 * Un 403 con texto y token aún vigente es un permiso denegado real y sigue como error.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiUrl(req.url) || isAuthUrl(req.url)) return next(req);
  const auth = inject(AuthService);
  const tokenExpired = (e: unknown) => e instanceof ApiError && (e.kind === 'token-expired' || (e.status === 403 && auth.isAccessTokenExpired()));

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((err) => {
      if (!tokenExpired(err)) return throwError(() => err);

      return from(auth.refresh()).pipe(
        switchMap((t) => next(withToken(req, t))),
        catchError((retryErr) => {
          // Un 403 real (permiso denegado) con token aún vigente no debe cerrar la sesión.
          const stillExpired = retryErr instanceof ApiError && (retryErr.status === 401 || tokenExpired(retryErr));
          if (!stillExpired) return throwError(() => retryErr);
          return from(auth.expire()).pipe(switchMap(() => throwError(() => retryErr)));
        }),
      );
    }),
  );
};
