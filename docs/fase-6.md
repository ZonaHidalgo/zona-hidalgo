# Fase 6 · Integración y preproducción

**Estado — integración parcial.** El proyecto alojado se inspeccionó por MCP de solo lectura y se obtuvo una copia lógica del chat. El cierre del chat, el lote SQL, la función, el acceso con MFA y el correo se ensayaron en una pila aislada. No se aplicaron cambios al proyecto alojado. Se mantienen la página de mantenimiento, las ramas, los respaldos y la restricción de publicación.

**Decisión de salida — mantener la publicación detenida.** La revisión 7 del entorno activo permite únicamente `mcp.supabase.com` entre los dominios de Supabase. El proxy rechazó con HTTP 403 el acceso al Dashboard, la API de gestión y el endpoint del proyecto. El secreto temporal comunicado no está en la instancia ni en el borrador de este chat. El único secreto de Supabase que recibió el proceso fue el de lectura. No hubo permisos de escritura disponibles para usar o retirar aquí. Si se creó un token fuera del entorno, debe revocarse en origen. No está confirmada su revocación.

## Actualización de autorización de medios tras la integración SQL

El operador aplicó el lote 02. MCP confirmó el cierre del chat, las políticas y la restricción de MFA. La versión alojada recibió la corrección de WebP. La siguiente corrección de autorización se probó **solo en aislamiento**. La configuración vigente es `verify_jwt = true`. Mantenerla incluso si una guía de una fase anterior indica lo contrario. Las secciones posteriores conservan el inventario histórico anterior a la intervención manual.

El rechazo de Auth por falta de `sub` coincidió dos veces con el POST de prueba. La implementación anterior enviaba a Auth cualquier Bearer que no coincidiera exactamente con dos valores de entorno. Se desconoce la diferencia exacta entre las cadenas alojadas. No registrar credenciales ni intentar recuperarlas para diagnosticarlo.

- El JWT del usuario viaja en `Authorization`. El filtro local únicamente rechaza entradas incompatibles. Auth valida la identidad y la función exige que corresponda al sujeto del JWT. PostgREST usa ese mismo JWT al evaluar `es_editor()`. En la base con `segundo_factor_obligatorio`, se exige administrador autorizado, sesión vigente, AAL2 en sesión y JWT, y TOTP verificado. Se vuelve a comprobar antes de confirmar una edición. Nunca desplegar sobre una base que carezca de este control.
- La función elige internamente sus claves de servidor. Usa las entradas `default` de `SUPABASE_PUBLISHABLE_KEYS` y `SUPABASE_SECRET_KEYS` mediante `apikey`, con compatibilidad para los valores heredados si faltan esas entradas. Ninguna cabecera del visitante puede seleccionar la identidad de servicio. Las respuestas de error no incluyen tokens ni detalles de Auth.
- Comprobar en aislamiento con `ZH_INTEGRACION=1 ZH_PRUEBA_MEDIOS=1 bash tests/seguridad/local.sh`. La prueba específica de claves modernas en `tests/seguridad/codec-edge.mjs` usa respuestas simuladas sin acceso a red. La pila local valida el flujo desde la función con Auth, PostgREST y Storage reales locales, sin el gateway alojado.
- Pendiente de autorización para sustituir únicamente `index.ts`. Conservar `codec.js` ya corregido y el JWT activado. Verificar el rechazo de una clave anónima antes de Auth, el acceso con una sesión real AAL2 y la retirada de permisos. La imagen pública solicitada directamente mediante `img` no envía credenciales al gateway. Validar esta ruta por separado antes de publicar y mantener el bucket privado. Para revertir la función conservar la versión anterior de `index.ts` con el mismo `codec.js` corregido.

## Estado observado en el proyecto real

