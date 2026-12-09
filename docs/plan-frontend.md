# MercaCount — Plan del frontend

Borrador v1 · noviembre de 2026 · Autor: Frank

## 1. Objetivo

Construir el frontend de MercaCount (web, PWA y Android) sobre la API del backend. Una sola base de código Angular + Ionic, empaquetada con Capacitor. Se usará primero en casa, con la familia, y se abrirá al público cuando esté el MVP.

## 2. Decisiones tomadas

- **Stack:** Angular y Ionic en sus últimas versiones estables, con standalone components y signals. Capacitor para Android.
- **Repositorio:** separado del backend. El proyecto se crea desde cero.
- **Pruebas:** un teléfono Android real y la PWA. Hosting y dominio se deciden más adelante.
- **Login con Google en Android:** para después. Primero funciona el login con email.
- **Referencia de producto:** Tricount. Al abrir la app se ve primero la lista de listas.
- **Tono:** cercano pero limpio, con algún texto con humor. Solo español en el MVP.
- **Modo oscuro:** es el tema por defecto; el tema claro existe también.
- **Marca:** el nombre MercaCount es definitivo. Logo y colores definidos en el paquete de logo (sección 5.8).
- **Cierre de compra:** se pueden desmarcar líneas y ajustar cantidades, con los precios del catálogo.
- **Quién paga:** se elige al cerrar la compra; por defecto, quien la cierra.
- **Artículos:** personales por defecto, con un selector de miembros para compartirlos.
- **Entrega por persona:** solo vista de consulta, sin marcar como entregado.
- **Recurrentes:** se pueden editar y borrar. Pausar queda para después.

## 3. Arquitectura

### Estructura de carpetas

- `core/`: sesión, interceptores, clientes de API, guards y configuración.
- `shared/`: componentes, pipes y utilidades comunes.
- `features/`: `auth`, `lists`, `members`, `catalog`, `profile` y, más adelante, `items`, `orders`, `balances`.

### Sesión

- Un `AuthService` guarda `token` y `refreshToken`. Usa `localStorage` en web y Capacitor Preferences en nativo, detrás de una misma interfaz.
- Un interceptor añade `Authorization: Bearer` a todo `/api/**` salvo `/api/auth/**`.
- Un 403 con cuerpo vacío significa token caducado: se llama a `/api/auth/refresh` una sola vez, con una única promesa compartida, y se repite la petición original. El refresh rota, así que siempre se guarda el nuevo.
- Un 403 con texto es un permiso denegado real y se muestra como mensaje.
- Un 401 en el refresh cierra la sesión y lleva al login.

### Errores

El backend devuelve texto plano, no JSON. Un interceptor lee siempre `response.text()` y traduce los mensajes conocidos al español (por ejemplo, `User is disabled` → «Confirma tu email»). Los mensajes sin traducción se muestran con un texto genérico.

### Otras reglas

- Los importes llegan en céntimos enteros; un pipe `cents` divide entre 100 solo al mostrar.
- Rutas obligatorias por los enlaces del backend: `/confirm-email?token=` y `/join/:code`.
- Si un usuario sin sesión abre `/join/:code`, se guarda el código, se le lleva a login o registro y se acepta la invitación al volver.
- En Android, Capacitor 6 o superior sirve la app desde `https://localhost`: hay que añadirlo a `CORS_ALLOWED_ORIGINS` o fijar `androidScheme: 'http'`.
- Los tipos TypeScript parten de los del API.md y se mantienen en `core/models`.

## 4. Navegación y pantallas

Tabs inferiores en móvil: **Listas** y **Perfil**. En pantallas anchas, lista y detalle se muestran lado a lado.

1. **Login y registro:** email y contraseña con validación en el formulario (8–20 caracteres, minúscula, mayúscula, dígito y símbolo). Aviso de «revisa tu correo» tras registrarse. Botón de Google cuando toque.
2. **Confirmar email:** lee el token y llama a la API.
3. **Mis listas** (wireframe 1): pantalla de inicio, al estilo Tricount. Tarjetas con nombre y número de miembros, FAB para crear lista y enlace para unirse con código.
4. **Detalle de lista** (wireframe 2): cabecera con la lista y sus miembros. Segmentos: *Lista*, *Recurrentes*, *Pedidos*, *Saldos*.
5. **Nueva lista** (wireframe 5): nombre de la lista y creación.
6. **Lista creada e invitar** (wireframe 6): enlace y código de invitación.
7. **Miembros e invitaciones:** generar enlace o código, compartir, revocar, expulsar (solo el creador) y salir.
8. **Añadir producto** (wireframe 3): buscador con resultados paginados y hoja con cantidad, puntual o recurrente, frecuencia y miembros.
9. **Recurrentes:** artículos con su próxima aparición; editar y borrar.
10. **Cerrar compra** (wireframe 4): líneas con casilla y cantidad editable, gastos de envío, quién paga y total.
11. **Entrega por persona:** vista agrupada por miembro.
12. **Saldos** (wireframe 7) y **Perfil:** nombre visible, código postal, tema y cerrar sesión.

### Estados que condicionan todo

