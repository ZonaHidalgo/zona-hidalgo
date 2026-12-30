# Zona Hidalgo Radio · Informe técnico y de seguridad de la fase 3

## Decisión de publicación

La integración funciona con servicios locales. La activación del proyecto alojado y la publicación de la versión 2.0 quedan pendientes de autorización. No se cambió GitHub Pages, el sitio de mantenimiento, la configuración remota de Supabase ni la facturación. Costo adicional generado de $0 MXN.

## Alcance comprobado

- Se conserva Astro estático en la base `/zona-hidalgo/`. El propietario usará `/zona-hidalgo/admin/` con una cuenta individual de Auth. Las fichas se administran sin acceso del propietario a GitHub, Codex ni al panel de Supabase.
- En la última verificación remota de esta fase, MCP informó `supabase_read_only_user`, transacciones de solo lectura y 11 873 427 bytes de base de datos. Solo figuraban `chat_messages` y `chat_settings` en el esquema público. No había buckets ni políticas de Storage. Se comprobaron las columnas de sesión necesarias. No se consultaron mensajes ni datos personales.
- **Riesgo remoto pendiente.** Las dos tablas del chat seguían en Realtime y el rol anónimo conservaba permiso de inserción en mensajes. La auditoría anterior identificó políticas abiertas. Descartar la interfaz de chat no revoca estas capacidades. Priorizar su cierre controlado tras comprobar una copia real.
- En el entorno aislado se ejecutaron PostgreSQL 17, Supabase Auth (GoTrue), PostgREST, Supabase Storage API con backend de archivos, la función en Deno y un buzón Mailpit. Se emularon los roles y las funciones de identidad del proyecto. El navegador redirigió las llamadas al entorno local. El gateway gestionado, correo externo, políticas efectivas de la organización y tiempos del servicio alojado no se probaron.

## Arquitectura

Las cuatro migraciones se aplican en orden, antes de abrir el acceso. La primera construye la base histórica y la lista privada de editores. La segunda sustituye el almacenamiento base64 de la fase 2 por dos referencias a objetos privados y elimina la escritura directa de coberturas. Se detiene si ya existen fotos que requieran exportación. La tercera exige una sesión existente y vigente. La cuarta habilita agenda y videos. No dejar accesible una instalación parcial. Usar una ventana controlada y verificar el resultado completo antes de conceder acceso.

El navegador reduce y recodifica los archivos antes del envío. El límite de selección es 12 MB y 32 megapíxeles por original. La función recibe hasta dos cargas WebP en base64 por JSON. El bucket privado `zh-coberturas` recibe bytes WebP de hasta 180 KiB y 1440 px de lado mayor, sin el original. PostgreSQL guarda rutas generadas por el servidor y comprueba la correspondencia de nombre, cobertura y posición.

La función `medios` permite consultas públicas de imágenes y verifica por sí misma el token de escritura. Por eso su configuración local usa `verify_jwt = false`. La lectura obtiene la ficha con RLS bajo la identidad solicitante, comprueba versión y posición y entrega la imagen con caché deshabilitada. No emite URL firmada persistente. Para modificar, verifica la identidad con Auth y consulta `es_editor` antes y después del procesamiento. La credencial privilegiada se usa en el servidor para la operación final y el bucket. Su alcance es un riesgo residual. Nunca incluir su valor en Git, registros o compilaciones.

Las fotos nuevas tienen nombres únicos. Tras confirmar la versión de la ficha se retiran los objetos anteriores vía Storage API. Si existe un error de resultado incierto, se conserva la carga para reconciliarla después. Las eliminaciones disparan otra revisión de hasta 20 objetos sin referencia y con más de 24 horas. El operador autorizado también puede invocar la acción `limpiar` de la función con su sesión de editor. Sin esas operaciones no se ejecuta limpieza periódica. No se borra directamente en las tablas internas de Storage.

El enlace individual usa `?cobertura=<uuid>#galeria`, compatible con la ruta estática de Pages. Los visitantes pueden compartir o copiar el enlace. Se valida el identificador y se conserva el enlace a YouTube. Al retirar la ficha o fallar Supabase, la radio, el canal, el contenido estático y la programación continúan disponibles. La publicación se refleja al cargar o consultar de nuevo la sección, sin recompilar y sin Realtime. Una pestaña que ya cargó el contenido no recibe cambios en vivo. Los rastreadores que no ejecutan JavaScript verán los metadatos generales. Las tarjetas sociales individuales requerirían generar HTML por publicación.

## Pruebas y evidencia

