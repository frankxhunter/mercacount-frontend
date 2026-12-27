// Backend simulado para desarrollar y probar el frontend sin levantar Spring (el real aún no está probado).
// Uso: node tools/fake-api.mjs   → http://localhost:8080
// Imita los contratos de la sección 5.11 del plan: errores en texto plano, 403 vacío con token caducado,
// 500 «User is disabled» sin verificar, 503 con catálogo en descarga (la primera búsqueda tras fijar el código postal).
import http from 'node:http';

const PORT = process.env.PORT || 8080;
const db = { users: [], lists: [], members: [], invites: [], seq: 100, tokens: new Map(), refresh: new Map(), confirm: new Map(), catalogReadyAt: new Map() };
const nid = () => ++db.seq;
const ISO = () => new Date().toISOString();
const NAMES = ['Leche entera', 'Leche semidesnatada', 'Aceite de oliva virgen extra', 'Papel higiénico', 'Pan de molde', 'Huevos grandes', 'Tomate triturado', 'Arroz redondo', 'Pasta espagueti', 'Yogur natural', 'Café molido', 'Agua mineral', 'Detergente líquido', 'Jabón de manos', 'Galletas María', 'Atún en aceite', 'Queso rallado', 'Cerveza', 'Plátano', 'Manzana golden', 'Pollo entero', 'Lentejas', 'Azúcar', 'Sal fina', 'Mantequilla', 'Cereales', 'Zumo de naranja', 'Chocolate negro', 'Servilletas', 'Bolsas de basura'];
const PRODUCTS = NAMES.map((name, i) => ({ id: i + 1, externalId: String(1000 + i), name, packaging: ['Brik 1 L', 'Botella 1 L', 'Paquete', 'Pack 6', 'Bolsa 1 kg', 'Unidad'][i % 6], category: 'Despensa', unitPriceCents: 85 + ((i * 137) % 900), referencePriceCents: null, referenceFormat: null, imageUrl: null }));

