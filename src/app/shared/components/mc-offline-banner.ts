import { Component, inject } from '@angular/core';
import { NetworkService } from '../../core/services/network.service';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-offline-banner',
  template: `@if (!net.online()) { <div class="banner" role="alert">{{ text }}</div> }`,
  styles: `.banner{position:fixed;z-index:1000;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 16px 8px;background:var(--mc-negative);color:#1f2a44;font:700 13px var(--mc-font);text-align:center}`,
})
export class McOfflineBanner {
  protected readonly net = inject(NetworkService);
  protected readonly text = S.common.offline;
}
