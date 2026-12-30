# Auditoría de la candidata de Zona Hidalgo 2.0

Revisión del 18 y 19 de diciembre de 2026 UTC. Base de distribución `ed5720a`. El mantenimiento estable es `d4341db7f53ccf7a90a2e57972f3dab3568310bf`. **Salida pendiente de autorización y pruebas reales.** El coste adicional de esta intervención fue de $0 MXN. No se modificaron el alojamiento, los usuarios ni las políticas de Supabase.

## Hallazgos y prioridad

| Gravedad | Evidencia y efecto | Tratamiento |
| --- | --- | --- |
| Crítica | Ningún compromiso confirmado ni acceso editorial anónimo reproducido en el alcance evaluado | Mantener la autorización de salida cerrada hasta verificar los servicios reales |
| Alta en el componente | Node 24.18.0 de desarrollo y entrega precede a parches de HTTPS y HTTP/2. La web estática no ejecuta ese servidor | Node 24.24.0 en CI, entrega, pruebas y asistente portable. Queda actualizar la instalación de uso general |
| Alta potencial | La API de GitHub indicó main sin protección. Un escritor podría cambiar código servido o el propio flujo | Antes de salir, proteger main, revisiones, entorno, cuentas y permisos. Ningún ajuste remoto aplicado |
| Media | Acciones referenciadas por etiqueta móvil, imágenes de prueba por etiqueta y scripts de instalación habilitados | SHA completo en cuatro acciones, cinco imágenes por digest, hooks deshabilitados, sin caché compartida de PR |
| Media | Se podía consumir la respuesta WebP completa antes de medirla si faltaba la longitud. La edición duplicaba lógica y admitía un prefijo MIME ambiguo | Lectura acotada a 184 320 bytes por respuesta con cancelación, tipo exacto y sin redirección. Edición sin caché ni cookies |
| Media | Revocación durante una escritura privilegiada, sesión renovable, agotamiento de cuota, correo personal y recuperación de ambos factores | Verificar vigencia en cada operación y revisar las que estén en curso al revocar. Validar revocación, segundo autenticador, recuperación y cuotas alojadas |
| Media | El mismo origen de GitHub Pages puede alojar otros proyectos con acceso al almacenamiento web. Pages restringe cabeceras configurables | Revisar todo el origen antes de alojar el panel. CSP, PKCE, no-referrer y bloqueo de marcos en la aplicación no reemplazan una política HTTP de aislamiento |
| Baja | El verificador PKCE vencido podía permanecer tras cerrar la pestaña. El control de dist omitía estilos y rutas de Windows | Limpiar al volver al panel, validar rutas normalizadas, CSP y metadatos de admin, ampliar detección de secretos y probar un marcador sintético |
| Informativa | La carga de un detalle depende de JavaScript, las tarjetas sociales generales se comparten y los recursos públicos pueden ser copiados | Mantener enlaces por ID y marcar retirados. No garantizar retirada de copias externas. Límite de portafolio sujeto al permiso del titular |

## Cadena de suministro y repositorio

Se inspeccionaron inicialmente 160 commits, 500 objetos de archivo y una etiqueta anotada alcanzables desde las referencias locales, incluida la historia de las 11 ramas remotas. Se revisaron referencias a credenciales, archivos sensibles, llamadas de procesos, scripts, acciones y versiones históricas. Dos coincidencias de la palabra clave en temporadas.js eran el identificador de una preferencia del navegador. No hay evidencia en esas comprobaciones de filtración privada o alteración maliciosa. No prueban la integridad de máquinas, copias privadas, credenciales fuera del repositorio o referencias eliminadas. Los datos de contacto previamente publicados son contenido editorial.

Git fsck no informó errores. El historial público de ejecuciones incluye fallos de CI de develop en 9d4898a, fc65864 y 857b636 seguidos por resultados satisfactorios en b47971e y 3d73f3f. Un fallo por sí solo no acredita compromiso. No se consultaron valores secretos ni se ejecutaron flujos remotos. La API pública mostró el repositorio público, Pages activo, main sin protección y ningún ruleset devuelto.

### Avisos oficiales contrastados

Fechas de publicación de avisos, distintas de una posible ventana de exposición. Se contrastaron manifiestos y acciones del repositorio. No se auditaron todas las herramientas globales de cada colaborador.

