# Fase 5 · Auditoría y preparación para producción

> Registro histórico. Consulta la [auditoría de la candidata](auditoria-rc.md) y el [control de entrega vigente](entrega-fase-6.md) para conocer el estado, las claves públicas necesarias y la reversión. No repitas las migraciones.

**Decisión recomendada — mantener la página de mantenimiento.** El panel y el sitio superaron los ensayos locales descritos aquí. La apertura al público depende de comprobar el proyecto alojado, cerrar el chat anterior, probar el acceso del propietario y verificar una copia real. Cada intervención requiere autorización previa.

Se continuó sobre los avances aprobados de las fases 3 y 4. Se conservaron el diseño, el historial, las ramas y los respaldos. Los cambios están en `fix/disponibilidad-y-seguridad`, que incluye el trabajo de `feature/autenticador-de-respaldo` y desciende de `develop`. Sin operaciones de publicación, cambios remotos, ampliación de MCP ni servicios de pago. **Costo adicional de esta fase — $0 MXN.**

## Hallazgos por severidad

| Severidad | Hallazgo, corrección y riesgo pendiente |
| --- | --- |
| Alta · pendiente | **Chat antiguo.** En la última lectura autorizada de Fase 3, ambas tablas seguían en Realtime y el rol anónimo tenía INSERT en mensajes. Posible abuso y exposición. Se probó la desactivación con reversión ante permisos o políticas residuales. Falta verificar y ejecutar en el proyecto real. |
| Alta · pendiente | **Acceso administrativo.** Antes del primer factor verificado, un administrador con `exigir_mfa=false` puede editar con contraseña. Se ensayó el alta de reemplazo con TOTP previo al permiso. Evitar una ventana de alta sin supervisión. Verificar correo, sesiones y factores alojados antes de abrir. |
| Alta · corregida en local | **Datos retirados.** Una caída podía devolver horarios, personas y contactos de la copia original. La portada conectada carga únicamente los registros vigentes. Se probó el borrado de una integrante inicial, caída, reintento y fallo parcial. |
| Media · mitigada | **Consumo y edición.** Antes se reenviaban fotos intactas. La función reutiliza las rutas de la versión autorizada, limita solicitudes de escritura y valida tamaño y tipo. Persisten descargas públicas repetidas y límites por instancia. |
| Media · parcial | **Recuperación.** Se restauraron chat, una ficha y su WebP en aislamiento. Falta la prueba con un respaldo completo del proyecto, sus configuraciones y correo externo. |
| Media · residual | **Origen compartido y sesiones.** Las aplicaciones en el mismo origen de Pages comparten almacenamiento web. Hace falta revisar el resto del origen, la vigencia real de sesiones y el cierre sin red. |
| Baja · seguimiento | **Peso del acceso.** La carga de escritorio está a unos 45 kB del presupuesto local. Medir otra vez con teléfonos y redes reales antes de agregar recursos. |

## Permisos y defensa en profundidad

En la pila local se comprobó RLS en ocho tablas. El inventario de políticas quedó en `politicas.log`. `supabase/operaciones/verificar.sql` comprueba en una transacción de solo lectura permisos peligrosos, publicación, roles, funciones y bucket. Revisar además las expresiones de cada política y cualquier objeto nuevo. Los privilegios efectivos de Auth y del resto de esquemas internos gestionados requieren contraste alojado.

| Objeto | Acceso esperado y controles revisados |
| --- | --- |
| `coberturas` y `directorio` | Lectura de publicaciones. El editor autorizado también ve borradores. REST directo sin escritura para clientes, incluso editores. La función valida sesión, versión y campos antes de usar el rol de servicio. |
| `cartelera` | Público limitado a videos publicados y eventos vigentes según la hora de Ciudad de México. Edición mediante RLS y permisos de columna. Tres videos y 60 eventos como máximo. |
| `contacto` | Una fila pública. El editor puede actualizar los campos permitidos. Sin altas ni bajas de clientes. Validación de dominios, correo y teléfonos en cliente y PostgreSQL. |
| `zh_privado.administradores` | Esquema privado, RLS, sin privilegios para el navegador. Alta individual por operador. Las funciones privilegiadas fijan la ruta de búsqueda y restringen EXECUTE. |
| `storage.objects` | Bucket privado. La política restrictiva bloquea el acceso de clientes al bucket. Lectura mediante `medios` después de aplicar RLS con la identidad solicitante y verificar versión y posición. |
| `chat_messages` y `chat_settings` | En el ensayo se conservaron filas, se retiraron permisos y políticas conocidas, se desactivó el indicador y se retiraron ambas tablas de Realtime. El estado alojado sigue por confirmar. |