| Comprobación | Evidencia obtenida |
| --- | --- |
| Identidad y motor | Proyecto `xqakbslqwrujbiezzvqm`. Rol `supabase_read_only_user`, transacción de solo lectura. PostgreSQL 17.6. |
| Tamaño | 11 873 427 bytes al consultar, aproximadamente 11.87 MB decimales. Equivale a 2.37 % de la referencia de 500 MB. |
| Esquema público | Dos tablas, `chat_messages` y `chat_settings`. RLS activo en ambas. Cero mensajes y una configuración inactiva. |
| Auth y almacenamiento | Cero cuentas, cero buckets y cero objetos. No se infiere de ello que el registro público esté deshabilitado. |
| Exposición anterior | INSERT público con condición verdadera en mensajes. SELECT público en ambas tablas y ambas publicadas en Realtime. El indicador de inactividad no impide escribir. |
| Compatibilidad comprobada | Disponibles `auth.uid()`, `auth.jwt()`, campos necesarios de sesiones, factores y Storage, y permisos consultados del rol postgres. Sin colisiones observadas con el esquema y funciones previstos. |
| Verificación final | La fila mantuvo la misma huella. Seguían presentes la política abierta y las dos entradas de Realtime. El esquema administrativo aún no existía. |

**Costo adicional de la intervención — $0 MXN.** Se usaron los recursos existentes. No se activaron servicios, cambios de plan ni nuevas suscripciones. No fue posible consultar la factura ni el consumo agregado de la organización.

## Respaldo e integridad

**Alcance.** La lectura se hizo en una sola consulta de PostgreSQL para conservar una instantánea coherente del chat. Se exportaron los metadatos de las dos tablas, columnas, tipos, valores predeterminados, claves primarias, índices, permisos, políticas, publicación y la única fila de configuración. También se confirmó que no existían mensajes, usuarios, archivos ni buckets. No se leyeron cuerpos de mensajes. La copia no incluye configuraciones gestionadas de Auth, secretos, ajustes SMTP ni una imagen física de la instancia.

**Prueba por separado.** Se reconstruyeron los objetos del chat en PostgreSQL 17 aislado sin red. A partir de esa reconstrucción se generó un archivo PostgreSQL en formato personalizado y se restauró en otra base vacía. Se comprobó la coincidencia del UUID, la fecha y el indicador, la ausencia de mensajes, RLS en ambas tablas, las 64 entradas de privilegios, las tres políticas y las dos entradas de publicación. Los metadatos originales se conservan en el JSON por separado. La copia es lógica y el dump se generó localmente.

| Archivo | SHA-256 |
| --- | --- |
| `estado-original.json` | `6a60126c316e746b6dc7453b3400af1c0678c9bb1b3d3e2cc5084bcd5b2df0a6` |
| `chat.dump` | `b943d9a63a701a0671e26100b222da44cf3db39ed9f85174b7469129a20fbf08` |

La copia se guardó en una carpeta privada, fuera de Git. Se entrega aparte para custodia en almacenamiento cifrado. No contiene credenciales. No subirla a Pages ni incorporarla al repositorio. Las políticas históricas concedían acceso público. El archivo es para restauración en aislamiento y extracción selectiva.

**Condición para intervenir.** Antes de cualquier cambio remoto, volver a consultar el estado y exportar los ajustes gestionados que vayan a cambiar por una vía privada autorizada. Si existen mensajes nuevos, cambios de esquema o de configuración, detenerse y hacer una copia nueva con restauración comprobada. El lote comprueba bajo bloqueo que el chat sigue vacío y que la huella de configuración coincide. Los seis archivos SQL siguen coincidiendo con las huellas aprobadas en Fase 5.

**Ensayo desde el respaldo.** En otra pila desechable con GoTrue y Storage se restauró el dump del chat. El lote se ejecutó primero con ROLLBACK. Se comprobó que el esquema nuevo no quedaba instalado y que el estado anterior estaba presente. Después se confirmó el lote en esa pila. Se verificaron cierre, fila conservada, permisos, RLS, publicación, bucket y acceso con segundo factor.

## Seguridad y acceso del propietario