const send = (res, status, body, type) => {
  res.writeHead(status, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', ...(type ? { 'Content-Type': type } : {}) });
  res.end(body ?? '');
};
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json');
const text = (res, status, t) => send(res, status, t, 'text/plain');
const authResp = (u) => {
  const token = `t-${nid()}`, refreshToken = `r-${nid()}`;
  db.tokens.set(token, u.id); db.refresh.set(refreshToken, u.id);
  return { token, refreshToken, tokenType: 'Bearer', expiresInMs: 900000, refreshExpiresInMs: 604800000, email: u.email };
};
const listResp = (l) => ({ ...l, memberCount: db.members.filter((m) => m.listId === l.id).length });

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://x');
  const path = url.pathname;
  let body = {};
  const chunks = []; for await (const c of req) chunks.push(c);
  try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}; } catch { /* vacío */ }
  const m = (method, re) => (req.method === method ? path.match(re) : null);
  const authUser = () => { const t = (req.headers.authorization || '').replace('Bearer ', ''); const id = db.tokens.get(t); return db.users.find((u) => u.id === id); };

  // ---- Auth ----
  if (m('POST', /^\/api\/auth\/register$/)) {
    const { email, password } = body;
    const pass = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])\S{8,20}$/;
    if (!email || !pass.test(password || '')) return text(res, 400, 'password: invalid');
    let u = db.users.find((x) => x.email === email);
    if (u?.verified) return text(res, 409, 'Email already registered');
    if (!u) { u = { id: nid(), email, verified: false, displayName: null, postalCode: null }; db.users.push(u); }
    u.password = password;
    const tk = `c-${nid()}`; db.confirm.set(tk, u.id);
    console.log(`[fake-api] confirma ${email}: http://localhost:4200/confirm-email?token=${tk}`);
    return text(res, 201, 'Registered');
  }
  if (m('GET', /^\/api\/auth\/confirm-email$/)) {
    const id = db.confirm.get(url.searchParams.get('token'));
    if (!id) return text(res, 400, 'Invalid token');
    db.users.find((u) => u.id === id).verified = true; db.confirm.delete(url.searchParams.get('token'));
    return text(res, 200, 'Confirmed');
  }
  if (m('POST', /^\/api\/auth\/login$/)) {
    const u = db.users.find((x) => x.email === body.email);
    if (!u || u.password !== body.password) return text(res, 403, 'Bad credentials');
    if (!u.verified) return text(res, 500, 'User is disabled');
    return json(res, 200, authResp(u));
  }
  if (m('POST', /^\/api\/auth\/refresh$/)) {
    const id = db.refresh.get(body.refreshToken);
    if (!id) return text(res, 401, 'Invalid refresh token');
    db.refresh.delete(body.refreshToken);
    return json(res, 200, authResp(db.users.find((u) => u.id === id)));
  }
  if (m('POST', /^\/api\/auth\/logout$/)) { db.refresh.delete(body.refreshToken); return text(res, 200, 'Bye'); }

  // ---- Resto: requiere token. Token caducado → 403 con cuerpo vacío ----
  const me = authUser();
  if (path.startsWith('/api/') && !me) return send(res, 403);

  if (m('GET', /^\/api\/me$/)) return json(res, 200, { id: me.id, email: me.email, displayName: me.displayName, postalCode: me.postalCode, emailVerified: true });
  if (m('PATCH', /^\/api\/me$/)) {
    if (body.displayName !== undefined) me.displayName = body.displayName;
    if (body.postalCode !== undefined) {
      if (!/^\d{5}$/.test(body.postalCode)) return text(res, 400, 'Invalid postal code');
      me.postalCode = body.postalCode; db.catalogReadyAt.set(me.postalCode, db.catalogReadyAt.get(me.postalCode) ?? Date.now() + 8000);
    }
    return json(res, 200, { id: me.id, email: me.email, displayName: me.displayName, postalCode: me.postalCode, emailVerified: true });
  }

  // ---- Listas ----
  const myLists = () => db.lists.filter((l) => db.members.some((x) => x.listId === l.id && x.userId === me.id));
  if (m('GET', /^\/api\/lists$/)) return json(res, 200, myLists().sort((a, b) => b.id - a.id).map(listResp));
  if (m('POST', /^\/api\/lists$/)) {
    if (!body.name || body.name.length > 60) return text(res, 400, 'name: invalid');
    const l = { id: nid(), name: body.name, defaultStore: body.defaultStore || 'mercadona', createdBy: me.id, createdAt: ISO(), zone: body.zone ?? (me.postalCode ? { postalCode: me.postalCode } : null) };
    db.lists.push(l); db.members.push({ listId: l.id, userId: me.id, joinedAt: ISO() });
    return json(res, 201, listResp(l));
  }
  let r;
  const listOf = (id) => myLists().find((l) => l.id === Number(id));
  if ((r = m('GET', /^\/api\/lists\/(\d+)$/))) { const l = listOf(r[1]); return l ? json(res, 200, listResp(l)) : text(res, 404, 'List not found'); }
  if ((r = m('PATCH', /^\/api\/lists\/(\d+)$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    if (body.name) l.name = body.name;
    if (body.defaultStore) l.defaultStore = body.defaultStore;
    if (body.zone) l.zone = body.zone;
    return json(res, 200, listResp(l));
  }
  if ((r = m('DELETE', /^\/api\/lists\/(\d+)$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    if (l.createdBy !== me.id) return text(res, 403, 'Only the creator can delete the list');
    db.lists = db.lists.filter((x) => x !== l); return send(res, 204);
  }
  if ((r = m('GET', /^\/api\/lists\/(\d+)\/members$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    return json(res, 200, db.members.filter((x) => x.listId === l.id).sort((a, b) => a.joinedAt.localeCompare(b.joinedAt)).map((x) => { const u = db.users.find((y) => y.id === x.userId); return { userId: u.id, email: u.email, displayName: u.displayName, joinedAt: x.joinedAt }; }));
  }
  if ((r = m('DELETE', /^\/api\/lists\/(\d+)\/members\/(\d+)$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    if (l.createdBy !== me.id) return text(res, 403, 'Only the creator can remove members');
    if (Number(r[2]) === me.id) return text(res, 400, 'Cannot remove yourself');
    db.members = db.members.filter((x) => !(x.listId === l.id && x.userId === Number(r[2]))); return send(res, 204);
  }
  if ((r = m('POST', /^\/api\/lists\/(\d+)\/leave$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    db.members = db.members.filter((x) => !(x.listId === l.id && x.userId === me.id));
    const rest = db.members.filter((x) => x.listId === l.id).sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
    if (!rest.length) db.lists = db.lists.filter((x) => x !== l); else if (l.createdBy === me.id) l.createdBy = rest[0].userId;
    return send(res, 204);
  }

  // ---- Invitaciones ----
  if ((r = m('POST', /^\/api\/lists\/(\d+)\/invitations$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    const days = body.validDays ?? 7; if (days < 1 || days > 30) return text(res, 400, 'validDays: invalid');
    const code = Math.random().toString(36).slice(2, 12).toUpperCase().padEnd(10, 'X');
    const inv = { id: nid(), listId: l.id, code, link: `http://localhost:4200/join/${code}`, expiresAt: new Date(Date.now() + days * 864e5).toISOString(), revoked: false };
    db.invites.push(inv); const { listId, ...out } = inv; return json(res, 201, out);
  }
  if ((r = m('GET', /^\/api\/lists\/(\d+)\/invitations$/))) {
    const l = listOf(r[1]); if (!l) return text(res, 404, 'List not found');
    return json(res, 200, db.invites.filter((i) => i.listId === l.id && !i.revoked && new Date(i.expiresAt) > new Date()).map(({ listId, ...o }) => o));
  }
  if ((r = m('DELETE', /^\/api\/lists\/(\d+)\/invitations\/(\d+)$/))) {
    const i = db.invites.find((x) => x.id === Number(r[2])); if (i) i.revoked = true; return send(res, 204);
  }
  if ((r = m('POST', /^\/api\/invitations\/([^/]+)\/accept$/))) {
    const i = db.invites.find((x) => x.code === r[1]); if (!i) return text(res, 404, 'Invitation not found');
    if (i.revoked || new Date(i.expiresAt) < new Date()) return text(res, 400, 'Invitation expired or revoked');
    if (!db.members.some((x) => x.listId === i.listId && x.userId === me.id)) db.members.push({ listId: i.listId, userId: me.id, joinedAt: ISO() });
    return json(res, 200, listResp(db.lists.find((l) => l.id === i.listId)));
  }

  // ---- Catálogo ----
  if (m('GET', /^\/api\/catalog\/search$/)) {
    if (!me.postalCode) return text(res, 400, 'Set your postal code first');
    if (Date.now() < (db.catalogReadyAt.get(me.postalCode) ?? 0)) return text(res, 503, 'Catalog is being downloaded');
    const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const q = norm(url.searchParams.get('q') || ''); const page = +(url.searchParams.get('page') || 0); const size = +(url.searchParams.get('size') || 20);
    const all = PRODUCTS.filter((p) => norm(p.name).includes(q));
    return json(res, 200, { items: all.slice(page * size, page * size + size), page, size, total: all.length });
  }
  if ((r = m('GET', /^\/api\/catalog\/products\/(\d+)$/))) { const p = PRODUCTS.find((x) => x.id === Number(r[1])); return p ? json(res, 200, p) : text(res, 404, 'Product not found'); }

  return text(res, 404, 'Not found');
});
server.listen(PORT, () => console.log(`[fake-api] escuchando en http://localhost:${PORT}`));
