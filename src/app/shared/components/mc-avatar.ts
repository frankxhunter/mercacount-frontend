import { Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { MemberView } from '../../core/models/members';

/** Círculo de 34 px con la inicial sobre el color de miembro. Seleccionable: anillo accent + marca. */
@Component({
  selector: 'mc-avatar',
  imports: [IonIcon],
  template: `@if (selectable()) {
      <button type="button" class="av sel" [class.on]="selected()" [style.background]="color()" [attr.aria-pressed]="selected()" [attr.aria-label]="label()" (click)="toggle.emit()">
        {{ initial() }}
        @if (selected()) { <span class="check"><ion-icon name="checkmark" aria-hidden="true"></ion-icon></span> }
      </button>
    } @else {
      <span class="av" [style.background]="color()" [attr.aria-label]="label()">{{ initial() }}</span>
    }`,
  styles: `:host{display:inline-flex}
    .av{position:relative;display:inline-flex;align-items:center;justify-content:center;width:var(--s,34px);height:var(--s,34px);border-radius:50%;font:800 14px var(--mc-font);color:#1f2a44;border:0;padding:0}
    .sel{cursor:pointer;min-width:44px;min-height:44px;width:44px;height:44px}
    .sel.on{outline:2px solid var(--mc-accent);outline-offset:2px}
    .check{position:absolute;right:-4px;bottom:-4px;width:18px;height:18px;border-radius:50%;background:var(--mc-accent);color:var(--mc-on-accent);display:flex;align-items:center;justify-content:center;font-size:12px}`,
  host: { '[style.--s.px]': 'size()' },
})
export class McAvatar {
  initial = input('');
  color = input('#B7ECC5');
  label = input('');
  selectable = input(false);
  selected = input(false);
  size = input(34);
  toggle = output<void>();
}

/** Hilera de avatares (máximo 5 y luego «+N»). */
@Component({
  selector: 'mc-avatar-row',
  imports: [McAvatar],
  template: `@for (m of shown(); track m.userId) { <mc-avatar [initial]="m.initial" [color]="m.color" [label]="m.name" /> }
    @if (extra() > 0) { <span class="more">+{{ extra() }}</span> }`,
  styles: `:host{display:inline-flex;gap:4px;align-items:center}
    .more{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:var(--mc-surface-2);font:700 13px var(--mc-font);color:var(--mc-text)}`,
})
export class McAvatarRow {
  members = input<MemberView[]>([]);
  max = input(5);
  shown() { return this.members().slice(0, this.max()); }
  extra() { return Math.max(0, this.members().length - this.max()); }
}
