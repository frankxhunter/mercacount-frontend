import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AlertController, IonContent, IonIcon } from '@ionic/angular';
import { extensionPuzzleOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogApi } from '../../core/api/catalog.api';
import { ApiError } from '../../core/i18n/api-error';
import { S } from '../../core/i18n/strings';
import { MeService } from '../../core/services/me.service';
import { ThemeChoice, ThemeService } from '../../core/services/theme.service';
import { Toast } from '../../core/services/toast.service';
import { McSegment, McSkeletons, McState } from '../../shared/components';

declare const APP_VERSION: string;

/** Perfil: nombre visible, código postal (con aviso del catálogo), tema y cerrar sesión. */
@Component({
  selector: 'mc-profile-page',
  imports: [IonContent, IonIcon, RouterLink, FormsModule, McSegment, McSkeletons, McState],
  styles: `.integration { color:var(--mc-text); min-height:64px; }
    .version { display:block; text-align:center; font-size:12px; line-height:1.5; user-select:text; }
    .integration ion-icon { font-size:21px; color:var(--mc-accent); }
    .integration small { display:block; margin-top:2px; }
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
  private async checkCatalog() {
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