- **Sin código postal:** se pide antes de dejar buscar productos.
- **Catálogo en descarga (503):** pantalla «Preparando el catálogo de tu zona» con reintento cada pocos segundos.
- **Lista vacía, sin listas, sin conexión:** cada uno con su texto cercano y, cuando encaje, algo de humor. La app no tiene modo offline, así que sin internet se muestra un aviso claro.

## 5. Diseño visual y especificación de pantallas

Este apartado es la fuente de verdad para implementar el frontend sin más contexto. Los wireframes (carpeta `wireframes/` de este paquete: trece pantallas de 390×844) muestran la composición; este texto fija los valores exactos. Si ambos difieren, manda este texto, salvo en las diferencias de 5.10.

### 5.1 Principios

- **Estilo Tricount:** oscuro por defecto, tarjetas redondeadas sobre fondo liso, título grande, pestañas en segmento y botón «+» circular flotante.
- **Una acción principal por pantalla,** en naranja claro. Las secundarias van en contorno o en texto.
- **Tono cercano.** El humor vive en subtítulos, estados vacíos y avisos de éxito; nunca en errores, permisos ni dinero.
- **Mobile-first a 390 px.** A partir de 1024 px, lista y detalle se muestran en dos paneles (lista a la izquierda, 380 px).
- **Sin sombras:** la profundidad se logra con el color de superficie.

### 5.2 Tokens de color

Tema oscuro (por defecto) tomado de los wireframes. El tema claro es una propuesta derivada del paquete de logo (crema y tomate) que no está dibujada; comprueba los contrastes (objetivo 4,5:1) al implementarlo.

| Token | Oscuro | Claro | Uso |
| --- | --- | --- | --- |
| `bg` | `#141B2E` | `#FFF6EC` | Fondo de pantalla |
| `surface` | `#1F2A44` | `#FFFFFF` | Tarjetas, campos, control segmentado |
| `surface-2` | `#2C3860` | `#FBE3D3` | Fondo de tile, estados pulsados |
| `segment-active` | `#3A4A78` | `#FFE3D2` | Segmento activo |
| `divider` | `#2C3860` | `#EADFD3` | Bordes y separadores |
| `text` | `#FFF6EC` | `#1F2A44` | Texto principal |
| `text-muted` | `#A9B1C6` | `#5B6470` | Texto secundario |
| `accent` | `#FF8A65` | `#D9431B` | Acción principal, enlaces, selección |
| `on-accent` | `#1F2A44` | `#FFFFFF` | Texto sobre `accent` |
| `positive` | `#6FCF8E` | `#1E7A43` | Saldos a favor |
| `negative` | `#FF7B7B` | `#B3261E` | Saldos en contra |

**Colores de miembro** (iguales en ambos temas, texto `#1F2A44`): `#B7ECC5`, `#F6DDBE`, `#BFD3FA`, `#F4C6D7`, `#DCCBF5`, `#FFE9A8`. Se asignan por posición en la lista de miembros ordenada por `joinedAt`, en bucle. El avatar muestra la inicial de `displayName ?? email`, en mayúscula.

**Integración con Ionic 8:** tema oscuro con la clase `ion-palette-dark` en `<html>` por defecto. Mapea `--ion-background-color` a `bg`, `--ion-text-color` a `text`, `--ion-color-primary` a `accent`, `--ion-color-primary-contrast` a `on-accent`, y `--ion-card-background` e `--ion-item-background` a `surface`. En Perfil, selector de tema: Sistema, Oscuro (por defecto) y Claro, guardado en Preferences.

### 5.3 Tipografía, espacio y formas

Fuente **Nunito** (pesos 400, 600, 700 y 800), autoalojada con `@fontsource/nunito`; alternativa `system-ui, sans-serif`.

| Estilo | Tamaño / peso | Uso |
| --- | --- | --- |
| Título de pantalla | 28 / 800 (24 en Añadir y Cerrar compra, 26 en Lista creada) | Primera línea de la pantalla |
| Título de lista | 22 / 800 | Cabecera del detalle |
| Título de hoja | 17 / 700 | Nombre del producto en la hoja |
| Cuerpo | 15 / 400 | Texto general |
| Texto de fila | 15 / 700 | Nombre en tarjetas |
| Secundario | 13 / 400, `text-muted` | Subtítulos de fila |
| Etiqueta de sección | 13 / 700, mayúsculas, `text-muted` | «EN LA LISTA AHORA», «SALDOS» |
| Etiqueta de resumen | 12 / 400, `text-muted` | «Mis artículos», «Total lista» |
| Importe destacado | 18–22 / 700 | Totales y resúmenes |

- **Espacio:** padding lateral de pantalla 16 px; superior 22 px más el área segura; separación vertical entre bloques 14 px; padding de fila 12 px; tarjetas informativas 14–16 px.
- **Radios:** tarjeta 14; tile 12; segmento exterior 10 e interior 8; botón 12–14; hoja inferior 22 arriba; avatar, FAB y stepper, círculo; checkbox 7.
- **Tamaños:** tile 48; avatar 34 (en hilera, separación 4); FAB 56; botón alto 48–50; píldora 44; stepper 44; barra de pestañas 64. Ningún objetivo táctil menor de 44 px.

### 5.4 Componentes

Nombres sugeridos, un componente standalone de Angular cada uno, sobre componentes de Ionic cuando existan.

