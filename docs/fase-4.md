# Zona Hidalgo Radio · Panel autoadministrable

## Resultado de la revisión

**Listo para revisión local.** La versión 2.0 sigue sin publicarse. Se conservan el diseño, el alojamiento de mantenimiento y los planes gratuitos. Esta entrega parte del commit local de Fase 3 `b091021`. No se hicieron operaciones remotas en GitHub, cambios en Supabase alojado ni ampliaciones de permisos MCP. Costo adicional generado de $0 MXN.

El HTML descargable permite editar datos de prueba en el navegador. La función de seguridad explica el alta y evita pedir códigos o contraseñas reales. Las capturas corresponden a la compilación de integración con una cuenta desechable. En las pruebas se cambió temporalmente un horario y se usaron contactos ficticios. El horario original se conserva en los archivos de entrega.

Los programas, el equipo y los patrocinadores admiten altas, edición, borradores, publicación, retirada y eliminación confirmada. Se pueden gestionar el teléfono, WhatsApp, correo y cinco canales. La aplicación conserva el cálculo de la emisión actual y la próxima. La sección de patrocinadores aparece solo con contenido publicado. La actualización pública se ve al consultar de nuevo, sin otra compilación.

La revisión 4.1 incorpora un segundo autenticador opcional. Con un dispositivo de respaldo ya verificado, el propietario puede retirar el teléfono perdido sin depender de un desarrollador. La ayuda de la demo explica el proceso sin solicitar secretos.

## Datos y validación

Aplicar en un entorno aislado las migraciones de `supabase/migrations` en orden. Las cuatro primeras están descritas en `docs/fase-3.md`. La quinta crea el directorio y la ficha única de contacto. La sexta sustituye el control de acceso editorial para incorporar TOTP. El procedimiento para el chat sigue separado de las migraciones. Ningún script de esta entrega autoriza su ejecución remota.

| Campo | Reglas aplicadas |
| --- | --- |
| Programación | De uno a siete días distintos. Horas locales a precisión de minuto, diferentes entre sí. El fin puede cruzar medianoche. La restricción de exclusión GiST sobre intervalos semanales impide el solapamiento de dos publicaciones simultáneas incluso en fin de semana. |
| Directorio | 30 plazas por tipo, incluidos borradores. Nombre obligatorio de hasta 100 caracteres y descripción o biografía de hasta 800. Nombre único por tipo tras normalizar espacios y mayúsculas. Una imagen opcional. Sitio del patrocinador opcional con HTTPS y hasta 512 caracteres. |
| Contacto | Teléfono y WhatsApp independientes, con 8 a 15 dígitos y código de país. Correo público de hasta 254 caracteres. YouTube obligatorio. Instagram, Facebook, TikTok y Twitch opcionales, con patrones de perfil y dominio propios. |
| Coberturas | Hasta 300 fichas. Título de hasta 120 caracteres, ubicación de hasta 140 y descripción de hasta 3000. Fecha entre 1900 y 2100. Video obligatorio. Índice único por evento, lugar y fecha. Dos fotos opcionales como máximo. |
| Agenda y videos | Hasta 60 eventos y tres videos. Título de hasta 120 caracteres. Fecha y hora local de 2000 a 2100 y ubicación de hasta 140 para eventos. El identificador de video es único entre destacados. |
| Archivos | Se comprueba tipo declarado, cabecera, peso y dimensiones en cliente. JPG, PNG o WebP de hasta 12 MiB y 32 megapíxeles. Se comprueba de nuevo la resolución tras decodificar. Un JPEG con cabecera excepcionalmente larga puede rechazarse al superar la inspección inicial de 512 KiB. |

Los archivos originales nunca se envían. El servidor recibe exclusivamente WebP. Deno comprueba tamaño, contenedor VP8 simple, dimensiones y decodificación real. El máximo es de 180 KiB y 1440 píxeles de lado mayor. La calidad disminuye por pasos únicamente si hace falta. Las transparencias se aplanan sobre blanco. No hay carga de video. El navegador extrae el identificador desde direcciones permitidas de YouTube. La API solo admite un identificador válido de once caracteres y el sitio construye el enlace final. La existencia, titularidad, visibilidad y destino de cada publicación requieren revisión editorial.

## Acceso y seguridad

**Identidad.** Supabase Auth gestiona correo, contraseña y TOTP. El acceso abierto se deshabilitó en GoTrue local. La contraseña nueva requiere doce caracteres como mínimo en esta configuración. La recuperación usa PKCE. El panel sirve HTML estático y cada operación protegida se autoriza en el servidor. Se mantienen los controles de sesión existente y caducidad, UUID en lista privada y revocación. La interfaz puede tardar en reflejar una sesión retirada aunque el servidor ya impida editar.

**Segundo factor.** El usuario activa el autenticador en Seguridad desde una sesión autorizada. La verificación usa un desafío de Supabase. En cuanto hay un factor verificado, la base deniega el acceso editorial con solo contraseña. Con TOTP verificado se exige AAL2 tanto en el token como en la sesión. La operación exigir_segundo_factor marca exclusivamente la cuenta propia tras verificar AAL2. El panel carece de una operación para rebajar esa exigencia. El primer acceso previo a la vinculación depende de una sola contraseña. Hacer el alta bajo supervisión, probar una segunda entrada y verificar el indicador antes de entregar la cuenta.

