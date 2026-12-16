# Fase 2 · Primera entrega de administración

> Registro histórico. La fase 3 sustituye las imágenes en PostgreSQL por Storage privado. Para pruebas, seguridad y activación consultar la [guía vigente](fase-3.md).

## Alcance y límites

Astro genera la portada estática y `/zona-hidalgo/admin/`. El panel es un cliente TypeScript. Supabase Auth gestiona contraseñas y PostgREST aplica permisos de PostgreSQL. La configuración apunta solo a `xqakbslqwrujbiezzvqm`. Sin clave pública la portada conserva sus contenidos y el panel queda inactivo. La demo se genera por separado y nunca se incluye en `dist/`.

Esta entrega implementa acceso, recuperación, resumen y operaciones de coberturas. La consulta de programación, equipo, canal de YouTube y contacto reutiliza los datos estáticos existentes. La edición de esos módulos, selección de videos destacados, agenda y patrocinadores están pendientes. El chat se descarta y se conserva el historial.

## Probar sin tocar Supabase

Usar Linux con Docker Compose v2, Node 24, npm 11, OpenSSL, curl y Chromium. Si Playwright no instaló su propio navegador, exportar `CHROMIUM_PATH=/usr/bin/chromium`. Verificar que estén libres los puertos locales 15431 a 15433 y 4322. Ejecutar en la raíz del proyecto.

```sh
npm ci
npm run check
npm test
npm run test:seguridad
npm run test:panel
npm run test:demo
npm run build
npm run test:e2e
npm audit
npm audit --omit=dev
```

- `test:seguridad` crea una red y contenedores temporales con PostgreSQL 17, GoTrue, PostgREST y Mailpit. Emula las funciones de identidad de Supabase y privilegios amplios de origen. Genera credenciales efímeras, dos usuarios sintéticos y respaldo local, verifica la restauración y el bloqueo del chat. Las pruebas directas incluyen cuenta sin permiso, ausencia de registro libre, fotos y borradores, CRUD, edición concurrente y cupo. Al terminar retira solo este entorno efímero.
- `test:panel` incluye lo anterior. Compila con un valor público ficticio y Playwright redirige las solicitudes a los servicios locales. Intercepta los destinos externos, abre el enlace del buzón de pruebas, cambia la contraseña, prueba la galería y simula una caída. No usar esa compilación como artefacto de publicación. Volver a compilar con el entorno previsto.
- `npm run demo` genera por defecto `/tmp/Zona-Hidalgo-Panel.html`. `test:demo` sirve sus bytes desde una ruta interceptada. Mide desbordamiento horizontal, analiza WCAG con axe y prueba el ciclo de edición en Chromium. Los datos de ejemplo, el acceso de demostración y el almacenamiento local de fichas viven en `tests/demo`. Se requiere comprobación humana adicional con lectores de pantalla y pruebas en dispositivos físicos.
- Las pruebas locales no incluyen el gateway alojado, sus límites, el proveedor de correo de Supabase, su filtrado de red ni las cabeceras de GitHub Pages.

## Decisiones y consumo

1. Una sola fila por cobertura. Los campos de imagen son dos WebP simples codificados en base64. La actualización es atómica. RLS cubre texto e imágenes, incluida la retirada de una publicación. No se crean buckets, URLs firmadas, permisos en Storage, contenedores de producción ni funciones de pago. Esta elección sacrifica espacio y caché de imágenes por simplicidad de control de acceso y restauración.
2. El cliente lee JPG, PNG o WebP, reduce a un máximo de 1440 px, recodifica, elimina metadatos, comprueba el peso y descarta el archivo original. El límite inicial de 12 MB y 32 megapíxeles es una protección del navegador. PostgreSQL solo acepta como máximo dos campos de 180 KiB decodificados cada uno. Verifica estructura RIFF, VP8, tamaños y dimensiones. Estas comprobaciones no son una decodificación exhaustiva de cada bloque de la imagen. Los datos solo se asignan a imágenes de tipo WebP. Nunca se interpretan como HTML o SVG.
3. El cupo único de 1 a 300 se aplica en el servidor. A máxima ocupación hay hasta 105.47 MiB de WebP, 140.63 MiB en base64 antes de compresión interna y sin contar textos, índices, versiones anteriores, Auth, chat y otros datos. Es un techo de diseño, no una medición de espacio libre. Comprobar uso real, crecimiento y cuota en Supabase antes de habilitar el panel. La lista administrativa excluye las fotos. Una vista de tres portadas recibe hasta 720 KiB en base64 y una ficha individual hasta 480 KiB, más JSON y cabeceras, antes de compresión HTTP. Mil lotes completos representan unos 703 MiB solo en imágenes codificadas.
4. La portada pide el primer lote cerca de la galería. Se solicita la segunda foto solo en el detalle. No hay sondeo ni Realtime. El consumo depende de las visitas y de consultas directas. RLS no es un limitador de tráfico. Revisar el uso de base de datos y egreso en el plan Free, especialmente al alcanzar el 70 % de la cuota vigente. Si hay presión de uso, retirar la clave de la compilación para volver a la portada estática y revocar lectura pública de coberturas si continúa el consumo directo. Nunca cambiar de plan automáticamente.
5. El enlace `?cobertura=<uuid>#galeria` usa la ruta ya existente de Pages. Funciona sin reescrituras de servidor y exige JavaScript. Las tarjetas sociales y el canonical son los de la portada. Para SEO individual se requiere una futura generación estática exclusivamente de publicaciones y reconstrucción ante cambios. No incluir borradores ni tokens en archivos generados.

## Seguridad

