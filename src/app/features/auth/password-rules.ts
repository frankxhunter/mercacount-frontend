/** Reglas de contraseña en vivo (5.5 pantalla 9). Mismo orden que S.auth.rules. */
export function passwordChecks(p: string): boolean[] {
  return [
    p.length >= 8 && p.length <= 20,
    /[a-z]/.test(p) && /[A-Z]/.test(p),
    /\d/.test(p),
    /[^A-Za-z0-9_\s]/.test(p),
    !/\s/.test(p),
  ];
}
export const emailValid = (e: string) => e.length >= 8 && e.length <= 40 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
