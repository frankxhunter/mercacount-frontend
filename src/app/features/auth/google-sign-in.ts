import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

type GoogleButtonText = 'signin_with' | 'signup_with' | 'continue_with';
type Credential = { credential: string; state?: string };

declare const google: { accounts: { id: {
  initialize(options: { client_id: string; callback: (response: Credential) => void; use_fedcm_for_button: boolean }): void;
  renderButton(target: HTMLElement, options: {
    type: 'standard'; size: 'large'; text: GoogleButtonText; width: number; locale: string; state: string;
  }): void;
} } };

@Injectable({ providedIn: 'root' })
export class GoogleSignIn {
  readonly available = !Capacitor.isNativePlatform() && !!environment.googleClientId;
  private loaded?: Promise<void>;
  private initialized = false;
  private nextButton = 0;
  private readonly callbacks = new Map<string, (credential: string) => void>();

  async attach(target: HTMLElement, text: GoogleButtonText, callback: (credential: string) => void) {
    await this.load();
    if (!target.isConnected) return () => {};
    if (!this.initialized) {
      google.accounts.id.initialize({
        client_id: environment.googleClientId,
        use_fedcm_for_button: true,
        callback: response => {
          if (response.state && response.credential) this.callbacks.get(response.state)?.(response.credential);
        },
      });
      this.initialized = true;
    }

    const state = String(++this.nextButton);
    google.accounts.id.renderButton(target, {
      type: 'standard', size: 'large', text, width: Math.min(320, target.clientWidth || 280), locale: 'es', state,
    });
    this.callbacks.set(state, callback);
    return () => {
      this.callbacks.delete(state);
      target.replaceChildren();
    };
  }

  private load() {
    return this.loaded ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      const fail = () => {
        window.clearTimeout(timeout);
        script.remove();
        reject(new Error('Google SDK unavailable'));
      };
      const timeout = window.setTimeout(fail, 12_000);
      script.onerror = fail;
      script.onload = () => { window.clearTimeout(timeout); resolve(); };
      document.head.appendChild(script);
    }).catch(error => {
      this.loaded = undefined;
      throw error;
    });
  }
}