- La credencial de administración del proyecto y el token MCP quedan fuera del cliente. La única variable pública admitida por la integración es `PUBLIC_SUPABASE_PUBLISHABLE_KEY` en formato `sb_publishable_…`. La compilación rechaza otros formatos. Nunca poner secretos en variables públicas ni enviar claves por chat.
- Las sesiones del editor usan almacenamiento de sesión por pestaña. El verificador temporal de PKCE se comparte en el mismo origen para abrir el correo en otra pestaña y se retira al canjear el código. No usar equipos compartidos. El panel usa CSP restrictiva, evita marcos en su inicialización y omite el referrer. GitHub Pages no permite configurar desde HTML todas las cabeceras de seguridad, como frame-ancestors. Revisar los demás sitios y scripts que compartan el origen antes de habilitar el acceso.
- La función `public.es_editor()` consulta exclusivamente el UUID de Auth en una lista privada, fija el search path y limita EXECUTE. No se otorgan permisos para alterar esa lista, truncar ni fijar identificadores, cupos o versiones desde la API. La RLS de lectura pública permite únicamente fichas publicadas. Usar el identificador de versión evita sobrescrituras accidentales desde el panel. Los formularios manejan texto plano y convierten URLs válidas de YouTube a identificadores.
- Se recomienda TOTP para el propietario. La política puede exigir AAL2 por cuenta y se probó que rechaza una sesión AAL1 cuando se exige MFA. Falta implementar enrolamiento, reto, recuperación y prueba positiva de AAL2. Mantener esa opción desactivada hasta completar el flujo para no bloquear al titular.

## Activación futura agrupada

Estas operaciones requieren autorización y un operador con permisos en el proyecto. El MCP permanece en solo lectura. No ejecutar durante la revisión de la demo.

1. Comprobar plan Free, espacio, egreso y recuperación de respaldos. En Authentication → Sign In / Providers desactivar el alta de usuarios nuevos y el inicio anónimo. Conservar correo y contraseña. En URL Configuration registrar la URL HTTPS exacta del panel bajo la base de Pages, sin comodines. Revisar caducidad de enlaces, límites de solicitudes y entrega al correo del propietario. El remitente integrado tiene restricciones de destinatarios y volumen. Si no entrega al propietario, detener la activación y evaluar una opción gratuita ya disponible.
2. Tras el respaldo, aplicar una sola vez la migración versionada de `supabase/migrations/` en el proyecto comprobado. No ejecutar `supabase/operaciones` como parte de las migraciones. Comprobar que el esquema privado no esté expuesto por la API y revisar permisos efectivos de las tablas y funciones. No conceder escritura a MCP.
3. Crear la cuenta individual mediante Authentication → Users y verificar su titularidad. El operador añade únicamente su UUID verificado a `zh_privado.administradores(usuario)` desde una sesión administrativa. Para retirar el acceso, retirar la fila y cerrar las sesiones. El titular debe establecer su propia contraseña. Comprobar la recuperación real antes de depender del panel.
4. Configurar únicamente la clave publicable en el entorno de compilación. Probar fuera de producción la cuenta autorizada, una segunda cuenta sin permisos, la lectura anónima, la retirada de una ficha y el acceso a los enlaces. Repetir la auditoría de privilegios y el control del artefacto. La publicación de la versión 2.0 completa necesita una autorización independiente. Publicar exclusivamente `dist/` cuando corresponda.

## Respaldo, retirada del chat y recuperación

- Antes de cambios, usar pg_dump compatible con el servidor mediante un servicio libpq privado, TLS verificado y credenciales fuera del repositorio. Guardar copias cifradas en espacio existente de acceso restringido. Para las tablas de chat, indicar ese servicio en `PGSERVICE`, un directorio cifrado fuera del repositorio en `DESTINO_PRIVADO` y ejecutar `bash supabase/operaciones/respaldo-chat.sh`. El script genera un archivo custom, inventario, lista de publicaciones y sumas SHA-256. El cifrado depende del volumen de destino.
- Validar las sumas y restaurar el dump en una base desechable con roles compatibles mediante `pg_restore -e -d copia chat.dump`. Comparar filas, fechas, estructura, permisos y políticas. Documentar el resultado. Si falla, detenerse. La restauración del chat no reactiva Realtime automáticamente.
- Solo tras autorización específica y restauración comprobada, usar psql con `-v respaldo_verificado=true -f supabase/operaciones/desactivar-chat.sql`. El procedimiento bloquea ambas tablas sin esperar, revoca permisos, retira políticas permisivas y Realtime, apaga la configuración y conserva filas y tablas. Si hay conflicto se revierte la transacción. Repetir el respaldo tras el cierre para capturar envíos de última hora. Verificar denegaciones por API y comparar el inventario. No reabrir el chat al recuperar el sitio.
- Para coberturas realizar copias periódicas y antes de migraciones mediante pg_dump en formato custom de `public.coberturas`, `zh_privado` y la definición de `public.es_editor()` incluida en la migración. Preservar los archivos SQL versionados y el procedimiento de reprovisión de propietarios. Restaurar primero en un entorno aislado con Auth, comprobar los UUID y revalidar la lista de editores. Al recuperar fichas eliminadas preferir importar solo las filas verificadas en una transacción, como borradores y sin fijar cupo, tras revisar conflictos. Comprobar fotos, RLS y acceso antes de republicar.
- Si falla la integración, volver al artefacto estático anterior y retirar permisos de escritura de coberturas hasta diagnosticar. No borrar tablas ni reescribir el historial. La copia por tabla no constituye un respaldo completo de Auth ni del proyecto.