**Pérdida de teléfono.** El panel permite vincular un segundo TOTP en otro dispositivo de confianza. Para retirar uno de los dos, el titular confirma la operación y demuestra posesión del que conserva. Se solicita el cierre de las otras sesiones antes de retirar el factor. El panel no ofrece eliminar el último dispositivo. En el mismo navegador, el cierre puede propagarse a otras pestañas de la cuenta. Volver a entrar si se solicita.

**Recuperación asistida.** Si se pierden ambos, suspender permisos, revocar sesiones y verificar la identidad por una vía independiente. Un operador autorizado debe gestionar el restablecimiento en Auth. Ensayarlo antes de habilitar cuentas reales. El límite de dos dispositivos y la confirmación de retirada son controles del panel. La API de Auth aplica sus propias reglas. Revisar las políticas alojadas y la concurrencia de cambios. El requisito persistente de AAL2 impide volver al acceso editorial con una sola contraseña tras perder el último factor.

**Permisos y almacenamiento.** RLS limita las filas públicas a publicaciones y a la única ficha de contacto. El cliente no puede escribir directamente en directorio o coberturas. La función medios comprueba la identidad, el permiso editorial y la versión antes de confirmar los cambios. El privilegio de servicio se limita al proceso de servidor y sigue siendo un riesgo si se compromete. El navegador no puede escribir directamente en el bucket privado. La limpieza excluye las referencias de ambos módulos y solo procesa lotes de hasta 20 objetos descartados durante más de 24 horas. Se activa al eliminar o al invocar la limpieza autorizada. No existe una transacción conjunta entre PostgreSQL y Storage.

**Riesgo del chat antiguo.** La última consulta remota de Fase 3 encontró ambas tablas en Realtime y permiso de inserción anónimo en mensajes. No se reconsultó ni cambió el proyecto en esta fase. La primera acción futura debería ser respaldar, restaurar en aislamiento y conciliar el inventario antes de revocar permisos y retirar la publicación de Realtime. Conservar datos y respaldo. Véanse `docs/fase-2.md` y `supabase/operaciones`.

## Consumo y operación

Se fijaron límites editoriales internos para que el titular pueda ver cuánto espacio queda. No constituyen cuotas garantizadas del proveedor.

| Partida | Estimación máxima de contenido activo |
| --- | --- |
| 300 coberturas con dos fotos | 600 imágenes, 105.47 MiB |
| Programas, equipo y patrocinadores | 90 imágenes, 15.82 MiB |
| Total del bucket | 690 imágenes, 121.29 MiB. Añadir objetos huérfanos y versiones transitorias. |
| Consulta del directorio y contacto | Dos solicitudes REST extra por carga de portada. Hasta 90 filas de directorio y una de contacto. Las imágenes personalizadas usan carga diferida. |
| Transferencia de imágenes | Tres portadas y seis imágenes del directorio al máximo suponen hasta 1.58 MiB y nueve invocaciones. Mil visitas iguales suponen unos 1.54 GiB y 9000 invocaciones, más los datos de las demás consultas. |

El contador del panel conectado suma los bytes de los objetos del bucket compartido. Los números de fichas y fotos de Inicio corresponden a coberturas. La demo estima el espacio y puede agotar la cuota del navegador antes que el plan Free. El tráfico real depende de las visitas y del desplazamiento de cada lector. La medición excluye gastos de protocolo, tráfico interno, usuarios del resto de la organización y cómputo. Revisar Storage, transferencia, Auth, base y funciones en Usage antes de habilitar el sitio. Evitar Realtime y ampliaciones de pago. Ante una restricción, pausar las altas, revisar tráfico y objetos y mantener la reserva estática.

**Autenticadores.** Cada factor adicional implica una vinculación en Auth. El acceso utiliza un solo dispositivo por entrada. Se conservan los límites de fotos y las dos lecturas públicas. No se necesitan mensajes SMS ni servicios adicionales. Revisar límites de peticiones y de correo en el plan Free.

**Disponibilidad.** El sitio conserva la información inicial de Astro cuando falla la red. Esto puede volver a mostrar horarios, contactos o retratos originales desactualizados durante una caída o sin JavaScript. Antes de publicar hay que revisar el contenido de reserva y retirar definitivamente del artefacto cualquier dato cuya retirada sea obligatoria. Las publicaciones dinámicas no reciben metadatos individuales en redes sin renderizado de JavaScript.

**Respaldo y reversión.** Pausar ediciones, copiar tablas, lista de administradores y versiones, inventariar y descargar objetos privados con sumas. Restaurar separadamente Auth, base y objetos en un entorno aislado y comprobar referencias. Si aparece un incidente, bloquear edición y, cuando corresponda, lectura y función. Volver al artefacto estático anterior y preservar la evidencia y respaldos. Una copia SQL no incluye los archivos del bucket.

