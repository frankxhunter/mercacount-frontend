import { Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { S } from '../../core/i18n/strings';
import { GoogleSignIn } from './google-sign-in';

@Component({
  selector: 'mc-google-button',
  template: `
    @if (google.available) {
      @if (autoStart() && loading()) {
        <p class="mc-secondary mc-center" role="status">Cargando Google…</p>
      } @else if (!ready() && (!autoStart() || failed())) {
        <button type="button" [class]="text() === 'signup_with' ? 'google-signup' : 'mc-btn-outline'"
          (click)="show()" [disabled]="loading() || (!autoStart() && disabled())">
          @if (text() === 'signup_with') {
            <img src="assets/google.svg" width="20" height="20" alt="">
          }
          {{ loading() ? 'Cargando Google…' : autoStart() ? 'Reintentar' : label }}
        </button>
      }
      <div #target [class.centered]="autoStart() || text() === 'signup_with'" [class.waiting]="autoStart() && disabled()" [attr.inert]="disabled() ? '' : null"></div>
      @if (failed()) { <p class="mc-error-text" role="alert">Google no está disponible. Vuelve a intentarlo.</p> }
    }
  `,
  styles: `
    :host { display: block; }
    .centered { display: flex; justify-content: center; }
    .waiting { opacity: .5; }

    .google-signup {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      width: 100%;
      max-width: 320px;
      margin-inline: auto;
      min-height: 40px;
      padding: 8px 12px;
      border: 1px solid #747775;
      border-radius: 4px;
      background: #fff;
      color: #1f1f1f;
      font: 500 14px/20px Roboto, Arial, sans-serif;
      letter-spacing: .25px;
      cursor: pointer;
    }
    .google-signup:hover:enabled { background: #f8fafd; }
    .google-signup:active:enabled { background: #e8f0fe; }
    .google-signup:focus-visible { outline-color: #1a73e8; }
    .google-signup:disabled { opacity: .6; cursor: default; }
  `,
})
export class GoogleButton {
  protected readonly google = inject(GoogleSignIn);
  readonly disabled = input(false);
  readonly autoStart = input(false);
  protected get label() {
    return this.text() === 'signup_with' ? 'Registrarse con Google' : S.auth.google;
  }
  readonly text = input<'signin_with' | 'signup_with' | 'continue_with'>('continue_with');
  readonly credential = output<string>();
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  private readonly target = viewChild.required<ElementRef<HTMLElement>>('target');
  private readonly destroy = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      if (this.autoStart() && this.google.available && !this.destroy.destroyed) void this.show();
    });
  }

  protected async show() {
    if (this.loading() || this.ready()) return;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const detach = await this.google.attach(this.target().nativeElement, this.text(), token => {
        if (!this.disabled()) this.credential.emit(token);
      });
      if (this.destroy.destroyed) detach();
      else {
        this.destroy.onDestroy(detach);
        this.ready.set(true);
      }
    } catch { this.failed.set(true); }
    finally { this.loading.set(false); }
  }
}
