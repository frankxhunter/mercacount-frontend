import { MCP_URL } from './mcp-url';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertController, IonContent, IonIcon } from '@ionic/angular';
import { keyOutline, shieldCheckmarkOutline } from 'ionicons/icons';
import { Application, McpApi, McpStatus, permissions, Provider } from '../../core/api/mcp.api';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/i18n/api-error';
import { Toast } from '../../core/services/toast.service';
import { McHelp, McSkeletons, McState } from '../../shared/components';

type Action = 'status' | 'create' | 'mercacount' | 'mercadona' | 'remove';

@Component({
  selector: 'mc-mcp-page',
  imports: [McHelp, IonContent, IonIcon, RouterLink, McSkeletons, McState],
  templateUrl: './mcp.page.html',
  styleUrl: './mcp.page.scss',
})
export class McpPage {
  private readonly api = inject(McpApi);
  private readonly alerts = inject(AlertController);
  private readonly toast = inject(Toast);
  protected readonly email = inject(AuthService).email;
  protected readonly permissions = permissions;
  protected readonly keyIcon = keyOutline;
  protected readonly shield = shieldCheckmarkOutline;
  protected readonly state = signal<McpStatus | null>(null);
  protected readonly busy = signal<Action | null>(null);
  protected readonly error = signal('');
  protected readonly key = signal('');
  protected readonly visible = signal(false);
  protected readonly editing = signal(false);
  protected readonly manualCopy = signal('');
  protected readonly url = MCP_URL;

  // Ionic conserva páginas en la pila. Ignorar también respuestas que lleguen al salir.
  private visit = 0;
  ionViewWillEnter() { this.load(); }
  ionViewWillLeave() {
    this.visit++;
    this.forget();
    this.editing.set(false);
    this.state.set(null);
    this.busy.set(null);
    this.error.set('');
  }

  forget() { this.key.set(''); this.visible.set(false); this.manualCopy.set(''); }
  load() { return this.run('status', () => this.api.status()); }
  create() { return this.run('create', () => this.api.create()); }
  linkMercaCount() { return this.run('mercacount', () => this.api.linkMercaCount()); }
  toggleShop() { this.error.set(''); this.editing.update(open => !open); }

  linkMercadona(token: HTMLInputElement, device: HTMLInputElement) {
    const refresh = token.value.trim(), deviceId = device.value.trim();
    if (!refresh || /\s/.test(refresh) || (deviceId && !/^[\w.-]{1,128}$/.test(deviceId))) {
      this.error.set('Revisa el token y el identificador de dispositivo.');
      return;
    }
    token.value = '';
    return this.run('mercadona', () => this.api.linkMercadona(refresh, deviceId || undefined));
  }

  remove(resource: Provider | 'key') {
    if (resource === 'key') return this.confirm('¿Revocar la clave?',
      'Los asistentes que usen esta clave perderán el acceso y sus propuestas. Las cuentas vinculadas y las aplicaciones OAuth se conservarán.',
      'Revocar', () => this.api.remove(resource));
    const name = resource === 'mercacount' ? 'MercaCount' : 'Mercadona';
    return this.confirm('¿Desvincular ' + name + '?',
      'Todos los asistentes perderán la conexión con ' + name + ' y las propuestas pendientes. Tu carrito se mantendrá igual.',
      'Desvincular', () => this.api.remove(resource));
  }

  revoke(app: Application) {
    return this.confirm('¿Retirar el acceso?',
      app.clientName + ' perderá el acceso y sus propuestas. Las demás conexiones se conservarán.',
      'Retirar acceso', () => this.api.revoke(app.id));
  }

  disconnect() {
    return this.confirm('¿Desconectar todo?',
      'Se revocarán la clave y todos los permisos de las aplicaciones de este perfil. Se eliminarán las sesiones vinculadas y las propuestas pendientes.',
      'Desconectar todo', () => this.api.disconnect());
  }

  private async confirm(header: string, message: string, text: string, request: () => Promise<McpStatus>) {
    const visit = this.visit;
    const dialog = await this.alerts.create({
      header, message,
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text, role: 'destructive' }],
    });
    await dialog.present();
    const { role } = await dialog.onDidDismiss();
    if (visit === this.visit && role === 'destructive') await this.run('remove', request);
  }

  private async run(action: Action, request: () => Promise<McpStatus & { apiKey?: string }>) {
    if (this.busy()) return;
    const visit = this.visit;
    this.busy.set(action);
    this.error.set('');
    try {
      const { apiKey, ...state } = await request();
      if (visit !== this.visit) return;
      if (!Array.isArray(state.applications)) {
        this.error.set('El servidor necesita actualizarse. Vuelve a intentarlo más tarde.');
        return;
      }
      if (!state.active || state.suffix !== this.state()?.suffix) this.forget();
      if (action === 'create' && apiKey) this.key.set(apiKey);
      this.state.set(state);
      this.editing.set(false);
    } catch (e) {
      if (visit !== this.visit) return;
      const code = e instanceof ApiError ? e.status : 0;
      if (code === 409) {
        this.forget();
        this.state.set(null);
        this.error.set('Las conexiones han cambiado. Actualiza el estado antes de continuar.');
      } else if (code === 400 && action === 'mercadona') {
        this.error.set('No se pudo validar la sesión. Usa un token nuevo de Mercadona y revisa el dispositivo.');
      } else if (code === 503 || code === 404) {
        this.error.set('La integración MCP aún no está disponible.');
      } else if (code === 429 || code === 0) {
        this.error.set(code === 429 ? 'Demasiadas solicitudes. Espera un momento.' : 'Comprueba tu conexión e inténtalo de nuevo.');
      } else {
        this.error.set('No se pudo completar la operación. Actualiza el estado antes de reintentar.');
      }
    } finally {
      if (visit === this.visit) this.busy.set(null);
    }
  }

  async copy(value: string) {
    const visit = this.visit;
    const key = this.key();
    this.manualCopy.set('');
    try {
      await navigator.clipboard.writeText(value);
      if (visit === this.visit) void this.toast.show('Copiado al portapapeles');
    } catch {
      if (visit === this.visit && key === this.key()) this.manualCopy.set(value);
    }
  }
}
