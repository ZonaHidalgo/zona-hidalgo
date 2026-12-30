# Guía técnica de mantenimiento

## Fuentes de contenido

En la entrega conectada, los datos vivos se gestionan desde el panel. Ante un fallo del servicio se mantienen la portada, la radio y las secciones independientes. Las colecciones que se describen abajo son material editorial para la variante estática y pruebas. Modificarlas no actualiza las filas de Supabase. Conservar imágenes históricas fuera del artefacto cuando no se usen.

La composición recuerda una funda de disco. El marco contiene la portada completa en proporción 16:9. La gráfica utiliza la onda sonora y el micrófono junto al rojo de la portada, fondo carbón, papel marfil y tipografía Archivo variable local. Conservar la jerarquía semántica, el contraste y el foco visible. Las anclas anteriores siguen disponibles, incluido `#staff` como acceso a Equipo.

### Logotipo oficial

`logo.jpg` conserva el JPEG original con la palabra RADIO para las tarjetas sociales. La cabecera, la portada, el pie y el icono comparten `logo-radio.webp`, una copia de 512 × 512 con compresión WebP sin pérdida. La portada coloca esta copia sobre el logotipo anterior integrado en la fotografía. Al cambiar la foto, revisar la posición de `.sello` en escritorio y móvil. La página publicada de mantenimiento tiene su propia rama y sus propios archivos.

### Pantalla de carga

`src/components/Precarga.astro` espera únicamente a la imagen de portada (`.funda`) y a la marca oficial, que ya utiliza la cabecera. Si siguen pendientes después de 180 ms, muestra el trazado SVG en ciclos de 4,8 s. En cuanto las imágenes terminan de cargar o devuelven error, inicia un fundido de 280 ms y deja pasar la interacción. La salida no espera al final del ciclo.

El panel nace oculto. Se omite con enlaces directos a secciones y se retira ante la primera interacción o a los 8 s como máximo. Sin JavaScript sigue oculto. Con movimiento reducido se muestra una imagen estática. Si cambia el logotipo, revisar los contornos del SVG contra el WebP oficial de 512 × 512.

Para ver el ciclo completo en desarrollo, abrir la página sin fragmento con la caché desactivada y limitar la velocidad de red en las herramientas del navegador. Las pruebas en `tests/e2e/precarga.spec.ts` controlan la respuesta de la portada sin introducir demoras en el sitio publicado.

## Cambios editoriales

1. Confirmar autorización de publicación y uso de imágenes. Evitar datos de salud, menores, terceros, ubicaciones privadas y metadatos personales. El repositorio es público, incluso si un archivo queda fuera de la compilación.
2. Guardar los originales aprobados en `src/assets/`. Las rutas JSON se resuelven desde `src/content/`. Usar nombres estables y mantener los identificadores existentes para no romper enlaces compartidos.
3. Editar los datos de la colección correspondiente, ejecutar las pruebas y revisar en móvil y escritorio.

- **Programación**. Cada registro de `programas.json` usa un ID único, nombre, cartel, descripción, días de 0 (domingo) a 6 (sábado) y horas HH:mm. Inicio incluido, fin excluido. Una hora final anterior a la inicial indica que el programa termina al día siguiente. Evitar solapamientos. Confirmar horarios con la estación. La guía describe la parrilla prevista y nunca verifica el audio del proveedor. La etiqueta de la siguiente emisión procede de la misma colección.
- **Equipo**. Editar `equipo.json` con ID, nombre, ruta de foto y biografía pública. Los originales vigentes se reutilizan con versiones WebP. El campo opcional `rotulo` superpone la marca oficial sobre la pared del retrato actual de Argel. Retirarlo si se cambia esa fotografía. Revisar el encuadre de cada retrato.
- **Galería**. En `galeria.json`, añadir a `estacion.fotos` objetos con las claves `foto` (ruta relativa) y `descripcion` (texto alternativo significativo). El orden de la lista controla el recorrido. Una lista vacía activa el mensaje editorial. El visor usa botones, flechas, Escape y desplazamiento táctil. Con scripts deshabilitados se puede abrir cada enlace a la imagen grande.
- **Portada**. Sustituir `src/assets/portada.jpeg` solo con autorización. Actualizar el texto alternativo de Portada.astro y las dimensiones de las variantes si cambia el original. Astro genera cinco tamaños WebP y una copia JPEG para vistas sociales.
- **Contacto**. Los destinos de la radio, teléfono, correo y redes están en `src/lib/estacion.ts`. Revisar también la página de mantenimiento al actualizar datos de contacto. La transmisión se abre en el sitio externo. Antes de integrar un reproductor se requieren autorización, dirección HTTPS compatible y pruebas con el proveedor.

