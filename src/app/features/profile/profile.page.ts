import { BranchPicker } from '../catalog/branch-picker';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AlertController, IonContent, IonIcon, IonModal } from '@ionic/angular';
import { checkmarkCircleOutline, extensionPuzzleOutline, keyOutline } from 'ionicons/icons';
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

/** Perfil: nombre visible, código postal (con aviso del catálogo), tema y cerrar sesión. */
@Component({
  selector: 'mc-profile-page',
  imports: [BranchPicker, IonContent, IonIcon, IonModal, RouterLink, FormsModule, McSegment, McSkeletons, McState, GoogleButton],
  styles: `.integration { color:var(--mc-text); min-height:64px; }
    .version { display:block; text-align:center; font-size:12px; line-height:1.5; user-select:text; }
    .integration ion-icon { font-size:21px; color:var(--mc-accent); }
    .integration small { display:block; margin-top:2px; }
    .google-entry { width:100%; text-align:start; font:inherit; }
    .google-entry ion-icon.google-check { color:var(--mc-positive); }
    ion-modal.google-dialog {
      --width:min(calc(100% - 2rem), 26rem);
      --height:fit-content;
      --max-height:calc(100dvh - 2rem);
      --border-radius:20px;
      --background:var(--mc-surface);
    }
    .google-dialog-body {
      display:grid; gap:1rem; padding:1.25rem;
      max-height:calc(100dvh - 2rem); overflow-y:auto;
    }
    .google-dialog-body p, .google-dialog-body h2 { margin:0; }
    .google-dialog-body .mc-input { background:var(--mc-surface-2); }
    .google-dialog-email { overflow-wrap:anywhere; }
    .google-dialog-actions { display:grid; gap:.625rem; }
    .google-dialog-actions mc-google-button { min-width:0; }
    .google-dialog-actions .mc-link { min-height:44px; }
    .delete-account { color:var(--mc-negative); border-color:currentColor; }`,
  template: `<ion-content>
    <div class="mc-page" style="max-width:480px">
      <h1 class="mc-title">{{ t.title }}</h1>
      @if (loading()) { <mc-skeletons [count]="3" /> }
      @else if (error()) { <mc-state icon="alert-circle-outline" [message]="error()" [actionLabel]="common.retry" (action)="load()" /> }
      @else {
        <p class="mc-muted" style="margin:-6px 0 0">{{ me()?.email }}</p>

        <div class="mc-field">
          <label for="dn">{{ t.displayName }}</label>
          <input id="dn" class="mc-input" maxlength="50" [ngModel]="name()" (ngModelChange)="name.set($event)" name="dn" (blur)="saveName()" (keydown.enter)="saveName()" />
        </div>

        <div class="mc-field">
          <label for="pc">{{ t.postal }}</label>
          <input id="pc" class="mc-input" inputmode="numeric" maxlength="5" autocomplete="postal-code" [ngModel]="postal()" (ngModelChange)="postal.set(digits($event))" name="pc" (blur)="savePostal()" (keydown.enter)="savePostal()" />
          <span class="mc-secondary">{{ t.postalHelp }}</span>
          @if (postalError()) { <span class="mc-error-text" role="alert">{{ postalError() }}</span> }
          @if (catalogPreparing()) { <div class="mc-info-card alt" role="status">{{ t.catalogPreparing }}</div> }
        </div>

        <section aria-label="Mis tiendas">
          <mc-branch-picker store="mercadona" (changed)="checkCatalog()" />
          <mc-branch-picker store="lidl" />
          <mc-branch-picker store="carrefour" />
          <mc-branch-picker store="dia" />
        </section>

        <div class="mc-field">
          <label id="th">{{ t.theme }}</label>
          <mc-segment [options]="themes" [value]="theme.choice()" (valueChange)="setTheme($event)" ariaLabel="Tema" />
        </div>

        <section class="mc-stack-12" aria-labelledby="integrations">
          <h2 id="integrations" class="mc-section-label">Integraciones</h2>
          <a class="mc-info-card mc-row integration" routerLink="/profile/integrations/mcp">
            <ion-icon [icon]="puzzle" aria-hidden="true" />
            <span class="mc-spacer"><strong>Servidor MCP</strong><small class="mc-secondary">Conecta tus listas y Mercadona con tu asistente</small></span>
            <ion-icon name="chevron-forward" aria-hidden="true" />
          </a>
        </section>
        @if (googleEnabled) {
          <section class="mc-stack-12" aria-labelledby="google-profile">
            <h2 id="google-profile" class="mc-section-label">Acceso</h2>
            @if (me()?.googleLinked) {
              <div class="mc-info-card mc-row integration google-entry" role="status">
                <ion-icon [icon]="googleKey" aria-hidden="true" />
                <span class="mc-spacer"><strong>Google</strong><small class="mc-secondary">Cuenta vinculada</small></span>
                <ion-icon class="google-check" [icon]="googleCheck" aria-hidden="true" />
              </div>
            } @else {
              <button type="button" class="mc-info-card mc-row integration google-entry"
                (click)="googleDialogOpen.set(true)">
                <ion-icon [icon]="googleKey" aria-hidden="true" />
                <span class="mc-spacer"><strong>Vincular Google</strong><small class="mc-secondary">Entra con Google en esta cuenta</small></span>
                <ion-icon name="chevron-forward" aria-hidden="true" />
              </button>
            }
          </section>
          <ion-modal class="google-dialog" [isOpen]="googleDialogOpen()" [canDismiss]="canDismissGoogle"
            aria-label="Vincular Google" (didDismiss)="resetGoogleDialog()">
            <ng-template>
              <div class="google-dialog-body">
                <h2 class="mc-title-26">Vincular Google</h2>
                <p class="mc-secondary">Confirma tu contraseña y elige en Google el correo
                  <strong class="google-dialog-email">{{ me()?.email }}</strong>.
                </p>
                <div class="mc-field">
                  <label for="google-password">Contraseña de MercaCount</label>
                  <input id="google-password" class="mc-input" type="password" autocomplete="current-password"
                    [(ngModel)]="googlePassword" [disabled]="linkingGoogle()" />
                </div>
                @if (googleError()) { <p class="mc-error-text" role="alert">{{ googleError() }}</p> }
                @if (linkingGoogle()) { <p class="mc-secondary" role="status">Vinculando cuenta…</p> }
                <div class="google-dialog-actions">
                  <mc-google-button [autoStart]="true" [disabled]="linkingGoogle() || !googlePassword"
                    (credential)="linkGoogle($event)" />
                  <button type="button" class="mc-link" [disabled]="linkingGoogle()"
                    (click)="googleDialogOpen.set(false)">{{ common.cancel }}</button>
                </div>
              </div>
            </ng-template>
          </ion-modal>
        }
        <div class="mc-spacer"></div>
        <button type="button" class="mc-btn-outline" [disabled]="deletingAccount()" (click)="logout()">{{ t.logout }}</button>
        <button type="button" class="mc-btn-outline delete-account" [disabled]="deletingAccount()"
                (click)="deleteAccount()">{{ t.deleteAccount }}</button>
        @if (deletingAccount()) { <span class="mc-secondary" role="status">{{ t.deletingAccount }}</span> }
        @if (deleteAccountError()) { <span class="mc-error-text" role="alert">{{ deleteAccountError() }}</span> }
      }
      <small class="version mc-muted">{{ t.version }} {{ version }}</small>
    </div>
  </ion-content>`,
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

  ngOnInit() { this.load(); }
  digits(v: string) { return (v ?? '').replace(/\D/g, '').slice(0, 5); }

  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const me = await this.meSvc.load(true);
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
    if (p === (this.me()?.postalCode ?? '')) return;
    if (p.length !== 5) { this.postalError.set(S.errors.postalInvalid); return; }
    this.postalError.set('');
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