| Componente | Descripción |
| --- | --- |
| `mc-tile` | Cuadrado 48 px, radio 12, fondo `surface-2`. Contiene la imagen del producto (`object-fit: cover`) o la inicial de la lista (20 / 800, `accent`). |
| `mc-avatar` / `mc-avatar-row` | Círculo 34 px con inicial 14 / 800 sobre el color de miembro. En hilera, máximo 5 y luego «+N». Seleccionable: anillo de 2 px `accent` y marca de verificación. |
| `mc-card-row` | Tarjeta `surface`, radio 14, fila flex con separación 12 y padding 12: tile, bloque de texto (título 15 / 700 y subtítulo 13 muted), y a la derecha un importe 15 / 700 con subtítulo muted, o un chevron. |
| `mc-segment` | Sobre `ion-segment`. Fondo `surface`, radio 10, padding 3, texto 13. Activo: fondo `segment-active`, radio 8 y peso 700. Inactivo: `text-muted`. Cuatro segmentos: Lista, Recurrentes, Pedidos, Saldos. |
| `mc-fab` | Sobre `ion-fab`. Círculo 56 px `accent`, «+» 32 / 800 en `on-accent`, etiqueta 12 / 700 `accent` debajo. Centrado, a 80 px del borde inferior con barra de pestañas y a 20 px sin ella. |
| `mc-button-primary` | Fondo `accent`, texto `on-accent` 800, radio 14, alto 50, ancho completo. |
| `mc-button-outline` | Fondo transparente, borde 1,5 px `accent`, texto `accent` 800, radio 12, alto 48. |
| `mc-pill-button` | Como el contorno, radio 22 y alto 44, ancho según texto. Se usa para «Cerrar compra». |
| `mc-stepper` | Botón −, valor 18 / 700, botón +; botones circulares de 44 px con borde 1,5 px `accent`. Mínimo 1. |
| `mc-input` | Fondo `surface`, radio 12, alto 48, padding horizontal 14, texto `text`. Con foco, borde 1,5 px `accent`. |
| `mc-sheet` | Sobre `ion-modal` con breakpoints. Fondo `surface`, radio superior 22, padding 20 16, separación 12. |
| `mc-check-row` | Como `mc-card-row` con una casilla de 24 px a la izquierda (radio 7, borde 2 px `accent`; marcada: fondo `accent` y marca en `on-accent`) y un stepper compacto «− n +» a la derecha, antes del subtotal. Desmarcada: opacidad 0,5. |
| `mc-tabbar` | Dos pestañas, Listas y Perfil, con icono de Ionicons y etiqueta. Alto 64, borde superior 1 px `divider`, fondo `bg`. Activa: `accent` 700. Inactiva: `text-muted`. |

Iconos: Ionicons en trazo (outline). No se usan emojis en la app.

### 5.5 Pantallas

Cada pantalla indica su artboard del wireframe, su ruta, la composición de arriba abajo, los datos y los estados. Importes en céntimos enteros (`unitPriceCents`), formateados con `Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })`.

**1. Mis listas** — artboard `Main`, ruta `/lists` (inicio tras el login).

- Composición: logo (símbolo y wordmark, altura 34 px), subtítulo muted «Aquí empieza la compra (y las discusiones).», una `mc-card-row` por lista (tile con la inicial, nombre, subtítulo «N miembros» y chevron), enlace centrado `accent` 700 «Unirme con código», `mc-fab` «Nueva lista» y `mc-tabbar`.
- Datos: `GET /api/lists`, en el orden de la API (la más reciente primero). Tocar una tarjeta lleva a `/lists/:id`.
- «Unirme con código»: abre una hoja con un campo de código (mayúsculas, sin espacios) y el botón «Unirme». Llama a `POST /api/invitations/{code}/accept` y navega a `/lists/:id`. Error 404: «Ese código no existe»; error 400: «La invitación ha caducado o se ha revocado».
- El FAB lleva a `/lists/new`.
- Estados: cargando (tres tarjetas esqueleto); vacío («Aún no tienes listas. Crea la primera y empieza a repartir la compra.»); error con botón «Reintentar». Con artículos a cero el subtítulo puede decir «lista vacía, qué paz».

**2. Detalle de lista** — artboard `Lista`, ruta `/lists/:id` con `?tab=lista|recurrentes|pedidos|saldos`. Sin barra de pestañas.

- Barra superior: a la izquierda «‹ Listas» (`ion-back-button`, `accent` 700); a la derecha lupa (filtra los artículos por nombre) y «⋯» con el menú Miembros e invitaciones, Renombrar lista, Salir de la lista y Borrar lista (solo el creador, con confirmación).
- Cabecera centrada: tile 48, nombre 22 / 800 y `mc-avatar-row` con los miembros (`GET /api/lists/:id/members`).
- `mc-segment` con cuatro segmentos.
- Resumen en dos columnas: «Mis artículos» a la izquierda y «Total lista» a la derecha (etiqueta 12 muted, importe 18 / 700, alineado a la derecha el segundo). «Mis artículos» es la suma de la parte del usuario, con el coste de cada artículo repartido a partes iguales entre sus participantes.
- Etiqueta de sección «EN LA LISTA AHORA» y una `mc-card-row` por artículo: imagen del producto, nombre, «Añadido por X · xN», importe (cantidad por precio) y debajo, muted, «puntual» o la frecuencia («cada mes», «cada 2 semanas»).
- Abajo: `mc-fab` «Añadir producto» centrado y `mc-pill-button` «Cerrar compra» a la derecha (derecha 16, abajo 24). «Cerrar compra» se desactiva si no hay artículos.
- Tocar un artículo abre la hoja de edición (la misma de Añadir producto). Deslizar hacia la izquierda borra, con aviso «Deshacer».
- Vacío: «Tu lista está más vacía que la nevera un domingo. Añade el primer producto.»
- Los segmentos Recurrentes y Pedidos reutilizan las mismas filas (ver «Pantallas sin wireframe»).