## Temporadas

`src/lib/temporadas.ts` contiene el calendario por mes y día. Navidad abarca del 1 de diciembre al 6 de enero inclusive como configuración inicial. Se usa `America/Mexico_City` y se revisa cada 30 segundos y al recuperar visibilidad. En caso de solapamiento se aplica la primera coincidencia. Al finalizar se desmonta el efecto y se oculta el botón. Para añadir una celebración, declarar su ID, intervalo y etiqueta, implementar una función que reciba el lienzo y devuelva la limpieza de sus recursos, y registrarla en `src/scripts/temporada.ts`. Añadir pruebas de inicio, fin y cambio de año si corresponde.

La escena de invierno combina el cielo de `Cielo.astro`, la cubierta nevada y las luces y partículas de `navidad.ts`. El puntero y los toques desplazan la nieve sin interceptar la navegación. El control del copo guarda la preferencia en `zona-hidalgo:temporadas`. Si el navegador restringe almacenamiento, funciona mientras se mantenga abierta la página. Se conservan las luces y una composición estática con movimiento reducido. La nieve abarca la ventana incluso al desplazarse. Se pausa junto con las luces y el trineo al ocultar la pestaña. El número de copos se ajusta al área visible, hasta 160 en móvil y 460 en escritorio. El trineo cruza el cielo durante 20 segundos y permanece fuera de la ventana otros cinco. No hay audio automático. Para revisar fuera de temporada se puede usar el reloj de Playwright como en las pruebas, sin modificar el calendario del sitio.

## Ciclo de mantenimiento

1. Empezar por la rama y revisión autorizadas. Consultar el [README](../README.md) para instalar y ejecutar pruebas. En Linux se puede usar `CHROMIUM_PATH=/usr/bin/chromium`. Para los tres navegadores de Playwright instalar las versiones del lockfile con `node node_modules/playwright/cli.js install --with-deps chromium firefox webkit` y ejecutar `TODOS_LOS_NAVEGADORES=1 npm run test:e2e`. No ejecutar PR externos en un equipo con sesiones o secretos.
2. Revisar avisos de npm, Node y GitHub antes de cada entrega. Para cambiar dependencias, comprobar editor, procedencia, versión y hooks, examinar el diff del lockfile y probar en limpio. Mantener sincronizados .nvmrc, engines, manifiesto de Windows y acciones de CI. Actualizar imágenes del entorno aislado solo por digest contrastado. No usar actualizaciones forzadas.
3. Para cambios editoriales normales usar el panel. Para tocar contratos revisar conjuntamente src/admin, src/lib, src/scripts, supabase/functions/medios y migraciones. Crear migraciones aditivas con privilegios mínimos. No editar ni reaplicar las seis existentes. Validar en Docker y detenerse ante un fallo. No registrar valores de Authorization, URL de correo, JWT, QR, códigos o respuestas completas.
4. Regenerar el decodificador con `node scripts/codec.mjs` solo para una revisión autorizada de la función. Se incluye como codec.js junto a index.ts, fuera de dist. Mantener validación WebP por decodificación, JWT, filtros de sesión y CORS exacto. No equiparar un origen permitido con un usuario de confianza.
5. Revisar al menos semanalmente Supabase → Organization → Usage, Authentication → Users, Logs → Auth y Edge Functions → medios → Logs. Comparar volumen de 401, 403, 429 y 5xx con el uso esperado. Al 70 % de una cuota revisar diariamente, al 85 % pausar nuevas cargas y revisar transferencia. Acordar cualquier restricción adicional con el responsable. No habilitar sobreconsumo de pago. Verificar que la radio funcione sin datos dinámicos. CounterAPI se restringe a la ruta pública y queda fuera de la automatización.
6. Revisar los permisos del repositorio, la recuperación de las cuentas de GitHub, Supabase y correo cada trimestre y al cambiar de responsable. Separar la cuenta editorial del control de infraestructura. Ante un cambio de contraseña de Google puede invalidarse la contraseña de aplicación. El operador debe revisarla en la cuenta protegida y actualizar SMTP por el canal privado. Verificar con un solo mensaje autorizado.

