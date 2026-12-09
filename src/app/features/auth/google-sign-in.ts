import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

declare const google: any;

/**
 * Google Identity Services solo en web (5.5 pantalla 8). En Android nativo el login con Google
 * queda para después y el botón se oculta; también se oculta sin googleClientId en el environment.
 */
@Injectable({ providedIn: 'root' })
export class GoogleSignIn {
  readonly available = !Capacitor.isNativePlatform() && !!environment.googleClientId;
  private loaded?: Promise<void>;

  private load() {
    return (this.loaded ??= new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => resolve(); s.onerror = () => reject(new Error('gsi'));
      document.head.appendChild(s);
    }));
  }

  /** Abre el selector de Google y devuelve el ID token. */
  async getIdToken(): Promise<string> {
    await this.load();
    return new Promise<string>((resolve, reject) => {
      google.accounts.id.initialize({ client_id: environment.googleClientId, callback: (r: { credential: string }) => resolve(r.credential) });
      google.accounts.id.prompt((n: any) => { if (n.isNotDisplayed?.() || n.isSkippedMoment?.()) reject(new Error('gsi-dismissed')); });
    });
  }
}
