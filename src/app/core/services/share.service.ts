import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

@Injectable({ providedIn: 'root' })
export class ShareService {
  async copy(text: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  }

  /** Plugin Share de Capacitor en nativo, Web Share API en web y, si no existe, copiar. Devuelve true si se copió. */
  async share(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
    try {
      if (Capacitor.isNativePlatform()) { await Share.share({ title, text, url, dialogTitle: title }); return 'shared'; }
      if (navigator.share) { await navigator.share({ title, text, url }); return 'shared'; }
    } catch { return 'cancelled'; }
    return (await this.copy(url)) ? 'copied' : 'cancelled';
  }
}