| Área | Resultado y alcance |
| --- | --- |
| Comprobación estática | Astro revisó 43 archivos sin errores, advertencias ni indicaciones. Deno comprobó la función. |
| Unitarias | 22 de 22 con Vitest. Se incluyen normalización y rechazo de enlaces y separación de versiones de foto. |
| Sitio estático | 21 de 21 en Chromium. Preloader, temporadas, enlaces, radio, programación, teclado y regresiones de interfaz. Carga local sin comprimir de 489 829 bytes en la prueba de la portada estática. |
| Auth, REST, fotos y chat | 69 solicitudes HTTP verificadas en la ejecución anterior a la interrupción. Es un recuento de solicitudes, incluidas las de preparación, no de 69 ataques. El flujo de navegador terminó también la recuperación por correo local y el cierre de una sesión revocada. |
| Agenda y destacados | 25 solicitudes de comprobación adicionales. Se probaron altas, restricciones por rol, duplicidad de versión, campos inválidos, retirada por fecha y límite de videos. El navegador publicó ambos tipos desde el modo móvil y comprobó el contenido en portada. |
| Archivos | Una imagen JPEG de prueba con EXIF se completó hasta 5 000 000 bytes. Su salida fue WebP de 140 240 bytes a 1280 × 720. La segunda fue un PNG convertido a WebP de 94 422 bytes a 660 × 700. Ambas sin EXIF según Sharp. El relleno reproduce el peso, no la complejidad de todas las cámaras. |
| Accesibilidad y anchura | axe no detectó infracciones en los perfiles WCAG ejecutados para acceso de demo, resumen, editor, agenda y videos a 320, 390 y 1440 px. Se verificó el ancho del documento. Faltan lector de pantalla, teclado físico y teléfonos reales. |
| Motores | Chromium con servicios locales y demo. Firefox ESR 153.9.0 y WebKitGTK 2.54.3 ejecutaron el flujo de coberturas en el HTML local anterior a la incorporación de agenda y videos. Ambos con dos PNG, vista previa, borrador, edición y publicación. No se ejecutó toda la matriz en esos dos motores ni se probó Safari en iOS. |
| Dependencias y secretos | npm audit completo y de producción sin vulnerabilidades conocidas reportadas. Revisión por patrones y coincidencia del secreto MCP en archivos actuales, compilación y registros seleccionados. No equivale a un análisis histórico completo, a una auditoría de imágenes Docker ni a una garantía de seguridad. |

## Controles y riesgos residuales

- RLS limita el contenido público a publicaciones. Las escrituras de coberturas por REST directo se rechazan incluso para el editor. Las operaciones de cartelera tienen políticas de edición y permisos de columnas. El registro abierto quedó deshabilitado en el entorno aislado. En el proyecto alojado aún debe verificarse.
- La lista privada por UUID, la sesión y la fecha de caducidad se comprueban desde PostgreSQL. Se rechazaron al anónimo y al usuario sin permiso, incluida la lectura de fotos de borradores. Se probaron la revocación, el rechazo de AAL1 al exigir MFA y el retorno al acceso en el navegador. TOTP es recomendable. Faltan alta, desafío, recuperación y prueba positiva de AAL2. No exigirlo al propietario antes de habilitar el flujo completo.
- El HTML administrativo está públicamente descargable por diseño de Pages. Las operaciones y los datos están protegidos en el servidor. Las sesiones usan almacenamiento de pestaña y recuperación PKCE. El verificador temporal compartido se limita a una hora al recuperarlo desde otra pestaña. Evitar código no confiable en sitios que compartan el origen. Revisar el origen HTTPS admitido por la función. Pages no permite establecer todas las cabeceras de seguridad personalizadas.
- Se validan esquemas y límites, se usa texto plano y se comprueban nombres de host e identificadores de YouTube. El identificador no garantiza existencia, propiedad o visibilidad del video. El servidor decodifica VP8 con WebAssembly y comprueba dimensiones y estructura. Se rechazaron datos inválidos, una tercera foto, campos con etiquetas y formatos ajenos. No se realizó un análisis antimalware exhaustivo. La decodificación del original puede consumir memoria en teléfonos con pocos recursos.
- Las versiones y restricciones únicas reducen conflictos y duplicados. PostgreSQL y Storage no ofrecen una transacción distribuida. Quedan riesgos de interrupción entre operaciones, ventanas de revocación concurrente y copias previamente descargadas. Mantener la reconciliación y el control de acceso. RLS no evita agotamiento de cuota por lecturas legítimas o masivas.

## Presupuesto y capacidad

El límite editorial es de 300 coberturas, 60 eventos y tres videos, incluidos borradores. Las fotos activas admiten hasta 105.47 MiB en el bucket, sin contar huérfanos ni versiones de transición. Una página de tres portadas puede transferir 540 KiB de imágenes. El detalle de dos fotos puede transferir 360 KiB. Mil lotes de tres portadas a peso máximo implican unos 527 MiB y 3000 invocaciones de lectura de imagen, además de las peticiones REST, cabeceras y el tráfico entre servicios. La función añade procesamiento y posibles consumos de tránsito que se deben medir en el proyecto.

