import { ListsApi } from '../../core/api/lists.api';
import { ShoppingList } from '../../core/models';
import { ProfilePreferences } from '../../core/services/profile-preferences.service';
import { ShareService } from '../../core/services/share.service';
import { PwaUpdateService } from '../../core/services/pwa-update.service';
import { PostalInput } from '../../shared/postal-input';
import { BranchPicker } from '../catalog/branch-picker';
import { Component, computed, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AlertController, IonContent, IonIcon, IonModal } from '@ionic/angular';
import { contrastOutline, documentTextOutline, helpCircleOutline, locationOutline, lockClosedOutline, shieldCheckmarkOutline, sparklesOutline, checkmarkCircleOutline, extensionPuzzleOutline, keyOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogApi } from '../../core/api/catalog.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { MeService } from '../../core/services/me.service';
import { ThemeChoice, ThemeService } from '../../core/services/theme.service';
import { Toast } from '../../core/services/toast.service';
import { McSegment, McSkeletons, McState } from '../../shared/components';
import { GoogleButton } from '../auth/google-button';
import { GoogleSignIn } from '../auth/google-sign-in';

declare const APP_VERSION: string;

@Component({
  selector: 'mc-profile-page',
  imports: [PostalInput, BranchPicker, IonContent, IonIcon, IonModal, RouterLink, FormsModule, McSegment, McSkeletons, McState, GoogleButton],
  styleUrl: './profile.page.scss',
  templateUrl: './profile.page.html',
})
export class ProfilePage implements OnInit {
  protected readonly puzzle = extensionPuzzleOutline;
  protected readonly googleKey = keyOutline;
  protected readonly googleCheck = checkmarkCircleOutline;
  protected readonly t = S.profile;
  protected readonly version = typeof APP_VERSION === 'undefined' ? 'local' : APP_VERSION;
  protected readonly common = S.common;
  private readonly meSvc = inject(MeService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogApi);
  private readonly toast = inject(Toast);
  private readonly alerts = inject(AlertController);
  protected readonly theme = inject(ThemeService);

  themes = (['system', 'dark', 'light'] as ThemeChoice[]).map((value) => ({ value, label: S.profile.themes[value] }));
  me = this.meSvc.me;
  name = signal(''); postal = signal('');
  loading = signal(true); error = signal(''); postalError = signal(''); catalogPreparing = signal(false);
  protected readonly deletingAccount = signal(false);
  protected readonly deleteAccountError = signal('');
  protected readonly googleEnabled = inject(GoogleSignIn).available;
  protected readonly googleDialogOpen = signal(false);
  protected readonly linkingGoogle = signal(false);
  protected readonly googleError = signal('');
  protected readonly canDismissGoogle = async () => !this.linkingGoogle();
  protected googlePassword = '';

  protected readonly icons = { contrastOutline, documentTextOutline, helpCircleOutline, locationOutline, lockClosedOutline, shieldCheckmarkOutline, sparklesOutline };
  private readonly preferences = inject(ProfilePreferences);
  private readonly listApi = inject(ListsApi);
  private readonly share = inject(ShareService);
  protected readonly updates = inject(PwaUpdateService);
  protected readonly checking = signal(false);
  protected readonly colors = [
    { label: 'Coral', hex: '#ff926e' }, { label: 'Menta', hex: '#86dfbd' },
    { label: 'Cielo', hex: '#94cdfc' }, { label: 'Lavanda', hex: '#c4acf8' },
    { label: 'Miel', hex: '#ffcf63' },
  ];
  protected readonly color = signal(this.colors[0].hex);
  protected readonly initials = computed(() => {
    const name = this.me()?.displayName?.trim() || this.me()?.email.split('@')[0] || '?';
    return name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  });
  protected readonly lists = signal<ShoppingList[] | null>(null);
  protected readonly listError = signal(false);
  protected readonly startList = signal('');
  protected readonly reportUrl = 'mailto:mercacount.info@gmail.com?subject=' +
    encodeURIComponent('Problema en MercaCount ' + this.version) +
    '&body=' + encodeURIComponent('Pasos para reproducirlo:\n\nQué ocurrió:\n\nQué esperaba:\n');

  protected listToggle(event: Event) {
    if ((event.target as HTMLDetailsElement).open) void this.loadLists();
  }

  protected async loadLists() {
    this.listError.set(false);
    this.lists.set(null);
    try {
      const choices = await this.listApi.list();
      if (!choices.some(list => String(list.id) === this.startList())) this.startList.set('');
      this.lists.set(choices);
    } catch { this.listError.set(true); }
  }

