import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { classify } from '../i18n/api-error';

/** El backend devuelve texto plano (salvo el 429, que es JSON { error }). Aquí se lee y se traduce en un solo sitio. */
function bodyText(e: HttpErrorResponse): string {
  const b: unknown = e.error;
  if (b == null || b instanceof ProgressEvent) return '';
  if (typeof b === 'string') return b;
  if (typeof b === 'object' && 'error' in (b as object)) return String((b as { error: unknown }).error ?? '');
  return '';
}

export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError((e) => (e instanceof HttpErrorResponse ? throwError(() => classify(e.status, bodyText(e))) : throwError(() => e))));