**3. Añadir producto** — artboard `Buscar`, ruta `/lists/:id/add`.

- Composición: título 24 / 800 «Añadir producto», `mc-input` de búsqueda con lupa y marcador «Buscar en el catálogo…», y filas de resultados (imagen, nombre, formato `packaging` en muted y precio a la derecha).
- Datos: `GET /api/catalog/search?q=&page=0&size=20`, con retardo de 300 ms al escribir y `ion-infinite-scroll` para paginar. La búsqueda del backend ignora mayúsculas y acentos y busca la frase completa dentro del nombre.
- Al tocar un resultado se abre una `mc-sheet` sobre los resultados con: nombre del producto (17 / 700); fila «Cantidad» con `mc-stepper`; segmento de dos opciones «Puntual | Recurrente»; si es Recurrente, la fila «Se repite cada» con un número (1–99) y una unidad (días, semanas, meses, años), el valor resaltado en `accent` 700; fila «¿Para quién?» con `mc-avatar` seleccionables (varios; por defecto solo el usuario actual); y `mc-button-primary` «Añadir a la lista».
- Tras añadir: se cierra la hoja, aparece el aviso «Añadido: <producto>» y se permanece en la búsqueda.
- Estados: sin código postal (`400 Set your postal code first`): hoja «Antes de buscar, dinos tu código postal» con un campo de 5 dígitos que llama a `PATCH /api/me`. Catálogo en descarga (`503`): «Preparando el catálogo de tu zona» con indicador y reintento cada 5 s, más la frase «Esto tarda un poco la primera vez; ve poniendo la cafetera.» Sin resultados: «No encontramos «x». Prueba con otra palabra.»
- Los precios de productos a granel no son fiables (ver riesgos): no calcular totales con ellos hasta verificarlos.

**4. Cerrar compra** — artboard `Cerrar`, ruta `/lists/:id/checkout`.

- Composición: título 24 / 800, subtítulo muted «Desmarca lo que no ha llegado y ajusta cantidades.», una `mc-check-row` por artículo de «en la lista ahora» (todas marcadas por defecto), fila «Gastos de envío» con importe editable, tarjeta «Paga» con avatar, nombre y ▾ (selector de miembro, por defecto el usuario actual), y una barra inferior fija con «Total» (muted) e importe 22 / 700 y `mc-button-primary` «Confirmar pedido».
- Cada fila muestra el nombre, el precio unitario como subtítulo (o «No entra en este pedido» si está desmarcada), el stepper compacto y el subtotal (cantidad por precio; «—» si está desmarcada).
- Total = suma de las líneas marcadas más los gastos de envío. Se calcula en el cliente solo para mostrar; el backend recalcula al guardar.
- Reglas: las líneas desmarcadas se quedan en la lista y no se cobran; los recurrentes desmarcados no se reprograman; la cantidad mínima es 1 (para excluir, se desmarca); los importes se editan en euros y se guardan en céntimos.
- Confirmar llama a `POST /api/lists/:id/orders` (contrato en 5.9), navega a `/lists/:id?tab=pedidos` y avisa «Pedido guardado. A repartir.»

**5. Nueva lista** — artboard `Crear`, ruta `/lists/new`.

- Composición: «Cancelar» (`accent` 700) arriba a la izquierda; título 28 / 800 «Nueva lista»; subtítulo muted «Ponle un nombre que todos entiendan (nada de «Lista 1»).»; fila con tile (la inicial se actualiza al escribir) y `mc-input` con borde `accent` por tener el foco; tarjeta informativa «Tienda: Mercadona» con «Los productos y precios dependen de tu código postal.»; y `mc-button-primary` «Crear lista» abajo.
- El nombre es obligatorio y admite hasta 60 caracteres. El botón se desactiva si está vacío.
- Datos: `POST /api/lists` con `{ "name": ..., "defaultStore": "mercadona" }`; con `201` navega a `/lists/:id/invite`.

**6. Lista creada e invitar** — artboard `Invitar`, ruta `/lists/:id/invite`; también desde el menú ⋯ → «Miembros e invitaciones».