  protected async savePreference(key: 'avatar' | 'startList', value: string) {
    const me = this.me();
    if (!me) return;
    const field = key === 'avatar' ? this.color : this.startList;
    const previous = field();
    field.set(value);
    try { await this.preferences.save(me.id, key, value); }
    catch {
      field.set(previous);
      this.toast.show('No se pudo guardar en este dispositivo.');
    }
  }

  protected async shareApp() {
    try {
      const result = await this.share.share('MercaCount', 'Organiza la compra y reparte gastos con MercaCount.', 'https://www.mercacount.app/about');
      if (result === 'copied') this.toast.show('Enlace copiado');
    } catch { this.toast.show('No se pudo compartir el enlace.'); }
  }

  protected async checkUpdates() {
    this.checking.set(true);
    try {
      if (!await this.updates.check()) this.toast.show('Tienes la última versión.');
    } catch { this.toast.show('No se pudieron comprobar las actualizaciones.'); }
    finally { this.checking.set(false); }
  }

  ngOnInit() { this.load(); }

  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const me = await this.meSvc.load(true);
      const avatar = await this.preferences.read(me.id, 'avatar').catch(() => null);
      this.color.set(this.colors.find(c => c.hex === avatar)?.hex ?? this.colors[0].hex);
      this.startList.set(await this.preferences.read(me.id, 'startList').catch(() => null) ?? '');
      this.name.set(me.displayName ?? ''); this.postal.set(me.postalCode ?? '');
      if (me.postalCode) this.checkCatalog();
    } catch (e) { this.error.set(e instanceof ApiError ? e.userMessage : S.common.generic); }
    finally { this.loading.set(false); }
  }

  /** 503 en el catálogo = se está descargando el de tu zona. */
  async checkCatalog() {
    try { await this.catalog.search('a', 0, 1); this.catalogPreparing.set(false); }
    catch (e) { this.catalogPreparing.set(e instanceof ApiError && e.kind === 'catalog-loading'); }
  }

  async saveName() {
    const n = this.name().trim();
    if (!n || n === (this.me()?.displayName ?? '')) return;
    try { await this.meSvc.update({ displayName: n }); this.toast.show(S.profile.saved); }
    catch (e) { this.toast.show(e instanceof ApiError ? e.userMessage : S.common.generic); }
  }

  async savePostal() {
    const p = this.postal();
    this.postalError.set('');
    if (p === (this.me()?.postalCode ?? '')) return;
    if (p.length !== 5) { this.postalError.set(S.errors.postalInvalid); return; }
    try { await this.meSvc.update({ postalCode: p }); this.toast.show(S.profile.saved); this.checkCatalog(); }
    catch (e) { this.postalError.set(e instanceof ApiError ? (e.kind === 'catalog-loading' ? S.errors.catalogDown : e.status === 400 && e.userMessage === S.common.generic ? S.errors.postalInvalid : e.userMessage) : S.common.generic); }
  }

  setTheme(v: string) { this.theme.set(v as ThemeChoice); }

  async logout() { await this.auth.logout(); this.meSvc.clear(); }

  protected resetGoogleDialog() {
    this.googleDialogOpen.set(false);
    this.googlePassword = '';
    this.googleError.set('');
  }

  protected async linkGoogle(token: string) {
    if (!this.googleDialogOpen() || this.linkingGoogle() || !this.googlePassword) return;
    this.linkingGoogle.set(true);
    this.googleError.set('');
    try {
      await this.meSvc.linkGoogle(token, this.googlePassword);
    } catch (error) {
      if (error instanceof ApiError && error.raw === 'Bad credentials') {
        this.googlePassword = '';
        this.googleError.set('La contraseña de MercaCount no es correcta.');
      } else {
        this.googleError.set(error instanceof ApiError ? error.userMessage : S.common.generic);
      }
      return;
    } finally {
      this.linkingGoogle.set(false);
    }
    this.googleDialogOpen.set(false);
  }

  protected async deleteAccount() {
    const alert = await this.alerts.create({
      header: this.t.confirmDeleteAccount,
      message: this.t.deleteAccountWarning,
      buttons: [
        { text: this.common.cancel, role: 'cancel' },
        { text: this.t.deleteAccount, role: 'destructive' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'destructive' || this.deletingAccount()) return;

    this.deletingAccount.set(true);
    this.deleteAccountError.set('');
    try {
      await this.meSvc.deleteAccount();
    } catch (e) {
      this.deleteAccountError.set(e instanceof ApiError && e.kind === 'network'
        ? e.userMessage : this.t.deleteAccountFailed);
      this.deletingAccount.set(false);
      return;
    }

    await this.auth.expire();
    void this.toast.show(this.t.accountDeleted);
  }
}
