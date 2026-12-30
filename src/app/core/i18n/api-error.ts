import { S } from './strings';

export type ApiErrorKind =
  | 'network' | 'token-expired' | 'forbidden' | 'unauthorized' | 'not-found' | 'conflict' | 'validation'
  | 'rate-limit' | 'user-disabled' | 'postal-required' | 'catalog-loading' | 'server' | 'unknown';

/** Error ya clasificado y traducido; el backend devuelve texto plano, no JSON. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly raw: string,
    public readonly kind: ApiErrorKind,
    /** Mensaje en español listo para mostrar. */
    public readonly userMessage: string,
  ) {
    super(raw || `HTTP ${status}`);
  }
}

// Mensajes de API.md (texto plano en inglés) → español. Los nombres exactos pueden variar un poco: se compara por fragmento.
const KNOWN: { match: RegExp; kind: ApiErrorKind; message: string }[] = [
  { match: /Carrefour catalog temporarily unavailable/i, kind: 'server', message: 'No se pudo cargar el catálogo de Carrefour. Vuelve a intentarlo en unos minutos o filtra por otra tienda.' },
  { match: /Dia does not deliver/i, kind: 'validation', message: 'Dia no ofrece reparto en este código postal. Elige otra zona en las tiendas de la lista.' },
  { match: /Missing original store|Invalid comparison stores/i, kind: 'validation', message: 'Elige al menos dos supermercados e incluye los de los productos de la lista.' },
  { match: /Invalid order shares/i, kind: 'validation', message: 'El reparto ya no coincide con los precios o los miembros. Vuelve a abrir la compra para actualizarla.' },
  { match: /Comparison changed/i, kind: 'conflict', message: S.comparison.changed },
  { match: /Incompatible alternative/i, kind: 'validation', message: S.comparison.incompatible },
  { match: /^GOOGLE_LINK_REQUIRED$/, kind: 'forbidden', message: 'Entra con tu contraseña de MercaCount y vincula Google desde Perfil. Si aún no has confirmado tu correo, confírmalo primero.' },
  { match: /^GOOGLE_EMAIL_CONFIRMATION_REQUIRED$/, kind: 'forbidden', message: 'Crea primero una cuenta con ese correo, confírmalo y vincula Google desde Perfil.' },
  { match: /^GOOGLE_EMAIL_MISMATCH$/, kind: 'forbidden', message: 'Elige una cuenta de Google con el mismo correo que tu cuenta de MercaCount.' },
  { match: /^GOOGLE_ALREADY_LINKED$/, kind: 'conflict', message: 'Ya hay una vinculación con Google para una de estas cuentas.' },
  { match: /^GOOGLE_RECOVERY_INVALID$/, kind: 'validation', message: 'El código no es válido o ha caducado. Vuelve a iniciar el acceso con Google para pedir otro.' },
  { match: /^GOOGLE_RECOVERY_UNAVAILABLE$/, kind: 'server', message: 'No se pudo enviar el código de confirmación. Inténtalo más tarde.' },
  { match: /^Invalid Google token$/, kind: 'forbidden', message: 'Google no pudo verificar la cuenta. Elige la cuenta y vuelve a intentarlo.' },
  { match: /lidl product no longer available/i, kind: 'validation', message: 'El artículo de Lidl ya no está disponible. Actualiza la búsqueda.' },
  { match: /product no longer available/i, kind: 'validation', message: 'El artículo ya no está disponible. Actualiza la búsqueda.' },
  { match: /enter the price on the receipt/i, kind: 'validation', message: 'Falta un precio. Actualiza la compra e indica el importe del ticket.' },
  { match: /unknown list emoji/i, kind: 'validation', message: S.listEmoji.invalid },
  { match: /contains products from another store/i, kind: 'validation', message: 'Hay productos de una tienda que has desmarcado. Revisa también los recurrentes antes de cambiar.' },
  { match: /product not allowed/i, kind: 'validation', message: 'Esta lista ya no admite productos de esa tienda.' },
  { match: /user is disabled/i, kind: 'user-disabled', message: S.errors.confirmEmail },
  { match: /set your postal code first/i, kind: 'postal-required', message: S.add.postalTitle },
  { match: /postal code must have 5 digits|invalid postal code/i, kind: 'validation', message: S.errors.postalInvalid },
  { match: /does not deliver/i, kind: 'validation', message: S.errors.noDelivery },
  { match: /bad credentials/i, kind: 'forbidden', message: S.errors.badCredentials },
  { match: /invitation has expired|was revoked/i, kind: 'validation', message: S.errors.inviteInvalid },
  { match: /only the creator/i, kind: 'forbidden', message: S.errors.onlyCreator },
  { match: /use leave to abandon/i, kind: 'validation', message: S.errors.useLeave },
  { match: /member not found/i, kind: 'not-found', message: S.errors.memberGone },
  { match: /field:\s*email/i, kind: 'validation', message: S.auth.emailInvalid },
  { match: /field:\s*password/i, kind: 'validation', message: S.errors.passwordInvalid },
  { match: /field:\s*name/i, kind: 'validation', message: S.errors.nameInvalid },
  { match: /^field:/i, kind: 'validation', message: S.errors.checkData },
];

export function classify(status: number, raw: string): ApiError {
  const text = (raw ?? '').trim();
  if (status === 0) return new ApiError(0, text, 'network', S.common.offline);
  for (const k of KNOWN) if (k.match.test(text)) return new ApiError(status, text, k.kind, k.message);
  switch (status) {
    case 401: return new ApiError(status, text, 'unauthorized', S.common.generic);
    case 403:
      // 403 sin cuerpo = token de acceso caducado; con texto = permiso denegado real.
      return text === ''
        ? new ApiError(status, text, 'token-expired', S.common.generic)
        : new ApiError(status, text, 'forbidden', S.common.generic);
    case 404: return new ApiError(status, text, 'not-found', S.common.generic);
    case 409: return new ApiError(status, text, 'conflict', S.common.generic);
    case 400: return new ApiError(status, text, 'validation', S.common.generic);
    case 429: return new ApiError(status, text, 'rate-limit', S.errors.tooMany);
    case 503: return new ApiError(status, text, 'catalog-loading', S.add.preparing);
    default: return new ApiError(status, text, status >= 500 ? 'server' : 'unknown', S.common.generic);
  }
}