## Copias y recuperación

Antes de cambios reales y tras campañas importantes, pausar ediciones, registrar la revisión y preparar un directorio nuevo cifrado fuera de Git. El operador autorizado usa el [procedimiento de respaldo](fase-5.md#respaldo-y-recuperación). Los scripts en supabase/operaciones generan datos, inventario de cinco tablas y manifiesto de fotografías. Requieren acceso protegido independiente del panel y no se deben ejecutar con credenciales en la línea de comandos. Separar los objetos de Storage, la exportación de datos, la configuración de Auth y las referencias de Git. No se exportan contraseñas ni semillas TOTP. Un respaldo editorial no es una copia íntegra de Auth ni de todos los esquemas. Si existen fotos sin referencias se investigan antes de la copia y no se borran automáticamente.

Validar inventario y SHA-256, ensayar restauración en un entorno vacío, comprobar conteos y referencias, probar que los borradores siguen ocultos y que las fotos recuperadas coinciden. Guardar dos copias en ubicaciones de confianza ya disponibles. Conservar la última válida hasta que se haya comprobado la nueva. No sustituir datos actuales por una copia antigua sin conciliar versiones. Véase [Supabase Backups](https://supabase.com/docs/guides/platform/backups).

Si se pierden todos los autenticadores, suspender primero el permiso editorial y revocar sesiones con autorización. Verificar la identidad fuera del correo comprometido. Recuperar por un canal administrativo de confianza, registrar el relevo y volver a comprobar el segundo factor, el acceso anterior revocado y los permisos. Nunca desactivar MFA globalmente. Si también se pierde el acceso al proveedor, usar su recuperación oficial. Un correo de cambio de contraseña no sustituye al segundo factor.

Para fallos de salida o sospecha de exposición, detener la entrega y seguir el [control de entrega](entrega-fase-6.md). Preservar registros sin secretos, aislar las cuentas y acciones afectadas, rotar solo las credenciales implicadas, obtener una copia limpia y reconstruir desde un SHA conocido. No restaurar permisos del chat. Revocar sesiones y revisar otros repositorios del mismo origen de Pages si hay indicios de XSS. No comunicar un incidente como confirmado sin evidencia.

## Cierre de validación

### Activación, correo y revocación

El operador mantiene registro público y acceso anónimo de Auth desactivados, TOTP obligatorio y el bucket privado. El panel de validación usa solo la clave publicable. La ruta y el cierre se documentan en [activación remota](activacion-remota.md). La activación necesita permiso independiente. No crear otro usuario, vincular dos veces, cambiar la contraseña en nombre del titular o compartir códigos.

En **Supabase → Authentication → Email → Templates → Reset password** conservar primero una copia de la plantilla actual. Asunto propuesto **Establece o recupera tu contraseña de Zona Hidalgo Radio**. Cuerpo en [recuperacion.html](../supabase/plantillas/recuperacion.html). El enlace firmado se conserva íntegro y no se añaden imágenes externas. Aplicar únicamente con autorización del operador. Si hay fallo de entrega, comprobar Auth Logs, spam y SMTP. No lanzar solicitudes repetidas ni registrar enlaces completos.

1. Validar en un perfil limpio que el retorno llega al panel exacto sin redirecciones de dominio, desaparece el código y no se accede al editor antes del TOTP. El propietario realiza la operación. Después de guardar la contraseña confirmar por MCP el segundo factor y el cierre.
2. Comprobar reingreso y dispositivo de respaldo. Cerrar sesión con red, actualizar y volver atrás. Ninguna operación debe recuperar el editor. En MCP, confirmar ausencia de sesiones activas después del cierre de la última sesión. No copiar JWT ni credenciales. El reuso de la sesión revocada se prueba en aislamiento, sin extraer tokens del titular.
3. Para verificar recuperación posterior, autorizar un segundo envío independiente y confirmar que exige el factor existente. La configuración del segundo dispositivo es la ruta ordinaria ante pérdida. Si faltan los dos, seguir el procedimiento de suspensión y verificación de identidad.
4. Solicitar autorización antes de guardar o eliminar un borrador real. Verificar que las dos fotos carguen al reabrir, sin publicar. Comparar inventario antes y después. Detener la entrega ante exposición, discrepancias o una escritura no confirmada.

### Claves modernas

Para la entrega principal la opción conservadora mantiene PUBLIC_SUPABASE_ANON_KEY hasta validar el gateway en el proyecto alojado. Una foto de borrador usa JWT de sesión y no demuestra la ruta pública. Con autorización y una foto editorial ya publicada, contrastar una lectura solo con apikey, el rechazo de una versión retirada y la privacidad de un borrador, con JWT del gateway activo. Si no hay contenido público autorizado, posponer la transición.

Solo después de esa evidencia, en Variables de Actions del repositorio principal, retirar la variable pública legacy de la compilación y definir ZH_MEDIOS_PUBLICABLE_VERIFICADA con el identificador público del proyecto. Conservar PUBLIC_SUPABASE_PUBLISHABLE_KEY. La compilación rechaza ambas opciones simultáneas o ninguna. El marcador registra la decisión operativa y no sustituye la prueba. Para volver a compatibilidad, retirar ese marcador y configurar de nuevo la anon pública válida. No desactivar las claves heredadas del proveedor ni alterar el JWT del gateway sin otra revisión. La función de medios ya distingue claves modernas de tokens de sesión.

### Respaldo y restauración sin suscripciones

El custodio de infraestructura prepara una ubicación privada cifrada externa, con dos copias independientes. Requiere autorización y herramientas privadas del operador. No compartir acceso administrativo con Codex. Tras pausar ediciones, usar los servicios locales de libpq con TLS verificado y un directorio nuevo para DESTINO_PRIVADO. Mantener las credenciales fuera del historial, archivos del proyecto y asistentes de usuario. En la estación de respaldo autorizada ejecutar los siguientes comandos.

```bash
bash supabase/operaciones/respaldo-editorial.sh
node supabase/operaciones/fotos.mjs copiar
(cd "$DESTINO_PRIVADO/editorial" && sha256sum -c SHA256SUMS)
```

El script de fotos admite la clave moderna de servidor por entorno protegido del operador o el mecanismo heredado. La clave moderna se envía solo en apikey. Conservar por separado la huella del manifiesto de fotos, configuración de Auth, versiones SQL y respaldo del chat. Una copia editorial no restaura las cuentas de Auth. Al recuperar una instalación diferente, conciliar las identidades antes de las referencias. Usar una copia desechable del esquema y validar primero el inventario con pg_restore --list. Restaurar ahí los datos, contrastar filas, referencias, hashes, RLS y visibilidad. La utilidad de fotos en modo de restauración apunta al proveedor real, requiere autorización específica y no debe usarse para ensayar. Para comprobar el algoritmo sin conexión usar `node tests/seguridad/copia-moderna.mjs`. Reconciliar y aprobar cada cambio antes de restaurar elementos faltantes. No sobrescribir datos ni reactivar el chat.

### GitHub

El conjunto Proteccion-main exige PR, resolver conversaciones, conservar la rama e bloquear force push. No exige aprobaciones adicionales ni un contexto de CI en la lectura realizada. Revisar CI satisfactoria antes del merge. La publicación definitiva requiere que el origen de Pages cambie de rama a Actions antes de integrar la candidata. El flujo manual exige SHA de main y usa dist. [Pasos de publicación y reversión](entrega-fase-6.md). Cerrar el temporal y retirar su URL sin eliminar la rama ni el repositorio.

### Diagnóstico de recuperación en correo no deseado

La plantilla local tiene un único enlace de confirmación y no incluye imágenes externas ni seguimiento. La coincidencia con el correo recibido requiere verificación. Una entrega en spam no demuestra que SMTP haya fallado.

En Gmail de escritorio abrir el primer mensaje recibido, menú de tres puntos del mensaje, **Mostrar original**. Anotar únicamente los resultados SPF, DKIM y DMARC y el aviso de clasificación de Gmail. Nunca reenviar el original, la URL ni los códigos. Si hay fallos, comprobar que From corresponde a la cuenta SMTP y si hubo reenvío. Gmail gestiona el DNS de gmail.com. Si pasan los tres, revisar la advertencia del destinatario, la identidad del remitente y el dominio del enlace. Marcar como **No es spam** solo si se reconoce la solicitud y el origen. No crear excepciones generales ni reenviar en bucle. Usar el mismo navegador y perfil para PKCE. Sin cabeceras ni aviso del proveedor no atribuir una causa concreta.