- Composición centrada: tile, título 26 / 800 «¡Lista «Casa» creada!», subtítulo muted «Ahora invita a quien comparta la compra contigo.»
- Tarjeta «Enlace de invitación»: etiqueta muted, el valor de `link` de la respuesta en 700 (con `word-break`), `mc-button-primary` «Copiar enlace» (aviso «Enlace copiado») y `mc-button-outline` «Compartir…» (plugin Share de Capacitor en nativo, Web Share API en web y, si no existe, copiar).
- Tarjeta «O dicta el código»: código de 10 caracteres en 26 / 800 con `letter-spacing` de 4 px y, debajo, «Caduca en N días y sirve para varias personas.» (N calculado desde `expiresAt`).
- Fila con avatar y «Solo tú, por ahora» (o la lista de miembros) y `mc-button-primary` «Ir a la lista».
- Datos: `POST /api/lists/:id/invitations` con `{ "validDays": 7 }` al entrar, reutilizando una invitación activa de `GET /api/lists/:id/invitations` si ya existe. Revocar se hace desde Miembros e invitaciones (`DELETE`).

**7. Saldos** — artboard `Saldos`, ruta `/lists/:id?tab=saldos`.

- Misma cabecera y segmento que el detalle, con Saldos activo.
- Tarjeta resumen: icono circular de Ionicons (`cash-outline`), texto 700 «Te deben 12,40 €», «Debes 7,10 €» o «Estás en paz», y subtítulo muted con los nombres implicados.
- Etiqueta «SALDOS» y una tarjeta por miembro: avatar, nombre 700 (con «Yo» en 12 muted para el usuario), y a la derecha el saldo 700 en `positive` con «+» o en `negative` con «−». El usuario va primero y el resto por saldo, de mayor a menor.
- Datos: `GET /api/lists/:id/balances` (contrato en 5.9). El MVP solo calcula saldos: el chevron de la tarjeta resumen del wireframe no se implementa.
- Vacío: «Aún no hay pedidos, así que nadie debe nada. Disfrútalo.»

**8. Login** — artboards `Login` y `LoginSinVerificar` (wireframes 8 y 9), ruta `/login`.

- Composición: símbolo de 72 px y wordmark centrados, título 26 / 800 «Bienvenido de nuevo», subtítulo muted «Entra para ver qué falta en la nevera.», campos Email y Contraseña (etiqueta 13 / 700 muted sobre el `mc-input`; la contraseña lleva dentro un botón de texto «Mostrar» / «Ocultar» de 13 px), `mc-button-primary` «Entrar», separador «o», `mc-button-outline` «Continuar con Google» y, abajo, «¿Primera vez? Crear cuenta» (enlace `accent` 700). El campo con foco lleva borde `accent`.
- Datos: `POST /api/auth/login` con `{ email, password }`. Guarda `token` y `refreshToken` y navega a `/lists`, o a la ruta guardada (por ejemplo `/join/:code`).
- Credenciales incorrectas (`403` con texto): aviso «Email o contraseña incorrectos» bajo el botón y campos con borde `negative`. Demasiadas peticiones (`429`): «Demasiados intentos. Espera un minuto.»
- Email sin verificar (hoy el backend responde `500` con «User is disabled»): variante `LoginSinVerificar`, con una tarjeta `surface-2` sobre los campos: «Confirma tu email para entrar», «Te enviamos un enlace al registrarte.» y el botón de texto «Reenviar correo». Reenviar es llamar de nuevo a `POST /api/auth/register` con el email y la contraseña escritos (si la cuenta sigue sin verificar, el backend reenvía el correo y sustituye la contraseña) y llevar a «Revisa tu correo».
- «Continuar con Google»: `POST /api/auth/google` con `{ token }` (ID token de Google). En la web se usa Google Identity Services; en Android nativo queda para después y el botón se oculta hasta entonces.

**9. Registro** — artboard `Registro` (wireframe 10), ruta `/register`.

- Composición: «‹ Entrar» arriba a la izquierda (`accent` 700), título 28 / 800 «Crea tu cuenta», subtítulo muted «Dos minutos y a repartir la compra.», campos Email y Contraseña, una tarjeta `surface` con las reglas de contraseña, `mc-button-primary` «Crear cuenta», separador, botón de Google y «¿Ya tienes cuenta? Entrar».
- Reglas de contraseña en vivo (texto 13): «8 a 20 caracteres», «Una minúscula y una mayúscula», «Un número», «Un símbolo (el guion bajo no cuenta)» y «Sin espacios». Cada una lleva «✓» en `positive` si se cumple o «○» en `text-muted` si no, para no depender solo del color.
- El botón se activa cuando se cumplen todas las reglas y el email tiene formato válido y entre 8 y 40 caracteres.
- Datos: `POST /api/auth/register` con `{ email, password }`. `201` lleva a `/check-email`. `409`: «Ese email ya está registrado», con enlace a «Entrar». `400`: se muestra el texto del campo, traducido.

**10. Revisa tu correo** — artboard `RevisaCorreo` (wireframe 11), ruta `/check-email` (recibe el email en el estado de navegación).

- Composición centrada: icono circular de 88 px con un sobre (trazo `accent`), título 28 / 800 «Revisa tu correo», texto «Te hemos enviado un enlace a <email en 700>. Ábrelo para activar tu cuenta.» y nota 13 muted «El enlace caduca en 24 horas. Mira también en spam (a veces se esconde).»
- Acciones abajo: `mc-button-outline` «Reenviar correo», desactivado con cuenta atrás («Reenviar correo en 30 s»); al activarse vuelve a llamar a `POST /api/auth/register` con las mismas credenciales, que se guardan solo en memoria. Debajo, botón de texto «Usar otro email» (a `/register`) y botón de texto muted «Volver a entrar» (a `/login`).

