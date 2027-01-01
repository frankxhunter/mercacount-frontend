# MercaCount — frontend

Angular 22 + Ionic 9 + Capacitor 9 (standalone components y signals). Web, PWA y Android con una sola base de código.
Plan de desarrollo: `docs/plan-frontend.md`. Referencia de la API del backend: `API.md` del repositorio del backend (ver `docs/backend/LEEME.md`).

## Pruebas visuales

Tras `npm run build:prod`, ejecuta `UI_SHOTS=/tmp/mercacount-ui node --test tools/redesign.test.mjs` con Chrome y Playwright. Admite `PLAYWRIGHT_MODULE` y `CHROME_BIN`. Genera capturas de la primera lista, detalle, comparación y cierre en ambos temas a 320, 390, 768 y 1280 px. Usa datos simulados. Las fuentes y sus licencias están en `src/assets/fonts`. La compilación es independiente de la landing.

## Comparar precios

En una lista con artículos activos pulsa «Comparar precios». Los totales incluyen únicamente los artículos de «Comparados». A la izquierda aparece el producto de tu lista y a la derecha la alternativa. «Sustituir» te permite revisar y confirmar ese cambio. Toca la tarjeta para ver el precio por medida, cambiar de alternativa o elegir «Seleccionar varios». Así puedes marcar más productos y confirmar los cambios juntos.

En «Pendientes» elige un producto de la otra tienda desde el buscador con fotos. Desmarca «Recordar mi elección» para usar la alternativa solo en esta comparación. «Opciones» permite ajustar los criterios y filtrar. Antes de crear otra lista o sustituir líneas, comprueba los artículos que se incluirán y los que quedan fuera.

Tras `npm run build:prod`, ejecuta `node --test tools/comparison-ui.test.mjs` con Playwright y Chromium. Se admiten las variables `PLAYWRIGHT_MODULE` y `CHROME_BIN` de la prueba MCP.

## Actualizaciones web y PWA

