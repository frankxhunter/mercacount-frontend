import { Component, computed, input, model } from '@angular/core';
import { IonIcon } from '@ionic/angular';

/** − valor + con botones circulares de 44 px y borde 1,5 px accent. Mínimo 1. */
@Component({
  selector: 'mc-stepper',
  imports: [IonIcon],
  template: `<button type="button" aria-label="Menos" (click)="step(-1)" [disabled]="disabled() || value() <= min()"><ion-icon name="remove-outline" aria-hidden="true"></ion-icon></button>
    <span class="v" aria-live="polite">{{ value() }}</span>
    <button type="button" aria-label="Más" (click)="step(1)" [disabled]="disabled() || value() >= max()"><ion-icon name="add-outline" aria-hidden="true"></ion-icon></button>`,
  styles: `:host{display:inline-flex;align-items:center;gap:8px}
    button{width:44px;height:44px;border-radius:50%;border:1.5px solid var(--mc-accent);background:transparent;color:var(--mc-accent);display:flex;align-items:center;justify-content:center;font-size:20px;cursor:pointer;padding:0}
    button:disabled{opacity:.4;cursor:not-allowed}
    .v{min-width:28px;text-align:center;font:800 18px var(--mc-display);font-variant-numeric:tabular-nums}
    :host(.compact){gap:2px}
    :host(.compact) button{width:28px;height:28px;position:relative;font-size:16px}
    :host(.compact) button::after{content:'';position:absolute;inset:-8px}
    :host(.compact) .v{font-size:15px;min-width:20px}`,
})
export class McStepper {
  value = model(1);
  min = input(1);
  disabled = input(false);
  max = input(99);
  step(d: number) { this.value.set(Math.min(this.max(), Math.max(this.min(), this.value() + d))); }
}