**11. Email confirmado** — artboard `ConfirmarEmail` (wireframe 12), ruta `/confirm-email?token=`.

- Al abrir la ruta llama a `GET /api/auth/confirm-email?token=`, con un indicador mientras espera.
- Éxito (`200`): icono circular con una marca en `positive`, título 28 / 800 «¡Email confirmado!», «Ya puedes entrar y crear tu primera lista.» y `mc-button-primary` «Entrar» (a `/login`).
- Error (`400`: token inexistente, ya usado o caducado), sin wireframe: misma composición con un icono de aspa en `negative`, título «Este enlace ya no vale», texto «Puede haber caducado (duran 24 horas) o ya se usó. Si ya confirmaste tu email, prueba a entrar.» y los botones «Entrar» y «Volver a registrarme».

**12. Invitación sin sesión** — artboard `Invitacion` (wireframe 13), ruta `/join/:code`.

- Composición: símbolo y wordmark, título 26 / 800 «Te han invitado a una lista», subtítulo muted «Entra o crea tu cuenta y te unimos en cuanto termines.», tarjeta con «Código de invitación» y el código en 26 / 800 con `letter-spacing` de 4 px, y abajo `mc-button-primary` «Entrar» y `mc-button-outline` «Crear cuenta».
- La API no devuelve una vista previa de la lista (el nombre solo llega al aceptar), por eso la pantalla enseña el código y no el nombre.
- Al abrir la ruta se guarda el código en Preferences. Tras iniciar sesión (o confirmar el email y entrar) se llama a `POST /api/invitations/{code}/accept`, se borra el código guardado y se navega a `/lists/:id`.
- Con la sesión ya iniciada esta pantalla no se muestra: se acepta directamente, con indicador, y los errores se traducen («Ese código no existe», «La invitación ha caducado o se ha revocado»).

**Pantallas sin wireframe** (mismo sistema visual):

- **Recurrentes:** filas como en Lista, con la frecuencia y «Próxima: <fecha>»; editar y borrar (pausar queda para después).
- **Pedidos:** una tarjeta por pedido con fecha, quién pagó y total; el detalle tiene la vista «Por persona» (secciones por miembro con sus líneas y subtotal, solo lectura).
- **Miembros e invitaciones:** miembros con quitar (solo el creador), invitaciones activas con revocar y crear otra con validez de 1 a 30 días.
- **Perfil:** nombre visible, código postal (con aviso del estado del catálogo), tema, cerrar sesión.

### 5.6 Rutas

| Ruta | Pantalla | Acceso |
| --- | --- | --- |
| `/login` | Login | Público |
| `/register` | Registro | Público |
| `/check-email` | Revisa tu correo | Público |
| `/confirm-email?token=` | Email confirmado | Público |
| `/join/:code` | Invitación | Público (guarda el código y vuelve tras el login) |
| `/lists` | Mis listas | Con sesión |
| `/lists/new` | Nueva lista | Con sesión |
| `/lists/:id` | Detalle (segmentos por `?tab=`) | Con sesión |
| `/lists/:id/invite` | Lista creada e invitar | Con sesión |
| `/lists/:id/add` | Añadir producto | Con sesión |
| `/lists/:id/checkout` | Cerrar compra | Con sesión |
| `/profile` | Perfil | Con sesión |

### 5.7 Textos, estados y accesibilidad

- Idioma es-ES, textos en un fichero de cadenas para poder traducir más adelante. Fechas cortas («16 oct»).
- Cada lista de datos tiene esqueleto de carga, estado vacío y estado de error con «Reintentar». Sin red: banner «Sin conexión. MercaCount necesita internet para funcionar.»
- Los errores del backend (texto plano) se traducen en un solo sitio; los desconocidos muestran «Algo ha ido mal. Inténtalo de nuevo.»
- Objetivos táctiles de 44 px como mínimo; botones reales con `aria-label` en los de solo icono; contraste de texto de 4,5:1.
- El estado nunca depende solo del color: los saldos llevan signo y la selección de avatar lleva marca.
- Respetar `prefers-reduced-motion` y las áreas seguras (`env(safe-area-inset-*)`).

### 5.8 Logo y recursos

El paquete `MercaCount-logo` (carpetas `svg`, `png`, `png/pwa`, `png/favicon`, `capacitor/assets`) ya está hecho y va en la carpeta `brand/` de este paquete. Colores de marca: naranja tomate `#D9431B` (acento del tema claro), azul marino `#1F2A44`, crema `#FFF6EC` y naranja claro `#FF8A65` (acento del tema oscuro).

| Archivo | Destino | Uso |
| --- | --- | --- |
| `svg/mercacount-simbolo-oscuro.svg` y `svg/mercacount-simbolo.svg` | `src/assets/brand/` | Símbolo suelto sobre fondo oscuro y claro |
| `svg/mercacount-logo-oscuro.svg` y `svg/mercacount-logo-claro.svg` | `src/assets/brand/` | Wordmark en Mis listas (altura 34 px) y en login y registro (ancho 220 px). Los wireframes lo sustituyen por símbolo y texto. |
| `png/pwa/*`, `svg/favicon.svg`, `png/favicon/favicon.ico` | `src/assets/icons/` | Manifest y `index.html`, con las rutas del LEEME del paquete |
| `capacitor/assets/*` | `./assets/` en la raíz | `npm i -D @capacitor/assets && npx capacitor-assets generate --android` (iconos, icono adaptativo y pantallas de carga) |