**Autorización.** `es_editor` contrasta usuario individual, sesión vigente, su identificador y segundo factor. Con TOTP activado se requieren autenticación AAL2 en token y sesión y un factor verificado. Un token anterior al cierre, caducidad del registro de sesión o retirada del permiso dejó de dar acceso editorial en pruebas. No se otorga al navegador la facultad de desactivar la exigencia de MFA.

**Límites.** El rol de servicio omite RLS. La función vuelve a comprobar el permiso antes de escribir. Permanece un intervalo entre esa comprobación y la operación privilegiada. Una revocación simultánea requiere revisar las operaciones en curso. Las restricciones de archivos dependen también de mantener privado el bucket y proteger el código de la función.

## Sesiones, entradas y disponibilidad

**Sesión.** El SDK usa PKCE y `sessionStorage`. Para abrir el correo en otra pestaña guarda temporalmente el verificador PKCE en `localStorage` con vigencia lógica de una hora. Se consume al recibir el código. Si se abandona el flujo, el valor puede permanecer hasta su consumo o sustitución. El código se retira de la URL. El panel comprueba permisos al recuperar visibilidad y revisa caducidad. El SDK puede renovar la sesión. El vencimiento de un JWT no equivale a un límite de inactividad o duración absoluta.

**Cierre.** Al salir se retira el estado local. Si falla la red, la revocación remota podría quedar pendiente. Ante robo o pérdida, suspender la autorización individual desde un acceso de confianza y revocar sesiones en Auth. Un cierre local no cubre otras sesiones. El segundo autenticador permite retirar el primero confirmando con el dispositivo conservado.

**XSS, inyección y CSRF.** Se revisaron los campos de cobertura, agenda, videos, perfiles y contacto, el uso de texto DOM y las listas de campos. El SVG de temporada es constante. Las consultas usan el cliente de datos o rutas delimitadas, identificadores UUID y versiones. El navegador envía tokens explícitos. La función rechaza un origen distinto cuando está presente. CORS no sustituye el control de identidad. Se rechazaron entradas con etiquetas, enlaces de dominios incorrectos, campos extra, fechas imposibles, horarios superpuestos, versiones antiguas y operaciones sobre borradores sin permiso. Queda riesgo de enlaces de patrocinadores a sitios engañosos aun con HTTPS válido.

**Navegador.** El panel usa CSP restringida al origen y al proyecto, bloqueo de envío de formularios y verificación de ventana superior. La portada calcula huellas SHA-256 de scripts integrados al compilar. Conserva estilos en línea para efectos aprobados. Ambas usan `no-referrer`. La función responde con `nosniff` y `private, no-store`. Pages limita las cabeceras personalizadas. Una etiqueta meta no impone `frame-ancestors` ni sustituye X-Frame-Options, HSTS o políticas HTTP del proveedor. Revisar los encabezados HTTPS reales antes de abrir.

**Caídas.** Consultas públicas independientes sin caché con límite de 4.5 s. Hay reintento para directorio, contacto y coberturas. Agenda y destacados se ocultan si no llegan. El panel avisa de desconexión, límites y fallos de servicio. Ante una escritura incierta, conservar texto y comprobar la lista antes de repetirla. La radio y las secciones estáticas permanecen. Se requiere JavaScript para contenidos vivos. Se recarga al volver desde la caché de navegación. Una ficha ya abierta puede continuar visible hasta actualizar. Para retirar físicamente imágenes originales de Astro hace falta recompilar y revisar cachés y enlaces directos.

## Evidencias de validación

Los ensayos usaron datos sintéticos, PostgreSQL 17, GoTrue 2.177.0, PostgREST 13.0.7, Storage API 1.25.7 con archivos, Mailpit y Deno. Los navegadores se dirigieron a servicios de prueba. Se probó con el calendario habitual y Navidad. Ninguna solicitud negativa se dirigió al proyecto alojado.

