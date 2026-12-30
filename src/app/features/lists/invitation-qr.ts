import { Component, computed, input } from '@angular/core';
import { renderSVG } from 'uqr';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-invitation-qr',
  template: `<img [src]="src()" [alt]="alt" width="205" height="205" />`,
  styles: `img { display:block; background:white; margin:auto; max-width:100%; height:auto; border-radius:16px; }`,
})
export class InvitationQr {
  link = input.required<string>();
  protected readonly alt = S.invite.qr;
  protected readonly src = computed(() =>
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderSVG(this.link(), { border: 4, ecc: 'M' }))
  );
}
