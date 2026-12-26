# Guía del frontend MercaCount

Angular 22, Ionic 9 y Capacitor 9 comparten el cliente web, PWA y Android. Si tienes el espacio completo, consulta `../AGENTS.md` y `../docs/STATUS.md`. Revisa `git status -sb` y respeta los cambios previos.

## Trabajar en una funcionalidad

1. Localiza la entrada en [app.routes.ts](src/app/app.routes.ts) y la pantalla en [features](src/app/features). Sigue las convenciones existentes de componentes standalone y signals. Reutiliza shared/components cuando coincida el comportamiento.
2. En [core](src/app/core) contrasta models y api con `../mercacount-backend/API.md`. Si trabajas solo con el cliente consulta [la referencia local](docs/backend/LEEME.md). Revisa i18n/strings.ts y api-error.ts al cambiar textos o errores.
3. Para autenticación sigue guards, auth e interceptors. Prueba el retorno tras iniciar sesión desde un enlace de invitación o MCP. Evita registrar tokens o URLs sensibles.
4. Si cambia una lista, comprueba los datos tras recarga y en una segunda sesión. Verifica cantidades, recurrencia y reparto al pasar por checkout. Revisa realtime/realtime.service.ts cuando falten actualizaciones.
5. Para rutas públicas coordina [Vercel](vercel.json) y [service worker](ngsw-config.json). Mantén fuera de la navegación Angular los endpoints de descubrimiento y transporte MCP.

## Verificación

- Instala con `npm ci` y arranca con `npm start`. El cliente de desarrollo usa el host del navegador y el puerto 8080 para la API. Para pruebas simuladas usa `npm run start:api` en otra terminal con el puerto libre.
- Ejecuta `npm run build:prod`. Revisa el flujo afectado a anchura móvil y de escritorio, incluidos carga, estado vacío, error y navegación atrás.
- Para MCP sigue la sección de verificación del [README](README.md) y revisa [la prueba de interfaz](tools/mcp-ui.test.mjs). El script npm test invoca ng test, pero angular.json carece de destino test en esta revisión.

## Al cerrar

Actualiza esta guía si cambian comandos o convenciones y el README si cambia el uso. Si existe `../docs/`, actualiza las referencias compartidas afectadas y el estado verificado. Mantén secretos fuera de la documentación. Usa commits cortos de una línea y PR con título corto, descripción vacía y solo cambios solicitados. Separa los planes.