| Prueba | Resultado |
| --- | --- |
| Tipos y compilación | Astro comprobó 64 archivos sin errores, advertencias ni indicaciones. Deno comprobó la función. Se compilaron las dos páginas en modo conectado sintético y modo independiente. |
| Unidad y regresión | 29 de 29 unitarias. 21 de 21 E2E de portada en Chromium, incluidos teclado, anclas, precarga, galería, logotipo, programación, nieve, luces y trineo. |
| API y recuperación | 79 solicitudes contadas de la batería de panel, 54 de directorio y contacto y 25 de agenda y videos. Incluyen preparación y casos válidos. Hubo otras comprobaciones de origen, cuerpo excesivo, límites, roles y restauración. Se observó HTTP 429. |
| Panel y sitio | Chromium comprobó publicación y retirada, enlace individual, fotos, horario, integrante, patrocinio, teléfonos, redes, video y agenda. Verificó reintento, servicio parcial lento, aviso sin red y ausencia de datos retirados. |
| Tres motores | Chromium, Firefox y WebKitGTK recorrieron los módulos de demo, incluidas dos fotos, vista previa, borrador, publicación, edición, bajas y contacto inválido. Se abrió Seguridad. También se verificaron acceso conectado, alta TOTP, rechazo de código incorrecto, AAL2 y salida en los tres. |
| Accesibilidad automática | axe sin infracciones detectadas en 30 combinaciones del panel de demo a 320, 390 y 1440 px. Portada independiente en dos estaciones a 390 y 1440. Otras seis comprobaciones de acceso y portada con servicio interrumpido. |
| Dependencias y secretos | `npm audit` completo y de producción dieron cero avisos conocidos. El rastreo por patrones en historial local, seguimiento actual, compilaciones y función no detectó claves privadas, tokens reconocibles ni cadenas de conexión con contraseña. |

Se reutilizó la evidencia anterior de dos dispositivos, retirada, revocación, PKCE en segunda pestaña y contraseña nueva con TOTP. Los recorridos de contenido en Firefox y WebKit usaron la demo, y Auth y REST se conectaron mediante un adaptador local. El ciclo completo de almacenamiento conectado y la sincronización pública se comprobaron en Chromium. Faltan Safari en dispositivos físicos, lectores de pantalla, gateway gestionado, correo externo, escaneo de imágenes de contenedor y validación manual de las dependencias binarias. Un escaneo por patrones no detecta todos los formatos de secreto.

## Recursos y presupuesto