| Prioridad | Situación y decisión |
| --- | --- |
| Alta · real | Permisos públicos del chat confirmados. Los roles de clientes tienen incluso privilegios de tabla como TRUNCATE. No se demostró que ese privilegio sea invocable por REST. Evitar pruebas destructivas. Retirar los privilegios y Realtime en la transacción revisada. |
| Alta · pendiente | Registro público, accesos anónimos de Auth, correo, redirecciones, MFA y revocación efectiva del proyecto real siguen sin comprobar. Mantener el acceso editorial cerrado. |
| Alta · pendiente | Falta verificar las políticas definitivas, la función y el gateway reales. La función necesita lectura pública de imágenes publicadas y valida por separado los tokens de escritura. No habilitarla sin revisar origen, secretos y roles. |
| Media | Un administrador requiere ahora TOTP obligatorio en la configuración preparada. Una cuenta autorizada sin factor solo puede iniciar la vinculación. El alta depende de la seguridad del correo y de comprobar la identidad fuera de ese buzón. |
| Media | La revalidación reduce bytes pero sigue consumiendo invocaciones. El límite de escritura es por instancia. El acceso público a fotos sigue expuesto a demanda no prevista y al agotamiento de cuota. |

**Alta prevista.** El operador verifica por separado que el correo pertenece al titular. Con registro cerrado, crea únicamente esa cuenta mediante Auth, con una credencial inicial aleatoria efímera generada en memoria y nunca comunicada. Verifica el UUID y que corresponda únicamente al correo autorizado antes de incluirlo en `zh_privado.administradores` con MFA obligatorio. El propietario usará exclusivamente el panel, su buzón y el autenticador. El procedimiento de primer acceso figura en el manual.

**MFA.** Después de las seis migraciones, la configuración operativa `mfa-obligatorio.sql` fija el valor predeterminado a verdadero y prohíbe desactivarlo. La función `activacion_pendiente` comprueba la identidad y sesión propias y la ausencia de factores verificados. No da permiso editorial. Tras un enlace PKCE el titular vincula TOTP y luego establece su contraseña. En las pruebas, AAL1 no pudo modificar el contacto ni usar la función para escribir. Una segunda cuenta no pudo solicitar la activación del titular.