## Evidencia de pruebas

Los servicios locales fueron PostgreSQL 17, GoTrue, PostgREST, Storage API con sistema de archivos, Mailpit y Deno. Se simularon localmente las funciones de identidad de Supabase, el enrutamiento del gateway y la entrega del mensaje. Las escrituras y los desafíos de Auth se procesaron en los servicios aislados. No se contactó al proyecto real.

| Comprobación | Resultado |
| --- | --- |
| Código y sitio | 29 pruebas unitarias y 21 E2E de Chromium aprobadas. Astro revisó 55 archivos sin incidencias en la revisión 4.1. Deno comprobó la función. |
| Directorio y contacto | 54 solicitudes HTTP verificadas. Incluyen casos permitidos y denegados, versiones, acceso por rol, cruces nocturnos, duplicados, datos inválidos, borradores y limpieza de objetos. |
| Autenticación | Alta individual TOTP, QR decodificable, confirmación local, pérdida del permiso anterior, cierre de sesión, código erróneo rechazado y nuevo acceso AAL2. Se simuló la aplicación del teléfono para una cuenta de prueba. |
| Integración del panel | 69 solicitudes de autenticación, permisos, chat y fotos. Otras 25 de agenda y videos. El flujo verifica publicación, retirada, recuperación por buzón local, caída del servicio y acceso público. |
| Edición móvil | Cambios de equipo, patrocinadores y contacto reflejados en la portada. Se detectó y corrigió la actualización parcial de WhatsApp. Se verificaron ambos enlaces, la guía de emisiones, la confirmación de borrado y el rechazo de un MP4. |
| Multimedia | Un JPEG con EXIF rellenado hasta 5 000 000 bytes quedó en 140 240 bytes a 1280 × 720. El PNG quedó en 94 422 bytes a 660 × 700. Ambos WebP sin EXIF. Se verificó el límite de dos imágenes y el rechazo de tamaños y dimensiones excedidos. |
| Accesibilidad | axe sobre diez vistas de la demo a 320, 390 y 1440 píxeles. Cero infracciones detectadas en los 30 casos y sin desbordamiento de página. No cubre todos los criterios ni sustituye la prueba con lector de pantalla. |
| Otros navegadores | Firefox ESR y WebKitGTK abrieron el HTML desde archivo local y comprobaron dos fotos, vista previa, borrador, edición y publicación de cobertura. La matriz completa se ejecutó en Chromium. Faltan teléfonos físicos y Safari iOS. |

La revisión 4.1 conserva la evidencia de la fase 4 para los módulos sin cambios. Los recuentos HTTP incluyen preparación y operaciones normales. Las pruebas complementarias cubren la ayuda de Seguridad con axe a 320, 390 y 1440 px y el ciclo del segundo autenticador. No se probaron dispositivos físicos ni entrega de correo externo.

## Reproducción y próximos pasos

En un equipo de pruebas aislado con Node 24, Docker Compose v2, Deno 2 y Chromium, partir de este árbol. Instalar dependencias con el archivo de bloqueo. Los servicios desechables usan puertos locales 4322 y 15431 a 15435. Ejecutar las suites de integración en serie. No apuntar las pruebas a proyectos existentes ni usar credenciales reales.

```sh
npm ci
export CHROMIUM_PATH=/usr/bin/chromium
node scripts/codec.mjs
deno check supabase/functions/medios/index.ts
npm run check
npm test
npm run test:demo
npm run test:panel
npm run test:actualizacion
npm run test:directorio
npm run test:respaldo
npm run build
npm run test:e2e
```

El comando de directorio requiere que las versiones del contenedor de Auth, PostgreSQL y la función sean compatibles con las migraciones. Se puede establecer ZH_CAPTURAS en un directorio existente y privado para guardar las tres capturas del panel. Los builds de integración usan un valor público sintético. Nunca desplegarlos. La última compilación local se genera sin ese valor.

**Antes de habilitar la infraestructura** se requiere autorización para intervenir el proyecto alojado. Mantener MCP de solo lectura. Comprobar copia, restauración y permisos del chat. Revisar privilegios de lectura de los metadatos de sesión y factores para las funciones con permisos de propietario. Confirmar RLS y Storage, probar las seis migraciones en una copia y validar la función con su módulo generado. Revisar CORS, origen compartido de Pages y la exposición de las claves en compilación. El único valor de cliente permitido es la clave publicable.

**Antes de abrir al propietario** verificar configuración de registro cerrado, límites de contraseña, TOTP, entrega de correo, redirección exacta, alta individual e identidad del titular. Ensayar recuperación de factores, revocación de sesiones y restauración integral. Revisar cuotas y configuración gratuita en el proyecto. Mantener las credenciales de servicio en el servidor.

**Antes de publicar** realizar la auditoría integral prevista con revisión de dependencias, historial de secretos, permisos, archivos, versiones concurrentes y posibles abusos de cuota. Confirmar que la copia estática es apropiada. Los resultados de este informe están acotados a los casos ejecutados. La publicación de Zona Hidalgo 2.0 requiere aprobación independiente.