**$0 MXN adicionales.** Se conservaron Astro, Pages y Supabase Free. Los límites siguientes son referencias de planificación. Las consultas a las páginas oficiales de [Supabase](https://supabase.com/docs/guides/platform/billing-on-supabase) y [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) devolvieron HTTP 403. Confirmar cuota disponible, consumo compartido y condiciones del plan en los paneles antes de autorizar la integración. No hay estimación fiable del tráfico real.

| Partida | Medición o escenario |
| --- | --- |
| Base | La última lectura de Fase 3 indicó 11 873 427 bytes. Comparar con la referencia de 500 MB. Medir tablas, índices, Auth, registros y resto del proyecto. |
| Fotos | 300 coberturas con dos fotos y 90 perfiles con una suman 690 × 180 KiB, unos 121.29 MiB frente a una referencia de 1 GB. Añadir objetos temporales y huérfanos. |
| Transferencia | Nueve imágenes al límite en 1 000 visitas suman 1.66 GB decimales y 9 000 invocaciones. A 3 000 visitas serían 4.98 GB solo en fotos frente a una referencia de 5 GB. JSON, errores, respaldos y otros usos reducen el margen. |
| Solicitudes | Tres lecturas iniciales de contenido y una al acercarse a coberturas. La galería carga de tres en tres y pide una segunda foto en el detalle. Cada foto dinámica pasa por la función. Referencia de 500 000 invocaciones al mes. |
| Pages | La portada independiente consumió 491 103 bytes locales sin comprimir. Con API caída, 385 503 en móvil y 426 337 en escritorio. El acceso usó 548 181 y 754 689. Presupuesto local de 800 000 bytes. Son mediciones locales, pendientes de Core Web Vitals reales. |

**Calidad.** El optimizador de Chromium produjo WebP de 142 864 bytes a 1280 × 720 y 29 556 a 1024 × 1024. PSNR RGB frente a la imagen reescalada de 33.9 y 44.2 dB. Dos muestras no garantizan calidad universal. El servidor decodifica VP8 y comprueba dimensiones de hasta 1440 px por lado. Se rechazaron archivos inválidos y se verificó WebP sin EXIF. Los videos siguen como identificadores de YouTube.

**Control.** Las ediciones de texto reutilizan fotos sin volver a enviarlas. La función acepta hasta 520 000 bytes por cuerpo de escritura y hasta 45 solicitudes autenticadas por editor por minuto e instancia. El límite no es global. Revisar semanalmente uso y tendencia, y a diario al superar 70 %. Al 85 % pausar altas de fotos, revisar transferencias, huérfanos y abuso. Si se prevé agotar la cuota, suspender temporalmente la entrega dinámica de imágenes con autorización y conservar la radio. Sin ampliar planes.

## Respaldo y recuperación

**Antes de tocar el proyecto.** Obtener autorización y reservar un destino cifrado existente fuera de Git, Pages y las carpetas de entrega. Limitar el acceso al operador. Crear un directorio nuevo para cada copia. Configurar `PGSERVICE` en el almacén privado libpq con validación TLS completa, sin contraseñas en comandos ni mensajes. Usar `DESTINO_PRIVADO` para el directorio de esa ejecución. Suspender ediciones y confirmar coherencia entre filas y objetos.

1. Inventariar esquemas, extensiones, permisos, políticas, publicaciones, funciones, buckets, cuentas autorizadas y ajustes de Auth, URLs y correo. Guardar por separado las configuraciones y fuentes de funciones. Exportar con una versión compatible de `pg_dump` un archivo personalizado de los esquemas propios y sus datos. Antes de la migración, si solo existe el chat, incluir `public` y cualquier esquema propio detectado. Registrar roles y dependencias sin copiar contraseñas. Verificar mediante `pg_restore --list`, sumas SHA-256 y restauración en otra base compatible. Un dump de tablas propias excluye archivos y no sustituye un respaldo administrado de Auth. Confirmar los mecanismos de exportación y recuperación disponibles en Free.
2. Ejecutar `bash supabase/operaciones/respaldo-chat.sh`. Verificar `sha256sum -c SHA256SUMS` en la carpeta generada. Restaurar `chat.dump` en una base aislada con roles compatibles, comparar cantidades, indicadores y permisos. Si hubo nuevas escrituras entre el respaldo y el cierre, conservar otra copia tras el cierre y conciliarla. Nunca reabrir automáticamente políticas antiguas.
3. Tras la integración, usar `bash supabase/operaciones/respaldo-editorial.sh` con ediciones pausadas. Exporta los datos de cinco tablas, inventario y rutas. Ejecutar `node supabase/operaciones/fotos.mjs copiar` con acceso privilegiado temporal desde el entorno privado del operador. El destino de Storage del comando está fijado al proyecto. Retirar el secreto al terminar. Proteger también el manifiesto con una suma externa de confianza. Conservar dos generaciones verificadas y repetir antes de cambios importantes.
4. Para una baja accidental, restaurar primero en aislamiento con el mismo esquema. Revisar la ficha por UUID, duplicados y dependencias. Seleccionar solo los objetos asociados. El comando de restauración de fotos procesa todo el manifiesto, requiere `RESTAURACION_AUTORIZADA=SI` y apunta al proyecto real. Reservarlo para una restauración expresamente autorizada del conjunto. Para una sola ficha, recuperar únicamente sus WebP verificados y recrear como borrador en el panel o preparar una importación selectiva revisada si debe conservarse el UUID. Confirmar con el titular antes de publicar.
5. Nunca importar en bloque sobre datos activos ni reponer administradores antiguos automáticamente. Comparar resúmenes criptográficos y comprobar de nuevo RLS, permisos, visibilidad y acceso a imágenes. Conservar la copia anterior hasta la aceptación.

**Ensayo realizado.** Restauración del chat en otra base local, exportación editorial, retirada de una cobertura de prueba, rechazo de archivo alterado y restauración de su foto dos veces sin duplicado. Se repuso la fila en una tabla de ensayo vacía y se compararon los bytes leídos. El borrador siguió inaccesible al visitante.

## Integración posterior a la autorización

1. **Comprobar el punto de partida.** Confirmar proyecto `xqakbslqwrujbiezzvqm`, plan gratuito, consumo, versión, esquemas, sesiones y migraciones existentes mediante lectura. Verificar que la producción de mantenimiento y su respaldo siguen coincidiendo. Detenerse si el estado cambió, faltan copias verificadas o se requeriría pagar. Mantener MCP de solo lectura.
2. **Cerrar altas y chat.** Con un operador autorizado, deshabilitar registro público y entradas anónimas de Auth. Conservar acceso de lectura pública RLS mediante la clave publicable. Una vez verificada la restauración, utilizar psql con `ON_ERROR_STOP=1` y `respaldo_verificado=true` para ejecutar `supabase/operaciones/desactivar-chat.sql`. Si hay divergencias, detener y revisar. Verificar ambas tablas conservadas, indicador inactivo, permisos y Realtime cerrados.
3. **Aplicar el lote revisado.** Verificar las seis huellas y que ninguna migración esté ya aplicada. En orden de `202612160001` a `202612160006`, aplicar coberturas, Storage, sesiones, cartelera, directorio y MFA. Mantener bloqueado el acceso editorial durante la transición. Cada archivo contiene su propia transacción. Para atomicidad del lote utilizar una copia revisada con los delimitadores exteriores individuales retirados como en `tests/seguridad/local.sh` y una sola transacción controlada. Registrar la versión aplicada y no ejecutar dos veces. Revisar cualquier dato previo antes de convertir fotos.
4. **Verificar infraestructura.** Ejecutar `supabase/operaciones/verificar.sql`. Comparar políticas con el inventario esperado y comprobar que solo se exponen los esquemas previstos. Confirmar bucket privado `zh-coberturas`, WebP de hasta 184 320 bytes, denegación directa y roles. Con Node 24, `npm ci` y `node scripts/codec.mjs`, generar el decodificador. Verificar con Deno y desplegar solo `medios` con la configuración revisada. La lectura pública necesita `verify_jwt=false`. Las escrituras exigen validación interna de Auth y del permiso. Probar clave publicable, gateway, origen exacto y secretos automáticos de función. Nunca enviar la clave de servicio al navegador o GitHub.
5. **Propietario.** Verificar la identidad y correo por canal independiente. Crear una cuenta individual desde Authentication. Configurar correo y contraseña, mínimo 12 caracteres, TOTP, expiración y renovación. Autorizar exactamente `https://zonahidalgo.github.io/zona-hidalgo/admin/` para recuperación, sin comodines. Comprobar envío, entrega al destinatario real, caducidad, enlace de un solo uso y PKCE. El envío integrado puede restringir destinatarios o volumen. Si no llega y no existe un remitente gratuito aprobado, detener la apertura.
6. **MFA obligatorio.** Preferir vinculación del primer TOTP en un flujo privado de Auth antes de conceder permiso, como en el ensayo de relevo. El panel normal requiere autorización para abrir Seguridad. Si se necesita alta supervisada desde el panel, acordar la ventana de acceso inicial, activar de inmediato, confirmar `exigir_mfa=true`, cerrar sesiones previas y comprobar denegación AAL1. Vincular respaldo separado. Nunca solicitar códigos al titular por chat.

## Autorización de salida y reversión

**Validación alojada pendiente.** Con permiso específico y registros de prueba acotados, verificar primero visitante, usuario sin autorización, administrador solo con contraseña y administrador con TOTP. Probar visibilidad, intento de escritura denegado, caducidad, cierre, recuperación, alta y retirada, foto privada, duplicados y reflejo de todos los módulos en el sitio. Revisar registros sin copiar datos sensibles. Comprobar que la radio funciona si se interrumpe el servicio. Revisar también cuotas, alertas, accesibilidad manual, enlaces oficiales y correo. Eliminar solo las pruebas autorizadas y comprobar huérfanos.

**Publicación independiente.** Requiere aprobación específica tras revisar la evidencia alojada. Conservar el artefacto de mantenimiento vigente con su huella. Preparar un cambio revisado y un flujo de Pages manual con permisos mínimos y entorno protegido. Inyectar solo `PUBLIC_SUPABASE_PUBLISHABLE_KEY` del proyecto. Ejecutar `npm run build:entrega` y revisar las dos rutas, recursos, CSP y contenido. La comprobación detecta la clave local de prueba, datos antiguos y archivos inesperados. No autentica por sí sola el proyecto. Publicar exclusivamente `dist/`. No fusionar el código fuente de Astro mientras Pages sirva la raíz de la rama. Verificar HTTPS, radio, YouTube, datos, temporada, consola y acceso después del cambio.

**Fallo de despliegue.** Detener escrituras y volver al último artefacto aprobado por el mismo canal, sin reescribir historial. Comprobar huellas, recursos, escucha y ausencia de panel. En local se sirvieron por HTTP los nueve archivos de mantenimiento de `d1e5b50`, después 38 archivos candidatos y de nuevo los nueve originales. Coincidieron las huellas y la ruta administrativa devolvió 404. Se ensayó el cambio de archivos local, sin intervenir GitHub Pages.

**Fallo de migración o exposición.** Antes de confirmar el lote, usar ROLLBACK. Se ensayó el lote completo y se comprobó la ausencia del esquema, tabla y bucket nuevos. Si hubo commits parciales, detener, aislar las escrituras y preservar los datos actuales. Preferir una migración correctiva probada en copia. Una reversión del frontend no revierte permisos ni datos. Si hay posible exposición, suspender la función, retirar permisos afectados, revocar sesiones y rotar secretos afectados con autorización. No restaurar permisos abiertos del chat.

**Pérdida de acceso.** Con un dispositivo restante, autenticar con él, retirar el perdido y comprobar cierre de las demás sesiones. Sin dispositivos, retirar inmediatamente la autorización individual, revocar sesiones por la vía administrativa de Auth, verificar titularidad fuera del correo afectado y registrar el incidente. Preparar una cuenta individual verificada, exigir TOTP y asignar su UUID en `zh_privado.administradores` solo tras la verificación. Se ensayó el relevo con dos cuentas sintéticas, cierre global de la sesión anterior y rechazo a la cuenta antigua, un tercero y la sesión AAL1. Sigue pendiente comprobar el canal administrativo del proveedor.

## Reproducción y trazabilidad

Usar Node 24, Docker Compose, Deno, OpenSSL y navegadores de prueba en un entorno aislado sin secretos alojados. Los ensayos de integración crean y retiran exclusivamente su propia pila efímera. Se deben ejecutar en serie porque comparten puertos locales. No usar sus artefactos para publicar.

| Acción | Comandos desde la raíz |
| --- | --- |
| Comprobaciones | `npm ci`, `npm run check`, `npm test`, `npm audit` y `npm audit --omit=dev` |
| Sitio independiente | Sin clave, `npm run build` y `npm run test:e2e`. Para repetir el ensayo de cambio de archivos, `node tests/seguridad/reversion.mjs` con la referencia local presente. |
| Panel | `npm run test:demo`, `npm run test:motores` y `node tests/demo/calidad.mjs`. Con los tres navegadores de Playwright instalados, usar `TODOS_LOS_NAVEGADORES=1` para la matriz. En esta nube también se usaron Puppeteer y WebKitWebDriver locales. |
| Integración | `npm run test:panel`, `npm run test:actualizacion`, `npm run test:directorio` y `npm run test:continuidad`. Para repetir la evidencia previa de dos factores de respaldo y correo, `npm run test:respaldo`. |
| Revisión de entrega | El ensayo conectado usa una clave local ficticia. La compilación sin clave se reserva para regresión y tiene datos estáticos. Para una futura publicación usar exclusivamente el proceso de entrega conectado aprobado. |

### Cambios conservados

- `803735a` conserva el avance anterior de segundo dispositivo y recuperación con TOTP.
- `41678e7` corrige la disponibilidad, evita datos originales de reserva en el sitio conectado y añade protección de scripts.
- `9094639` controla la edición de fotos y el volumen de operaciones.
- `2579011` prueba respaldos, recuperación y reversión.
- `9629aea` amplía la validación del panel y la calidad de imágenes.
- `c2b0847` incorpora el relevo de acceso y la comprobación de permisos y artefactos.
- `bcd7ff6` incorpora la prueba de accesibilidad y carga en una interrupción.

Este informe complementa los documentos de las fases anteriores y sustituye sus indicaciones sobre la copia original durante caídas, el número de migraciones y el empaquetado para producción. El manual del propietario está en `docs/manual-panel.md`. Los resultados locales reducen incertidumbre y dejan comprobaciones explícitas antes de la autorización definitiva.
