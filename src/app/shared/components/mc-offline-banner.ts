import { Component, inject } from '@angular/core';
import { NetworkService } from '../../core/services/network.service';
import { S } from '../../core/i18n/strings';

@Component({
  selector: 'mc-offline-banner',
  template: `@if (!net.online()) { <div class="banner" role="alert">{{ text }}</div> }`,
  styles: `:host{flex:none}.banner{padding:calc(8px + env(safe-area-inset-top)) 16px 8px;background:var(--mc-negative);color:var(--mc-on-negative);font:700 13px var(--mc-font);text-align:center}`,
})
export class McOfflineBanner {
  protected readonly net = inject(NetworkService);
  protected readonly text = S.common.offline;
}