**Correo.** La [documentación de Supabase](https://supabase.com/docs/guides/auth/auth-smtp) indica que el SMTP incorporado restringe el envío a miembros del equipo del proyecto. Si el propietario no pertenece al equipo, comprobar un remitente SMTP previamente disponible y autorizado a costo cero. No conceder acceso al Dashboard para resolver la entrega. No se enviaron mensajes reales ni se creó la cuenta definitiva.

## Capacidad mensual y costos

Se contrastaron las cifras suministradas con documentación oficial mediante la búsqueda MCP. El acceso al panel de uso real continúa pendiente. Las cuotas de organización pueden estar compartidas. Las bolsas de transferencia se controlan independientemente.

| Recurso | Referencia Free y criterio |
| --- | --- |
| Base de datos | 500 MB por proyecto. Medir con índices, Auth y datos futuros. |
| Storage | 1 GB. Hasta 690 WebP de 180 KiB equivalen a 127.18 MB o 121.29 MiB. Añadir margen para objetos en tránsito y huérfanos. |
| Egress | 5 GB sin caché y 5 GB con caché CDN al mes. La caché privada del navegador no equivale a un acierto del CDN de Supabase. |
| Edge Functions | 500 000 invocaciones mensuales. La revalidación de una foto también cuenta. |
| Auth | 50 000 usuarios activos mensuales. Las visitas sin sesión a la portada no crean cuentas de Auth. |

**Origen de los 1.66 GB.** Nueve fotos × 180 KiB × 1 000 visitas son 1 658 880 000 bytes de imágenes de Supabase. Ese cálculo anterior excluía los archivos de Pages y el tráfico de otros proveedores. Faltaban los datos de la API, los archivos de la portada y los servicios que el visitante pueda abrir.

**Medición local.** En una carga fría, los archivos destinados a Pages sumaron 555 479 bytes en móvil y 596 313 en escritorio. Al desplazarse hasta la galería sumaron 568 437 y 621 695, respectivamente. Las tres lecturas iniciales de la API devolvieron 1 393 bytes y al consultar la galería vacía, 1 395 en total. Se miden cuerpos de respuesta sin cabeceras. Los recursos de Astro se sirven en Pages. El texto dinámico y los WebP editoriales pasan por Supabase.

**Fuentes.** [Facturación](https://supabase.com/docs/guides/platform/billing-on-supabase), [transferencia](https://supabase.com/docs/guides/platform/manage-your-usage/egress), [almacenamiento](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size), [funciones](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations) y [usuarios activos](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users).

## Proyección por proveedor

Unidades en GB decimales. Una visita comprende una sesión de lectura de portada hasta la galería. El intervalo de Pages corresponde a móvil y escritorio. Las columnas de Supabase sin caché son escenarios alternativos, no acumulables.

| Visitas | Pages | Supabase inicial | Moderado | Intensivo | CDN Supabase |
| --- | --- | --- | --- | --- | --- |
| 1 000 | 0.568–0.622 | 0.0014 | 0.225 | 1.679 | 0 |
| 5 000 | 2.842–3.108 | 0.0070 | 1.124 | 8.394 | 0 |
| 10 000 | 5.684–6.217 | 0.0140 | 2.248 | 16.789 | 0 |

- **Inicial.** Contenido semilla del ensayo, sin fotos dinámicas y con cuatro lecturas REST. El proyecto real aún no tiene estas tablas.
- **Moderado.** Dos fotos de 100 KiB y 20 000 bytes de JSON por visita. Se estiman 2 000, 10 000 y 20 000 invocaciones, respectivamente.
- **Intensivo.** Nueve fotos de 180 KiB y 20 000 bytes de JSON por visita. Serían 9 000, 45 000 y 90 000 invocaciones. La transferencia sin caché se agotaría cerca de 2 978 visitas antes de considerar otros usos.
- **CDN.** Se presupuestan cero aciertos del CDN compartido. Se imputa al tráfico sin caché todo el contenido devuelto por la función. Separar la medición real del proveedor, incluidos posibles tramos internos, de los bytes que recibe el navegador. Las estimaciones excluyen reintentos, ediciones, preflight, otras páginas, copias y tráfico ajeno. No garantizan que se pueda servir un volumen determinado.
- **Externos.** Radio, redes y YouTube son enlaces. No se cargan reproductores, videos ni iframes automáticamente. No hubo tráfico externo en los ensayos. En producción CounterAPI puede realizar una consulta por carga. La emisión y reproducción posterior a un clic pertenecen a cada proveedor y no se estiman como consumo de Supabase o Pages.

**Medidas aplicadas.** Carga de fotos dinámicas a 160 px del área visible, una imagen por tarjeta y hasta dos al abrir el detalle. Paginación por fecha e ID, tres fichas y una fila de anticipación, sin consulta de conteo. Se redujeron campos y se mantiene la carga de la galería bajo demanda. Los borradores y errores conservan `no-store`. Solo se revalida el WebP público tras comprobar RLS, publicación, versión y posición. Si coincide ETag, la respuesta 304 evita descargar la foto de Storage. Un registro retirado responde 404.

**Operación.** Revisar por proveedor y producto semanalmente y a diario al 70 %. Al 85 % pausar altas de fotos y comprobar consumo y abuso. Para 10 000 visitas, dos fotos de 100 KiB mantienen margen en el modelo. Nueve fotos máximas en cada visita superan el límite. No activar cambios de plan automáticos.

## Evidencias, alcance y reproducción

| Prueba | Resultado y límite |
| --- | --- |
| Proyecto real | Lecturas MCP, metadatos de permisos, inventario de tablas, cuentas y objetos, huellas y consulta final. Ningún intento de escritura alojado. |
| PostgreSQL aislado | Restauración del respaldo lógico, ensayo con rollback y aplicación transaccional con verificación de políticas, chat y Storage. |
| Primer acceso | Mailpit, GoTrue y PostgREST locales. Enlace PKCE en otra pestaña, TOTP antes de la contraseña, nueva entrada AAL2 y salida en pantalla de 390 px. |
| Seguridad y fotos | La batería del panel contó 79 solicitudes HTTP, incluidas operaciones de preparación. Revalidación 200, 304 sin cuerpo y 404 tras retirada. Sin caché en borrador. Recuperación de contraseña y cierre con sesión revocada en local. |
| Portada | Seis filas de igual fecha en dos lecturas. La inserción intermedia no desplazó la página siguiente. Al desplazarse se solicitaron dos imágenes de prueba, una de galería y una de patrocinio. Ninguna se pidió al inicio. |
| Calidad | 29 pruebas unitarias. Verificación Astro y Deno sin errores. La demo pasó las 30 combinaciones de revisión automática de accesibilidad y ancho. La vista conectada local cargó acceso, programación, YouTube y recuperación a 390 y 1440 px. |

Las pruebas anteriores de Fase 5 siguen documentadas en `docs/fase-5.md`. No se atribuyen a esta intervención las pruebas de navegadores y segundo dispositivo ya realizadas. Quedan pendientes los controles efectivos alojados, el correo real, la recuperación de ambos factores y el comportamiento en dispositivos físicos.

**Reproducción aislada.** Usar Node 24, Docker Compose, Deno y Chromium, sin credenciales reales. Ejecutar en serie `npm run test:panel` y `npm run test:integracion`. Para la prueba con la copia específica se usaron la ruta privada de la copia verificada y la huella de la fila. La ejecución ordinaria utiliza una estructura de prueba. `node scripts/capacidad.mjs` genera el CSV. La vista se inicia con `npm run preview:aislada` y se comprueba con `node tests/seguridad/carga-diferida.mjs`. El servicio de vista se limita al escritorio local durante una hora, sin reinicio automático, sin credenciales del proyecto y sin exposición pública.

## Procedimiento pendiente y reversión

**Decisión posterior a la revisión inicial.** Se eligió la integración manual sin token de escritura. MCP permanece en modo de lectura. El operador usa los archivos generados para SQL Editor según la [guía de ejecución y contingencia](../supabase/operaciones/panel/LEEME.txt). No ejecutar por separado las migraciones ni las plantillas del generador. El estado alojado solo se confirmará después de la intervención manual.

Con la huella validada de la copia en `ZH_HUELLA_AJUSTES`, generar fuera de Git con `node supabase/operaciones/panel/generar.mjs /ruta/privada/vacia`. El generador no se conecta al proyecto. Para probar la reversión ante errores, el alta y la pausa sobre una pila efímera usar `ZH_INTEGRACION=1 ZH_PANEL_SQL=1 bash tests/seguridad/local.sh`.

1. **Base y acceso.** Seguir la guía hasta la comprobación posterior al archivo 02. Conservar la fila resultante y contrastarla por MCP antes de continuar.
2. **Storage y función.** Verificar `zh-coberturas` privado, tipo WebP y máximo de 184 320 bytes. Generar el decodificador con `node scripts/codec.mjs`, revisar Deno y desplegar únicamente `medios`. Comprobar que no se expone la clave de servicio. El gateway, los orígenes y el dominio de redirección de preproducción deben probarse antes de activar a la persona propietaria.
3. **Verificar el acceso.** Crear la cuenta individual verificada. Probar el envío al destinatario autorizado, la activación, el respaldo TOTP y recuperación. Verificar permisos efectivos de visitante, cuenta ajena, AAL1, AAL2 y sesión revocada. Usar registros de ensayo separados. Comprobar que las ediciones se reflejan en el sitio y los borradores y objetos privados siguen protegidos. Revocar permisos temporales y comprobar la retirada.

## Revisión privada con JWT activo

**Lectura real confirmada por el operador.** La vista privada mostró «Lectura de Supabase comprobada en esta pestaña» al consultar el contacto público. El operador pulsó «Ver sitio público» y abrió la portada correctamente. Quedan sin acreditar el acceso administrativo real y la entrega de una foto publicada por el gateway de `medios`. No repetir la lectura. Antes del alta del titular, comprobar en el Dashboard los ajustes de registro, acceso anónimo, correo y TOTP sin guardar cambios.

Ejecutar `node scripts/previa/compilar.mjs` y `node dist-privada/scripts/previa/servidor.mjs` en Node 24. La compilación de revisión queda fuera de `dist/`. Abrir `http://127.0.0.1:3000/` en la misma máquina. En Cloud, iniciar Node con `--use-env-proxy` cuando sea necesario.

Para HTTP Previews en el puerto 3000, usar la URL HTTPS autenticada que indique Cloud para esta instancia. Pasar su nombre de host exacto (sin esquema, ruta ni barra final) en `CODEX_PREVIEW_HOST` al iniciar el servidor de revisión con Node. Solo en este modo escucha en todas las interfaces. La vista pertenece al titular del entorno Cloud. No compartir su sesión. Si el titular del panel es otra persona sin acceso a la vista, posponer el alta.

En Supabase, la redirección temporal corresponde exactamente al origen HTTPS de la vista seguido de `/zona-hidalgo/admin/`. Evitar comodines y retirar la entrada al cerrar la revisión o sustituir la instancia. Iniciar la recuperación en el panel conectado y abrir el correo en el mismo perfil del navegador. El regreso desde otro sitio solo admite navegación de documento hacia las dos entradas de la vista.

El inicio comprueba una lectura real de contacto con la clave publicable. Las claves públicas se conservan en la pestaña. Solo durante la recuperación de la vista privada se copia también la clave publicable junto al verificador PKCE para la nueva pestaña. El panel consume esa copia al volver y la ignora pasada una hora. Olvidar claves también elimina la solicitud pendiente. La clave legacy anon se comprueba localmente por formato, proyecto, rol y caducidad. Solo el gateway puede confirmar la firma cuando se solicite una foto. La portada de Pages consulta `medios` directamente. El servidor de revisión reenvía únicamente GET de fotografías con claves públicas al mismo destino fijo, sin sesión de editor ni cookies. No admite escrituras ni borradores. Las rutas administrativas conservan su conexión directa a Supabase. Las operaciones administrativas de medios desde otro origen quedan sujetas a CORS. Reservar las ediciones para la demo.

El HTML portátil consulta datos públicos con la clave publicable y permite explorar la demo local. No incluye el acceso real a Auth ni recupera fotografías de Storage desde el origen de archivo. No distribuir la revisión como una entrega de producción.

## Publicación posterior y criterios de parada

**Todavía sin autorización de publicación.** Mantener el origen de Pages y la página de mantenimiento. Para la inspección privada hay que verificar la vista conectada al proyecto alojado, el envío de correo y las políticas. No publicar para solucionar una limitación de la vista previa.

**Salida.** Tras aprobación independiente, preservar el artefacto de mantenimiento vigente y comprobar sus huellas. Preparar un PR revisado y GitHub Actions con permisos mínimos, aprobación manual y generación mediante `npm run build:entrega` con las claves públicas del proyecto `PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `PUBLIC_SUPABASE_ANON_KEY` (legacy anon), sin `PUBLIC_VISTA_PRIVADA`. Revisar CSP, enlaces, radio, YouTube, secciones dinámicas, recursos y acceso. Publicar exclusivamente `dist/` por Pages cuando se apruebe. Nunca usar el artefacto de pruebas ni publicar la raíz de Astro como sitio estático.

**Detención y recuperación.** Si falla una copia, compatibilidad, migración o verificación de seguridad, detener y conservar evidencias. Antes de confirmar SQL, revertir la transacción completa. Tras un commit, suspender escrituras, aislar la función y usar una corrección revisada sobre copia. No restaurar automáticamente permisos públicos del chat ni volcar tablas sobre datos vigentes. Ante un incidente de acceso, suspender la autorización individual, revocar sesiones, verificar identidad por otra vía y revisar el segundo factor. Para problemas de frontend, volver al artefacto verificado de mantenimiento y confirmar sus rutas y la ausencia del panel público. El cambio de artefacto no revierte permisos de Supabase.

**Trazabilidad.** La rama local `chore/integracion-supabase-preproduccion` conserva el punto de partida `66e0d38`. Los commits `4ea82fb`, `cc5e145` y `f72d8d4` registran la gestión de fotos y paginación, el alta con MFA obligatorio, la transacción y la vista local con mediciones. El archivo de evidencias incluye el listado completo de cambios de esta fase. La copia de datos se entrega por separado.
