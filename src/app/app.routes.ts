import { Routes } from '@angular/router';
import { authGuard, publicOnlyGuard, startListGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  // Públicas
  { path: 'about', title: 'Sobre MercaCount', data: { page: 'about' }, loadComponent: () => import('./features/public/public.page').then(m => m.PublicPage) },
  { path: 'privacy', title: 'Política de privacidad · MercaCount', data: { page: 'privacy' }, loadComponent: () => import('./features/public/public.page').then(m => m.PublicPage) },
  { path: 'terms', title: 'Términos de uso · MercaCount', data: { page: 'terms' }, loadComponent: () => import('./features/public/public.page').then(m => m.PublicPage) },
  { path: 'help/mcp', title: 'Conectar un asistente · MercaCount', loadComponent: () => import('./features/profile/mcp-guide.page').then(m => m.McpGuidePage) },
  { path: 'login', canActivate: [publicOnlyGuard], loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage) },
  { path: 'register', canActivate: [publicOnlyGuard], loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage) },
  { path: 'check-email', loadComponent: () => import('./features/auth/check-email.page').then((m) => m.CheckEmailPage) },
  { path: 'confirm-email', loadComponent: () => import('./features/auth/confirm-email.page').then((m) => m.ConfirmEmailPage) },
  { path: 'join/:code', loadComponent: () => import('./features/auth/join.page').then((m) => m.JoinPage) },

  // Con sesión, sin barra de pestañas (las rutas concretas van antes que /lists/:id)
  { path: 'oauth/consent/:reference', canActivate: [authGuard], loadComponent: () => import('./features/profile/mcp-consent.page').then((m) => m.McpConsentPage) },
  { path: 'profile/integrations/mcp/list-proposals/:id', canActivate: [authGuard], loadComponent: () => import('./features/profile/mcp-list-proposal.page').then((m) => m.McpListProposalPage) },
  { path: 'profile/integrations/mcp/proposals/:id', canActivate: [authGuard], loadComponent: () => import('./features/profile/mcp-proposal.page').then((m) => m.McpProposalPage) },
  { path: 'profile/integrations/mcp', canActivate: [authGuard], loadComponent: () => import('./features/profile/mcp.page').then((m) => m.McpPage) },
  { path: 'lists/new', canActivate: [authGuard], loadComponent: () => import('./features/lists/new-list.page').then((m) => m.NewListPage) },
  { path: 'lists/:id/invite', canActivate: [authGuard], loadComponent: () => import('./features/lists/invite.page').then((m) => m.InvitePage) },
  { path: 'lists/:id/members', canActivate: [authGuard], loadComponent: () => import('./features/members/members.page').then((m) => m.MembersPage) },
  { path: 'lists/:id/add', canActivate: [authGuard], loadComponent: () => import('./features/catalog/add-product.page').then((m) => m.AddProductPage) },
  { path: 'lists/:id/comparison', canActivate: [authGuard], loadComponent: () => import('./features/comparison/comparison.page').then(m => m.ComparisonPage) },
  { path: 'lists/:id/checkout', canActivate: [authGuard], loadComponent: () => import('./features/checkout/checkout.page').then((m) => m.CheckoutPage) },
  { path: 'lists/:id', canActivate: [authGuard], loadComponent: () => import('./features/lists/list-detail.page').then((m) => m.ListDetailPage) },

  // Con sesión, con tabs inferiores: Listas y Perfil
  {
    path: '', canActivate: [authGuard],
    loadComponent: () => import('./features/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'lists', canActivate: [startListGuard], loadComponent: () => import('./features/lists/lists.page').then((m) => m.ListsPage) },
      { path: 'profile', loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage) },
      { path: '', pathMatch: 'full', redirectTo: 'lists' },
    ],
  },
  { path: '**', redirectTo: 'lists' },
];
