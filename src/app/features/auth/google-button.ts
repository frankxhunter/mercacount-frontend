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
        <button type="button" class="mc-btn-outline" (click)="show()" [disabled]="loading() || (!autoStart() && disabled())">
          {{ loading() ? 'Cargando Google…' : autoStart() ? 'Reintentar' : label }}
        </button>
      }
      <div #target [class.centered]="autoStart()" [class.waiting]="autoStart() && disabled()" [attr.inert]="disabled() ? '' : null"></div>
      @if (failed()) { <p class="mc-error-text" role="alert">Google no está disponible. Vuelve a intentarlo.</p> }
    }
  `,
  styles: ':host{display:block}.centered{display:flex;justify-content:center}.waiting{opacity:.5}',
})
export class GoogleButton {
  protected readonly google = inject(GoogleSignIn);
  readonly disabled = input(false);
  readonly autoStart = input(false);
  protected readonly label = S.auth.google;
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
