import { environment } from '../../environments/environment';
export const API_BASE = `${environment.apiUrl}/api`;
export const apiUrl = (path: string) => `${API_BASE}${path}`;
export const isApiUrl = (url: string) => url.startsWith(API_BASE);
export const isAuthUrl = (url: string) => url.startsWith(`${API_BASE}/auth/`);