En el manifest: `theme_color` `#D9431B` y `background_color` `#FFF6EC`, como indica el paquete. La meta `theme-color` y la barra de estado de Capacitor siguen el tema activo (`#141B2E` en oscuro, `#FFF6EC` en claro). El wordmark ya está convertido a trazados; la UI usa Nunito aparte (5.3).

### 5.9 Contratos que aún no existen

Artículos, pedidos y saldos no tienen API (fases 3 y 4 del backend). El frontend los consume detrás de servicios propios (`ItemsApi`, `OrdersApi`, `BalancesApi`) con modelos TypeScript, y usa datos simulados hasta que existan. Formas propuestas, a confirmar al diseñar el backend:

- **ListItem:** `id`, `product` (Product), `quantity`, `kind` (`once` o `recurring`), `recurrence` (`{ every, unit }` con `unit` en `day`, `week`, `month`, `year`; nulo si es puntual), `nextAppearance`, `state` (`scheduled` o `active`), `addedBy` (id de usuario) y `participantIds`.
- **Order:** `id`, `createdAt`, `paidBy`, `shippingCents`, `totalCents` y `lines` (`productId`, `name`, `quantity`, `unitPriceCents`, `participantIds`).
- **Balance:** `userId` y `balanceCents` (positivo si le deben).

### 5.10 Diferencias con el wireframe y decisiones provisionales

- Los emojis de los wireframes se sustituyen por la imagen del producto, la inicial de la lista y un icono de Ionicons en el resumen de saldos. La API de listas no tiene campo de icono.
- Los datos de los wireframes (nombres, precios, miembros) son de ejemplo.
- Donde el wireframe dice «Agotado», la app dice «No entra en este pedido», porque el backend no conoce el stock.
- Las tarjetas de lista no llevan avatares: `ListResponse` solo trae `memberCount`. Si se quieren, hará falta ampliar la API.
- El tema claro y los iconos de la barra de pestañas no están dibujados en los wireframes.
- **Por confirmar:** si la invitación se genera sola al crear la lista (como está especificado) o con un botón «Invitar» y selector de validez; y si los artículos desmarcados se quedan en la lista (como está especificado).

### 5.11 Endpoints del backend

Resumen de lo que el frontend llama hoy (fases 0 a 2 del backend). En caso de duda manda `API.md` del repositorio del backend, que detalla cuerpos, respuestas y errores. La URL base (`http://localhost:8080` en local) va en el `environment` de Angular; todo cuelga de `/api`.

- **Autenticación:** `Authorization: Bearer <token>` en todo `/api/**` salvo `/api/auth/**`.
- **Formato:** JSON en peticiones y respuestas correctas. Los errores son texto plano: se leen con `response.text()`. Un `403` con cuerpo vacío es un token de acceso caducado (ver sección 3).
- **Datos:** ids numéricos; fechas ISO-8601 en UTC; importes en céntimos enteros; `page` empieza en 0 y `size` va de 1 a 50 (20 por defecto).
- **Límite:** 100 peticiones por minuto y por IP; al superarlo, `429` con un JSON `{ error }`.