El perfil y [version](https://www.mercacount.app/version) muestran la versión de package.json. Antes de publicar, ejecuta `npm version patch --no-git-tag-version` para correcciones, `minor` para nuevas funciones o `major` para cambios incompatibles. Incluye package.json y package-lock.json en el commit. Compila con `npm run build:prod`.

En producción, la aplicación comprueba si hay una versión nueva al abrirla, al volver a primer plano, al recuperar la conexión y cada 30 minutos mientras está visible y conectada. Cuando termina la descarga, «Actualizar» recarga la página y «Más tarde» cierra el aviso. Si lo aplazas, puedes recargar cuando termines.

## Conectar un asistente por MCP

Añade `https://www.mercacount.app/mcp` en un asistente compatible con Streamable HTTP. Si OAuth está disponible, elige esa opción e inicia sesión en MercaCount. Revisa la aplicación, la cuenta y los permisos. Puedes empezar solo con listas. Leer artículos puede reactivar recurrentes vencidos.

Cuando la edición de listas esté habilitada, concede el permiso de escritura por OAuth. El asistente puede proponer hasta 50 cambios en una lista y mostrar los ingredientes ya cubiertos. Abre el enlace y revisa las cantidades, el reparto y las omisiones. **Aplicar a la lista** guarda el lote sin cambiar el carrito. La propuesta caduca en cinco minutos o antes si vence el acceso.

Para clientes con cabecera Bearer, genera una clave personal en **Perfil → Integraciones → Servidor MCP** y guárdala al crearla. Configura `Authorization: Bearer TU_CLAVE_PERSONAL` en el cliente. Mantén la clave fuera del chat y de la URL.

Vincula Mercadona desde MercaCount con el `refresh_token` de una sesión exclusiva para la integración. El identificador de dispositivo es opcional. Para modificar el carrito, si la escritura está habilitada, abre la propuesta en MercaCount, revisa las cantidades y apruébala antes de que el asistente confirme. Caduca en cinco minutos. No se tramitan pedidos ni pagos.

- Revocar una aplicación o la clave retira solo ese acceso. Las sesiones vinculadas se conservan.
- Desvincular una cuenta elimina su sesión para todos los asistentes del perfil.
- Desconectar todo retira los accesos del perfil y ambas sesiones. Las claves de terminal se administran por separado.

Spring gestiona el perfil en `/api/me/mcp`. Las reglas de `vercel.json` envían al Worker solo `/mcp` y `/.well-known/oauth-protected-resource/mcp` antes de resolver rutas Angular. La PWA excluye ambas rutas. La configuración de publicación está en `mercacount-backend/mcp/worker/README.md`. El servidor simulado de este repositorio no vincula cuentas reales.

### Verificación local del MCP

Tras `npm run build:prod`, ejecuta `node --test tools/mcp-ui.test.mjs` con Playwright y Chromium disponibles. Puedes indicar la ubicación de Playwright en `PLAYWRIGHT_MODULE` y la del navegador en `CHROME_BIN`. La prueba simula la API y cubre el regreso desde el login, la selección de permisos, la cancelación, la aprobación y la revocación.

## 1. Arrancar

```bash
npm install
npm run start:api   # backend simulado en http://localhost:8080 (opcional)
npm start           # http://localhost:4200
npm run build:prod  # build de producción (incluye service worker)
```

Para probar desde un móvil en la misma red (el backend también debe arrancarse con `--server.address=0.0.0.0`):

```bash
npm start -- --host 0.0.0.0
# abre http://<IP-DE-TU-PC>:4200 desde el móvil
```

- Con el backend real no hace falta `start:api`. En desarrollo la URL de la API se resuelve al mismo host desde el que se abre la web (`src/environments/environment.ts`), apuntando al puerto `8080`.
- `tools/fake-api.mjs` imita los contratos del plan (sección 5.11) y de `API.md`: errores en texto plano, `403` vacío con token caducado, `500 User is disabled`, `503` mientras «descarga» el catálogo (8 s tras fijar el código postal). Al registrarte imprime en consola el enlace de confirmación del email.
- CORS: Capacitor 6+ sirve la app desde `https://localhost` en Android. Añádelo a `CORS_ALLOWED_ORIGINS` del backend o descomenta `androidScheme: 'http'` en `capacitor.config.ts`. Añade también el dominio donde publiques la web/PWA.

## 2. Android

Capacitor 9 exige **Node ≥ 24**.

```bash
npx cap add android
npm run assets          # iconos, icono adaptativo y pantallas de carga desde ./assets
npm run cap:sync        # ng build + cap sync android
npm run cap:open
```

## 3. Estado por fases

| Fase | Estado |
| --- | --- |
| F0 proyecto, tema, estructura, entornos, HTTP | Hecho |
| F1 auth con interceptor de refresh | Hecho: login, registro, revisa correo, confirmar email, `/join/:code` |
| F2 perfil, código postal, listas, miembros, invitaciones | Hecho |
| F3 buscador de catálogo (carga, 503, sin código postal) | Hecho |
| F4 artículos y recurrentes | Hecho: `ItemsApi` contra el backend real |
| F5 cerrar compra, entrega por persona, saldos | Hecho: `OrdersApi` y `BalancesApi` contra el backend real |
| F6 PWA, Android, push | PWA (manifest + service worker en producción) y config de Capacitor listos; Android sin generar; push pendiente |

**Tiempo real:** los cambios de artículos y pedidos se reciben por WebSocket STOMP (`RealtimeService`, sin dependencias)
y se aplican al instante en todas las sesiones de la lista. El backend emite `items` y `orders`; el frontend recarga por HTTP.

## 4. Qué incluye

- Pantallas: login, registro, revisa tu correo, email confirmado, invitación sin sesión, mis listas, nueva lista, lista creada e invitar, detalle de lista (Lista, Recurrentes, Pedidos con vista «Por persona», Saldos), añadir producto, cerrar compra, miembros e invitaciones, perfil.
- Recurrentes: editar, borrar y **«Añadir ya»** (hace que un recurrente programado aparezca en la lista ahora, sin esperar a su fecha; por ahora solo en la API simulada). Pausar queda para después.
- Sesión: `AuthService` guarda token y refreshToken (localStorage en web, Capacitor Preferences en nativo). `authInterceptor` añade el Bearer a `/api/**` salvo `/api/auth/**` y, ante un 403 con cuerpo vacío, renueva **una sola vez** con una promesa compartida y repite la petición. Un 401 en el refresh cierra la sesión.
- Errores: `errorInterceptor` lee siempre el texto plano y `core/i18n/api-error.ts` traduce los mensajes conocidos de `API.md` al español; los desconocidos muestran «Algo ha ido mal. Inténtalo de nuevo.». Los nombres exactos de los mensajes pueden variar: la comparación es por fragmento.
- Importes en céntimos enteros; el pipe `cents` divide solo al mostrar.
- Tema oscuro por defecto; claro y Sistema en Perfil. Tokens CSS en `src/styles.scss`. Fuente Nunito autoalojada (`@fontsource/nunito`).
- A partir de 1024 px, la lista de listas se muestra como panel izquierdo de 380 px.
- Sin modo offline: sin red aparece el aviso «Sin conexión. MercaCount necesita internet para funcionar.»
- Textos en `src/app/core/i18n/strings.ts` para poder traducir más adelante.

## 5. Estructura

```
src/app/
  core/       sesión (AuthService), interceptores, clientes de API, guards, almacenamiento, textos, modelos
  shared/     componentes mc-* (tile, avatar, card-row, fab, stepper, segment, check-row, sheet, state…) y pipe cents
  features/   auth, lists, members, catalog, items, checkout, profile, tabs
tools/        fake-api.mjs (backend simulado)
docs/         plan-frontend.md, backend/
assets/       fuentes de iconos y splash para @capacitor/assets
```

## 6. Pendiente y dudas

### Dudas abiertas
- **Precios a granel** (fruta, carne, pescado): el plan y `API.md` dicen que no se calculen costes con ellos hasta verificarlos, pero no se sabe cómo detectarlos con los datos del catálogo. `hasReliablePrice()` en `core/models/split.ts` devuelve siempre `true`. Hay que decidir el criterio (categoría, `referenceFormat`…) y verificarlo con una respuesta real de Mercadona.
- **Invitación al crear la lista:** se genera sola (como especifica el plan) en vez de con un botón «Invitar» y selector de validez. Por confirmar.
- **Artículos desmarcados al cerrar compra:** se quedan en la lista y no se cobran; los recurrentes desmarcados no se reprograman. Por confirmar.
- **Tarjetas de lista sin avatares:** `ListResponse` solo trae `memberCount`. Si se quieren avatares, hay que ampliar la API.

### Backend (Fases 3 y 4, aún no existen)
- Artículos, recurrentes, pedidos y saldos: los contratos `ListItem`, `Order` y `Balance` de la sección 5.9 son propuestas a confirmar al diseñar el backend.
- «Añadir ya» y el reparto de saldos (partes iguales; envío entre todos los miembros; céntimos sobrantes a los primeros) son decisiones del frontend simulado: el backend real tendrá que implementarlas o decidir otra regla.
- Notificaciones push: `POST /api/me/device-token` solo guarda el token, aún no se envían avisos. Falta integrar FCM en el frontend (F6).

### Comportamientos del backend a confirmar con peticiones reales (⚠️ de `API.md`)
El backend no estaba compilado ni probado al escribir esto.
- Login sin email verificado: hoy responde `500` con «User is disabled»; el frontend muestra la variante «Confirma tu email para entrar» y «Reenviar correo» (vuelve a llamar a `POST /api/auth/register`).
- Token de acceso caducado: `403` con cuerpo vacío en vez de `401`; el interceptor depende de esto. Conviene corregirlo en el backend y simplificar el interceptor.
- JSON mal formado, parámetro que falta o método incorrecto dan `500` en vez de `400`/`405`.
- Fechas en ISO-8601 UTC y nombres exactos de los mensajes de error.
- Un producto puede seguir devuelto aunque Mercadona ya no lo venda (la API no expone ese estado). Por eso donde el wireframe decía «Agotado», la app dice «No entra en este pedido».
- Ejecutar `./mvnw test` y levantar el backend con Docker antes de dar la F1 por cerrada.

### Diseño
- **Tema claro:** solo propuesto en tokens (crema y tomate); no está dibujado en los wireframes. Hay que revisar contrastes (objetivo 4,5:1).
- Los iconos de la barra de pestañas no están dibujados en los wireframes (se usan Ionicons).
- El botón «+» es un componente propio, no `ion-fab`, y los botones primario y de contorno son clases CSS (`mc-btn-primary`, `mc-btn-outline`, `mc-pill-button`), no componentes.
- En el detalle de lista se deja hueco a la derecha del «+» (`reserveRight`) para que su etiqueta no choque con «Cerrar compra»; ajústalo si cambias textos o anchos.
- El chevron de la tarjeta resumen de Saldos no se implementa (el MVP solo calcula saldos).

### Android / publicación
- Generar la plataforma Android (requiere Node ≥ 24) y probar en un teléfono real: áreas seguras y barra de estado (`env(safe-area-inset-*)`), teclado y `https://localhost` frente a CORS.
- Login con Google: funciona en web con Google Identity Services si rellenas `googleClientId` en el environment; en Android nativo queda para después y el botón se oculta.
- Hosting y dominio sin decidir (hoy `apiUrl` de producción es un marcador).
- Términos de uso de Mercadona para una app pública.
- Antes de abrirla al público: revisar la política de privacidad (todos los miembros ven el email de los demás).

### Calidad
- No hay pruebas unitarias ni E2E en el repositorio; se comprobó a mano el flujo completo contra `tools/fake-api.mjs` (registro, confirmación, login, listas, invitación, búsqueda, recurrentes, cierre de compra y saldos).
- Falta probar el refresco de token con expiraciones reales y la invitación con dos usuarios distintos (`/join/:code`) contra el backend real.

## Web pública y compatibilidad

Integra estos enlaces después de validar Astro en mercacount.app. El registro, el acceso, Perfil y MCP abren los artículos externos en una pestaña independiente. Conserva las páginas de www en /about, /privacy, /terms y /help/mcp mientras haya clientes antiguos o redirecciones 301 en caché. No redirijas www de vuelta al dominio raíz. La PWA, invitaciones, confirmaciones, propuestas y consentimiento siguen en www.

Tras compilar, ejecuta `node --test tools/*.test.mjs` con Chrome y Playwright. Las pruebas public-routes y mcp-ui simulan API, Google y navegación. public-offline usa el service worker real en bucle local. Para probar una actualización, indica en PREVIOUS_BUILD la ruta absoluta de la carpeta browser de la compilación anterior y ejecuta `node --test tools/public-offline.test.mjs`.