| Fecha | Fuente y alcance | Aplicabilidad |
| --- | --- | --- |
| 2025-03-15 | [tj-actions/changed-files](https://github.com/advisories/GHSA-mrrh-fwg8-r2c3) hasta 45.0.7, exposición en logs | Ausente |
| 2026-03-24 | [Trivy](https://github.com/advisories/GHSA-69fq-xp46-6x23) 0.69.4, trivy-action anterior a 0.35.0 y setup-trivy anterior a 0.2.6 | Ausentes |
| 2026-03-31 | [Axios malicioso](https://github.com/advisories/GHSA-fw8c-xr5c-95f9) 1.14.1 y 0.30.4 | Ausente |
| 2026-11-11 y 2026-12-09 | [Node 24.22.3](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases) y [24.24.0](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases), incluidas CVE-2026-123864 y CVE-2026-143941 | Versión local anterior a los parches. Sin indicios de explotación |
| 2026-12-07 | [GitHub gh-aw](https://github.com/advisories/GHSA-6qjx-fg8m-w7mf) desde 0.64.3 hasta antes de 1.4.6, ejecución de hooks al mantener caché | Flujo ausente |
| 2026-12-15 | [semver](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) rama 7 anterior a 7.8.6, rama 6 anterior a 6.3.2 y versiones anteriores a 5.7.3 | Fijado en 7.8.6 |
| 2026-12-16 | [Vite](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) desarrollo expuesto, entre otras ramas 8.3.0 a 8.3.6 | Vite 8.4.4 fuera de los intervalos. Mantener el servidor en loopback |
| 2026-12-18 | [Plumber](https://github.com/advisories/GHSA-w2xj-4v44-6rqr) hasta 0.3.86 en flujos con entradas externas y [udclient](https://github.com/advisories/GHSA-4hcp-53vx-xh2v) 7.0.5 y 7.0.6 maliciosos | Ambos ausentes |

Los 14 paquetes directos tienen versión exacta. Se revisaron 446 entradas externas con SHA-512 y seis integradas en el paquete WASM de Tailwind. No hubo actualización masiva ni cambio de versiones del lockfile. npm audit completo y sin dependencias de desarrollo arrojaron cero avisos. Se localizaron solo los hooks de esbuild 0.28.2 y fsevents 2.3.3. La instalación limpia de Linux funcionó sin ejecutarlos. Revisar de nuevo si se necesitan nuevas plataformas.

El comando [npm audit signatures](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-audit.md) no logró descargar los metadatos TUF de Sigstore por restricciones de red. Mediante las [claves del registro](https://registry.npmjs.org/-/npm/v1/keys) se verificó por separado la firma de nombre, versión e integridad y la coincidencia con el lockfile de las 440 versiones externas distintas. El registro es el ancla de confianza. Falta la comprobación independiente de procedencia de compilación. Un paquete firmado puede ser dañino.

Se contrastaron las etiquetas con los SHA de checkout 7.0.1, setup-node 7.2.0, upload-pages-artifact 5.0.1 y deploy-pages 5.0.1. La acción compuesta llama a upload-artifact 7.0.1 por SHA. Los YAML se analizaron localmente. CI usa lectura, sin credenciales persistidas, secretos, caché compartida, pull_request_target ni autoalojamiento. Un PR ejecuta código no confiable en un ejecutor efímero. No proporcionar secretos ni ejecutar sus artefactos en el trabajo de despliegue. El flujo de entrega solo acepta ejecución manual en main, repositorio esperado, público y revisión exacta. La escritura de Pages y el token de identidad quedan separados de la compilación.

### Ajustes del custodio de GitHub

- Settings → Rules → Rulesets o Branches. Proteger main, impedir force push y borrados, exigir PR y conversaciones resueltas. Exigir la comprobación de CI cuando exista y revisión independiente si el equipo la puede proporcionar. No bloquear un equipo unipersonal exigiendo autoaprobación.
- Settings → Actions → General. Token de lectura por defecto, aprobación para colaboradores externos, acciones oficiales necesarias y sin permisos para aprobar PR. En Environments → github-pages, permitir únicamente main y configurar revisión si está disponible sin coste.
- Settings → Code security o Advanced Security. Comprobar alertas Dependabot, detección de secretos y protección de envío gratuitas para repositorio público. Revisar cualquier aviso en Security. No habilitar opciones facturables. Cada operador debe proteger su cuenta en Settings → Password and authentication y conservar recuperación fuera del equipo.
- Fuentes de GitHub [uso seguro](https://github.com/github/docs/blob/main/content/actions/reference/security/secure-use.md), [protección gratuita de ramas públicas](https://github.com/github/docs/blob/main/data/reusables/gated-features/protected-branches.md) y [funciones de seguridad](https://github.com/github/docs/blob/main/content/code-security/getting-started/github-security-features.md).

## Aplicación y Supabase

Se aplicó el marco de [OWASP Top 10 2025](https://github.com/OWASP/Top10/tree/master/2025/docs/en). Las pruebas activas de permisos solo usaron datos de laboratorio. El proyecto alojado se consultó únicamente mediante MCP de lectura.

- **Acceso y configuración, A01 y A02.** El catálogo alojado mostró RLS en las siete tablas de aplicación y Storage. Sin acceso cliente al padrón de administradores ni a las dos tablas del chat, que no participan en Realtime. Ningún INSERT o UPDATE anónimo por columna en esas siete tablas. Lectura de coberturas y directorio limitada a publicados o editores. Cartelera pública filtra por publicación y vigencia. Contacto es público. Las escrituras de cartelera y contacto están limitadas por columna y política es_editor. Los roles de cliente no editan directamente coberturas o directorio. La política restrictiva zh_reserva excluye el bucket privado de accesos directos de ambos roles incluso con permisos base en storage.objects.
- **Cadena e integridad, A03 y A08.** Seis migraciones preservadas. Las cinco funciones públicas de aplicación observadas usan security definer con search_path vacío y sin ejecución anónima. La conciliación de huérfanas tampoco admite authenticated. El rol de servicio puede omitir RLS. El filtro previo de formato JWT no acredita identidad. La función valida usuario y permisos antes de operaciones privilegiadas. Existe una ventana de concurrencia entre verificación y escritura.
- **Sesiones y autenticación, A04 y A07.** HTTPS, tokens de sesión en sessionStorage y verificador PKCE temporal de hasta una hora en localStorage. Volver a comprobar permisos al recuperar visibilidad. Validar tanto AAL2 como sesión vigente y TOTP. Un dispositivo comprometido, XSS del mismo origen o un cierre sin red pueden conservar acceso. En el salto de correo verificar que el código desaparezca. En el proyecto real hay cero cuentas, titulares y factores verificados. El registro desactivado, JWT activo y SMTP configurado son confirmaciones previas del operador. MCP no acredita por sí mismo esas preferencias ni la entrega del correo.
- **Inyección y diseño, A05 y A06.** El contenido se incorpora como texto, el SVG de temporada es propio y las consultas se construyen con parámetros e identificadores restringidos. Los enlaces de YouTube requieren destinos permitidos. Un patrocinador con HTTPS aún requiere revisión editorial. Se usan tokens explícitos, control de origen, validación de servidor y control de versión. CORS no autoriza. Se rechazan cargas directas de video. Bucket privado, solo WebP, hasta 180 KiB por archivo y cero objetos en la consulta. La función decodifica la imagen, revisa tamaños y limita el cuerpo. La portada libera las URL Blob. Revisar huérfanas tras fallos de eliminación.
- **Errores y registros, A09 y A10.** Mensajes de interfaz sin traza, tiempos acotados y secciones estáticas disponibles si falla la lectura. No copiar respuestas privadas completas a incidencias. Revisar registros mínimos y consumo en el proveedor. El límite de 45 operaciones de edición por minuto por instancia no es una protección distribuida. No se hizo prueba de carga contra infraestructura real.

### Claves y disponibilidad

[Supabase anuncia la retirada de claves heredadas a principios de 2027](https://github.com/supabase/supabase/blob/master/apps/docs/content/_partials/api_keys_deprecation.mdx). No se presupone una fecha exacta de corte. Consultar [migración](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys) y [cabeceras](https://supabase.com/docs/guides/functions/auth-headers). El ensayo test:claves genera una salida temporal con apikey publicable sin bearer para visitas. Las sesiones de edición usan apikey y un JWT de usuario en Authorization. La función admite mapas modernos del servidor. La compatibilidad documentada del gateway se debe comprobar en este proyecto con JWT activado, un publicado y un borrador. Solo después de autorización y validación cambiar el requisito legacy de entrega, inventariar consumidores del servidor, verificar rotación y conservar reversión durante la transición. No enviar claves opacas como bearer.

MCP informó 12 397 715 bytes de base de datos. Los límites de planificación son 500 MB de base, 1 GB de objetos, 5 GB de transferencia sin caché y 5 GB con caché, 500 000 invocaciones y 50 000 usuarios activos al mes. Confirmar plan y uso agregado de la organización en el panel. Con 20 kB de JSON y dos imágenes de 100 KiB por visita, el modelo arroja 0.225, 1.124 y 2.248 GB sin caché para 1 000, 5 000 y 10 000 visitas. Con nueve de 180 KiB a 10 000 visitas serían 16.789 GB. Se presupone cero ahorro por CDN. No incluye tráfico administrativo, reintentos, abuso ni costes internos de otras rutas. Las consultas y los errores también consumen cuota. Alcanzarla puede causar restricciones o interrupción. Véase [modelo y fuentes](fase-6.md#capacidad-mensual-y-costos).

## Evidencia de calidad

| Ámbito | Resultado |
| --- | --- |
| Instalación y builds | Node 24.24.0 y npm 11.21.3 en Linux. Dos directorios nuevos, 321 paquetes cada uno, claves sintéticas idénticas, 41 archivos idénticos por SHA-256. El resultado depende de entradas, runtime y plataforma. Sin huellas de credenciales privadas detectadas en la salida. 20 imágenes compiladas sin EXIF, XMP ni IPTC detectados |
| Tipos y unidades | Astro 84 archivos sin diagnósticos. Vitest 43 casos de cinco archivos. Las nuevas pruebas cancelan excesos con longitud ausente, falsa o explícita |
| Sitio | 21 E2E Chromium. 491 276 bytes locales sin comprimir en la medición de la variante estática. Teclado, movimiento reducido, trineo, nieve, precarga, anclas, enlaces y tamaños. El panel lleva noindex y se comprueban CSP y hashes. No se verificó disponibilidad de servicios externos |
| Panel | 30 vistas de demo con axe sin infracciones detectadas a 320, 390 y 1440 px. Seis capturas de control en el ensayo de directorio sin hallazgos de axe. Flujos de demo en Firefox y WebKitGTK. No equivale a Safari en iPhone ni a toda la matriz E2E de CI |
| Pila desechable | PostgreSQL, PostgREST, Auth, Storage, Deno y Mailpit. 79 solicitudes del panel y 54 de directorio y contacto. RLS, límites, validación, TOTP, recuperación, cambios públicos, retirada, restauración, reintento y 429. Gateway de pruebas simulado. No hubo correo externo |
| Activación | Huellas SQL 03 y 04, finales de línea de Windows, diez entradas inválidas, rechazo de plantilla alterada, alta sintética única, contraseña temporal reemplazada, error de envío, perfil distinto, TOTP, recuperación y cero sesiones residuales |
| Fotografías | Dos privadas, denegación de acceso a borrador, revisión de versión, sustitución, retirada y limpieza. Artefactos sintéticos con JWT público y solo apikey a 390 y 1440 px. La primera ejecución moderna falló por EXDEV entre volúmenes. Se corrigió usando dist-privada y volvió a pasar |
| Entrega | Las cuatro rutas locales respondieron 200 y private, no-store. Dos YAML analizados. Los cinco digests de Compose resuelven a las imágenes probadas. Reversión HTTP local, nueve archivos estables, sin panel, en 390 y 1440 px. Windows se verificó por sintaxis y huellas para x64 y ARM64, sin ejecutar el ZIP |
| Pendiente | Verificación humana de contraste, teclado, lector de pantalla y móvil real. SMTP, alta, MFA, cierre y revocación alojados. Escritura de medios desde el origen admitido. Comprobar cuota, respaldo actual, seguridad del origen, Actions y Pages reales |

## Decisión de entrega

Estimación de ingeniería de **92 %** partiendo del 88 % comunicado. Se suman dos puntos por compilación y suministro reproducibles en el entorno evaluado, uno por validación aislada y uno por documentación y automatización. Se reservan tres para activación y recuperación reales, tres para permisos, fotos y copias reales y dos para la salida y verificación autorizadas. Es una estimación de trabajo, no una probabilidad de seguridad.

Seguir los [pasos de entrega y reversión](entrega-fase-6.md). La primera acción pendiente es validar la candidata en el equipo del titular. No ejecutar de nuevo SQL 01 o 02. Ante un fallo de respaldo, permisos o entrega, detener el cambio y seguir la [guía de incidentes](mantenimiento.md). No hay motivo en las evidencias para atribuir un compromiso a GitHub o a este repositorio.

## Actualización del cierre de la Fase 6

La revisión de npm del 30 de diciembre de 2026 identificó cuatro entradas de gravedad alta por propagación de seis avisos sobre domutils 3.2.2 a css-select, SVGO y Astro. Las operaciones costosas sobre árboles complejos afectaban la cadena de compilación. El panel acepta imágenes rasterizadas y no envía SVG del visitante a ese optimizador. No se observó explotación. Avisos de referencia [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) y [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762).

Se fijó css-select 7.0.0 únicamente bajo SVGO y el lockfile resolvió domutils 4.1.2. Revisar este override al actualizar SVGO porque sustituye su rango original. La instalación limpia con scripts desactivados, las 77 pruebas unitarias, Astro y la compilación pasaron. La comparación del optimizador sobre los 36 SVG de la portada normalizados a XML y una muestra con selectores produjo huellas iguales. El paquete temporal local también fue idéntico byte a byte. npm audit informó cero vulnerabilidades conocidas en esa revisión.