| Zona | Endpoint | Cuerpo | Respuesta y notas |
| --- | --- | --- | --- |
| Auth | `POST /api/auth/register` | `{ email, password }` | `201` texto. `409` si el email ya está verificado. Si existe sin verificar: `201`, sustituye la contraseña y reenvía el correo. `400` por validación. |
| Auth | `GET /api/auth/confirm-email?token=` | — | `200` texto. `400` si el token no existe, ya se usó o caducó. |
| Auth | `POST /api/auth/login` | `{ email, password }` | `200` `AuthResponse`. `403` con credenciales incorrectas. Sin verificar: `500` con «User is disabled». |
| Auth | `POST /api/auth/google` | `{ token }` | `200` `AuthResponse`. `403` si el token no vale. Crea la cuenta ya verificada y sin contraseña. |
| Auth | `POST /api/auth/refresh` | `{ refreshToken }` | `200` `AuthResponse` con tokens nuevos (el anterior deja de valer). `401` si es inválido, caducado o ya usado: cerrar sesión. |
| Auth | `POST /api/auth/logout` | `{ refreshToken }` | `200` texto; no falla aunque el token ya no valga. |
| Auth | `GET /api/auth/login` | — | `200` con el email como texto si hay sesión; `403` si no. |
| Perfil | `GET /api/me` | — | `200` `Me`. |
| Perfil | `PATCH /api/me` | `{ displayName?, postalCode? }` | `200` `Me`. `displayName` de 1 a 50 caracteres; `postalCode` de 5 dígitos. Los omitidos no cambian. `400` con código inválido o sin reparto; `503` si Mercadona no responde. La primera vez que un almacén se usa lanza la descarga de su catálogo. |
| Perfil | `POST /api/me/device-token` | `{ token }` | `204`. Máximo 512 caracteres; aún no envía notificaciones. |
| Listas | `GET /api/lists` | — | `200` `ListResponse[]`, la más reciente primero. |
| Listas | `POST /api/lists` | `{ name, defaultStore? }` | `201` `ListResponse`. `name` obligatorio (hasta 60); `defaultStore` hasta 30, por defecto `mercadona`. |
| Listas | `GET /api/lists/{id}` | — | `200` `ListResponse`. `404` si no existe o no eres miembro. |
| Listas | `PATCH /api/lists/{id}` | `{ name?, defaultStore? }` | `200` `ListResponse`. Cualquier miembro puede. |
| Listas | `DELETE /api/lists/{id}` | — | `204`. Solo el creador; otro miembro recibe `403`. |
| Miembros | `GET /api/lists/{id}/members` | — | `200` `MemberResponse[]`, del más antiguo al más nuevo. |
| Miembros | `DELETE /api/lists/{id}/members/{userId}` | — | `204`. Solo el creador. `400` si es uno mismo; `404` si no es miembro. |
| Miembros | `POST /api/lists/{id}/leave` | — | `204`. Si sale el creador, la lista pasa al miembro más antiguo; si sale el último, se borra. |
| Invitaciones | `POST /api/lists/{id}/invitations` | `{ validDays? }` | `201` `InvitationResponse`. `validDays` de 1 a 30 (7 por defecto). Cualquier miembro puede. |
| Invitaciones | `GET /api/lists/{id}/invitations` | — | `200` `InvitationResponse[]` con las activas. |
| Invitaciones | `DELETE /api/lists/{id}/invitations/{invitationId}` | — | `204`; revoca. |
| Invitaciones | `POST /api/invitations/{code}/accept` | — | `200` `ListResponse`. Si ya eres miembro, también `200`. `404` si no existe; `400` si caducó o se revocó. |
| Catálogo | `GET /api/catalog/search?q=&page=&size=` | — | `200` `ProductPage`. `400` si falta el código postal; `503` mientras se descarga el catálogo del almacén. |
| Catálogo | `GET /api/catalog/products/{id}` | — | `200` `ProductResponse`. `404` si no existe o no es de tu almacén. |

Modelos TypeScript (los mismos de `API.md`):

```ts
export interface AuthResponse {
  token: string; refreshToken: string; tokenType: 'Bearer';
  expiresInMs: number; refreshExpiresInMs: number; email: string;
}
export interface Me { id: number; email: string; displayName: string | null; postalCode: string | null; emailVerified: boolean; }
export interface ShoppingList { id: number; name: string; defaultStore: string; createdBy: number; createdAt: string; memberCount: number; }
export interface Member { userId: number; email: string; displayName: string | null; joinedAt: string; }
export interface Invitation { id: number; code: string; link: string; expiresAt: string; revoked: boolean; }
export interface Product {
  id: number; externalId: string; name: string; packaging: string | null; category: string | null;
  unitPriceCents: number; referencePriceCents: number | null; referenceFormat: string | null; imageUrl: string | null;
}
export interface ProductPage { items: Product[]; page: number; size: number; total: number; }
```

El backend todavía no está compilado ni probado, así que los comportamientos marcados con ⚠️ en `API.md` (como el `500` de «User is disabled») hay que confirmarlos con peticiones reales.

## 6. Fases

| Fase | Contenido | Hecho cuando |
| --- | --- | --- |
| F0 | Proyecto Ionic/Angular desde cero, tema, estructura, entornos y cliente HTTP | Arranca en web y en Android con una pantalla vacía |
| F1 | Autenticación completa con interceptor de refresh | Te registras, verificas el email y la sesión sobrevive a la caducidad del token |
| F2 | Perfil, código postal, listas, miembros e invitaciones | Dos usuarios comparten una lista con código o enlace |
| F3 | Buscador de catálogo con estados de carga y espera | Buscas «leche» y ves el precio de tu almacén |
| F4 | Artículos y recurrentes (cuando el backend tenga su Fase 3) | Un recurrente aparece en Programados con su fecha |
| F5 | Cerrar compra, entrega por persona y saldos (backend Fase 4) | El flujo completo funciona desde el móvil |
| F6 | PWA, empaquetado Android y notificaciones push | Llega el aviso sin abrir la app |

El diseño de F4 y F5 se puede hacer en maqueta mientras el backend no tenga esas rutas.

## 7. Riesgos y pendientes

- **Backend sin compilar ni probar:** conviene ejecutar `./mvnw test` y levantarlo con Docker antes de F1, y confirmar con peticiones reales los comportamientos marcados con ⚠️ en el API.md.
- **Precios a granel:** fruta, carne y pescado pueden no tener precio por kilo fiable; no calcular costes con ellos hasta verificarlo.
- **Rutas de error del backend:** el 500 por email sin verificar y los 403 vacíos por token caducado son rarezas conocidas. Conviene corregirlas en el backend y simplificar el interceptor.
- **Marca:** Nunito, la tipografía del logo, hay que autoalojarla porque la UI también la usa; el tema claro solo está propuesto en tokens y falta dibujarlo.
- **Pendientes:** hosting y dominio, login con Google en Android, términos de uso de Mercadona para una app pública.
