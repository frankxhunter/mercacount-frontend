// Solo rutas internas de creación de lista, gestión y revisión. La referencia se conserva en esta pestaña durante el login.
const route = /^(?:\/lists\/new|\/profile\/integrations\/mcp|\/lists\/[1-9]\d*\/comparison(?:\?policy=(?:standard|exact|cheapest))?|\/(?:oauth\/consent|profile\/integrations\/mcp\/(?:list-)?proposals)\/[a-zA-Z0-9_-]{1,256})$/;
const key = 'mcpReturn';
let pending: string | null = null;

export function rememberMcpRoute(url: string) {
  if (!route.test(url)) return;
  pending = url;
  try { sessionStorage.setItem(key, url); } catch { /* La pestaña aún conserva la ruta en memoria. */ }
}

export function takeMcpRoute() {
  let url = pending;
  pending = null;
  try {
    url ??= sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
  } catch { /* El navegador puede impedir el acceso al almacenamiento. */ }
  return url && route.test(url) ? url : null;
}