La demo estima bytes. El panel conectado suma metadatos reales de los objetos del bucket. Avisa con 240 fichas o 800 millones de bytes en ese bucket. El segundo umbral excede el máximo normal de fotos activas y sirve ante crecimiento extraordinario. No mide toda la organización, la transferencia ni el cómputo. Revisar en Supabase Usage las cuotas Free vigentes y el consumo compartido antes de activar. No se presupone una cuota contratada fija. Sin facturación ni ampliación automática, una pausa, un exceso de uso o una restricción del plan puede impedir lecturas, envíos de correo o escrituras. Conservar la portada estática, detener nuevas altas de contenido, revisar objetos sin referencia y esperar la recuperación de la cuota si procede.

## Reproducción local

Usar Node 24, Docker Compose v2, Deno 2, curl, OpenSSL y Chromium. Las pruebas usan servicios desechables solo en localhost. Dejar libres los puertos 4322 y 15431 a 15435. No apuntar estas pruebas al proyecto real.

```sh
npm ci
export CHROMIUM_PATH=/usr/bin/chromium
node scripts/codec.mjs
deno check supabase/functions/medios/index.ts
npm run check
npm test
npm run test:panel
npm run test:actualizacion
npm run test:demo
npm run build
npm run test:e2e
npm audit
npm audit --omit=dev
```

Las dos integraciones compilan con clave sintética. Nunca publicar ese artefacto. Para grabar la prueba de actualización definir `ZH_CAPTURAS` con un directorio privado y disponer de FFmpeg compatible con Playwright. Se usaron credenciales efímeras y datos sintéticos. La demo se genera fuera de `dist/`.

## Activación futura y acciones agrupadas

1. Requiere aprobación independiente para cambios en Supabase. Comprobar proyecto, plan Free, espacio y remitente de Auth. Respaldar datos y ensayar restauración. Mantener MCP en lectura. No compartir secretos ni ejecutar migraciones mediante el token de auditoría.
2. El operador técnico debe deshabilitar nuevas altas y accesos anónimos en Authentication, mantener correo y contraseña, revisar los límites de correo y registrar la URL exacta de retorno del panel. El remitente integrado puede restringir destinatarios. Si el correo del propietario no es admitido, detener la activación y verificar una opción existente sin costo.
3. Aplicar solo las cuatro migraciones de la carpeta en orden. Comprobar roles, políticas, bucket privado y ausencia de exposición de `zh_privado`. Generar el módulo local con `node scripts/codec.mjs` antes de empaquetar `supabase/functions/medios`. Incluir el archivo generado `codec.js` en el despliegue de la función y verificar ejecución, variables internas de Supabase, CORS, rendimiento y lectura anónima bajo RLS. Mantener el secreto de servidor únicamente en el entorno gestionado de la función.
4. Verificar por un canal independiente el correo del titular. En Authentication → Users, un operador de confianza crea solo esa cuenta con una contraseña aleatoria larga generada por un gestor y nunca entregada por chat. Confirmar la titularidad del correo antes de autorizarlo. Copiar el UUID verificado de Auth a `zh_privado.administradores(usuario)` desde una sesión administrativa segura. No conceder al propietario acceso al panel técnico. El titular usa **Olvidé mi contraseña** para fijar su clave personal en el navegador que solicitó el correo. Descartar la clave temporal. Si el correo falla, suspender el acceso hasta resolverlo. Para revocar, retirar la fila y cerrar las sesiones.
5. Configurar solo `PUBLIC_SUPABASE_PUBLISHABLE_KEY` en el entorno de compilación. Probar en un origen privado autorizado y comprobar que los enlaces de recuperación regresan al panel correcto. Repetir las validaciones de autorización contra la configuración alojada antes de publicar. La publicación en GitHub Pages requiere otra autorización y debe usar únicamente el artefacto validado.

## Copias y reversión

- El chat tiene un procedimiento separado. Consultar la sección de respaldo en `docs/fase-2.md`. Guardar el dump en espacio cifrado externo, comprobar SHA-256, restaurar fuera de producción y conciliar filas y permisos. Solo entonces, con autorización específica, ejecutar el procedimiento manual de desactivación. Preservar ambas tablas y repetir la copia para cubrir los últimos mensajes. El ensayo local no constituye una copia del chat real.
- Respaldar las tablas de coberturas, cartelera y lista de administradores, las migraciones y cada objeto privado con su ruta y suma. Un dump SQL no contiene los bytes de Storage. Usar un intervalo sin ediciones, comparar el inventario y restaurar primero en otro entorno. Reprovisionar Auth, revalidar los UUID, recuperar fotos mediante la API de Storage y publicar solo tras comprobar cada referencia. Esta restauración integral aún no ha sido ensayada con el proyecto real.
- Ante un incidente, retirar permisos editoriales y volver al artefacto estático anterior. Si hay exposición de contenido, bloquear también la lectura pública y la función según el incidente. Preservar las tablas, los objetos y el historial. No reabrir el chat durante la recuperación.
