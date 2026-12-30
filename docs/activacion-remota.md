# Activación a distancia de la cuenta ya vinculada

## Desde el borrador confirmado hasta la entrega

El operador confirmó el guardado tras 02c y la recepción del correo de prueba con SPF, DKIM y DMARC válidos. No recrear usuarios, repetir migraciones ni abrir otra ventana de A. La rama temporal `validacion` en `67d906f` superó [despliegue e integridad](https://github.com/ZonaHidalgo/zh-validacion/actions/runs/52662861164) y [control de navegador](https://github.com/ZonaHidalgo/zh-validacion/actions/runs/52663033423). El formulario es público. Las operaciones están protegidas. La acción de comprobación intercepta la recuperación sin enviar correos.

### Operador de Supabase

1. En el proyecto correcto abrir SQL Editor y ejecutar solo `supabase/operaciones/qa/estado.sql`. Exigir pausa, sin limpieza, ventana cerrada, cero permisos y sesiones de prueba, dos TOTP, una cuenta QA, titular pendiente, un borrador, dos objetos, cero publicaciones y bucket privado. Si A sigue abierta, cerrar la sesión de prueba y ejecutar `02-pausar.sql`. Ante cualquier otro estado detenerse y conciliar.
2. En Edge Functions → medios conservar copia privada de la revisión anterior y comprobar el SHA-256 de codec.js. Debe ser `8ab26045b25b34b27a8b0e45705a45322414172b826f25d978af2a41009a7343`. Sustituir solo index.ts por el de la candidata. Mantener Verify JWT with legacy secret activo. El SHA-256 de index.ts con finales LF es `02ca46ae0025fab95945ca2a7da53e3df24f12450798eca5621ee192b55364cf`. Verificar integridad, arranque, CORS y rechazo de la sesión anónima. Volver al index anterior si falla. Nunca adjuntar claves de servicio.
3. En Authentication → Users cotejar el correo y UID de QA con el registro del operador. Guardar solo la identificación necesaria en custodia privada. No exportar secretos de Auth ni factores. La baja de la cuenta no se puede deshacer preservando sus autenticadores. Preservar el respaldo editorial y validar la copia de la ficha antes de habilitar B.

### Respaldo y comprobación en Windows

Utilizar una carpeta privada en una unidad cifrada fuera del repositorio y de carpetas sincronizadas. Con Node 24 y Git, ejecutar desde PowerShell. No enviar los archivos ni el UID al chat.

```powershell
$ErrorActionPreference = "Stop"
$base = Join-Path $env:LOCALAPPDATA ("ZH-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $base | Out-Null
git -c core.autocrlf=false clone --single-branch --branch fix/consolidar-panel-fase-6 https://github.com/ZonaHidalgo/zona-hidalgo.git "$base/repo"
if ($LASTEXITCODE) { throw "No se pudo obtener la candidata" }
Set-Location "$base/repo"
$qa = "supabase/operaciones/qa"
$copia = New-Item -ItemType Directory -Path "$base/copia"
explorer.exe $copia.FullName
Get-Content -Encoding UTF8 "$qa/estado.sql" -Raw | Set-Clipboard
```

Copiar cada consulta por separado al SQL Editor. Tras el control inicial, usar `Get-Content -Encoding UTF8 "$qa/copia-b.sql" -Raw | Set-Clipboard`. Guardar el contenido exacto de la única celda como copia.txt en la carpeta abierta. Si no hay fila, detenerse. La celda contiene la ficha privada codificada y los metadatos del respaldo. Base64 no cifra los datos. En Storage → zh-coberturas descargar los dos archivos originales como 1.webp y 2.webp en la misma carpeta, sin conversiones. Comprobar visualmente que son los de prueba.

```powershell
$uidQA = Read-Host "UID verificado de la cuenta de prueba"
node scripts/qa/cierre.mjs $copia.FullName $uidQA
if ($LASTEXITCODE) { throw "DETENER. Revisar respaldo" }
Get-Content -Encoding UTF8 "$qa/02-pausar.sql" -Raw | Set-Clipboard
```

Conservar el manifiesto y una segunda copia privada verificada. El asistente exige correspondencia del UID, ficha, rutas, tamaños, contenedor WebP y ETag simple del proveedor. Registra SHA-256 localmente. Una copia alterada o un ETag incompatible impiden continuar. No saltar el control ejecutando la plantilla 03 directamente.

### Ventana B y retirada de QA

1. Dejar 02 listo en su propia pestaña. Con COPIA_QA_OK y ambas copias verificadas, copiar con `Get-Content -Encoding UTF8 "$base/copia/03-verificado.sql" -Raw | Set-Clipboard`. Ejecutar en pestaña nueva. El script compara la huella de la fila y metadatos antes de abrir. Confirmar QA_LIMPIEZA y la hora límite. Hay 30 minutos de escritura. El vencimiento no revoca permisos.
2. Entrar al panel temporal con QA y segundo factor. Verificar las dos imágenes al reabrir QA-F6. Revisar las validaciones del resto sin guardar ni publicar. El panel QA y los cuatro disparadores bloquean la edición ajena. Comprobar que una ficha inválida conserva los datos y enfoca el primer error. La persistencia de los demás módulos se comprueba en aislamiento.
3. Solo en QA-F6, cambiar las dos fotografías por las de prueba en orden inverso, guardar en borrador y reabrir. Confirmar dos imágenes, dos objetos y cero publicaciones. Eliminar exclusivamente esa ficha. Ante una discrepancia no repetir escrituras. Al terminar o ante cualquier fallo cerrar sesión y ejecutar 02 inmediatamente. Comprobar cero permisos, sesiones, fichas y objetos de QA. Si falla, detener la baja y conservar las copias.
4. En Authentication → Users cotejar de nuevo correo y UID con el respaldo. Eliminar exclusivamente la cuenta temporal. Ejecutar `04-finalizar.sql` y exigir QA_CERRADA. Comprobar `00-copia-editorial.sql` frente a la huella de base anterior al ensayo. Si no existe la evidencia original, documentar la limitación y verificar los datos legítimos con el responsable. Nunca eliminar manualmente filas de auth ni de storage.
5. En GitHub → zh-validacion → Actions → Panel temporal → Run workflow elegir validacion y **habilitar** para la activación del titular tras el cierre. Validar el acceso con la nueva revisión y el retorno. Solo el propietario inicia su recuperación, elige contraseña y registra sus factores. Seguir el [manual](manual-panel.md). Tras validar el panel definitivo, elegir **retirar**, comprobar el aviso, eliminar la redirección temporal y retirar las URLs locales que ya no se usan. Consultar el [control de salida](entrega-fase-6.md).

## Aislamiento del origen

Confirmar que la cuenta de GitHub ZonaHidalgo controla el origen `https://zonahidalgo.github.io`, sin dominios personalizados ni aplicaciones no confiables bajo ese origen. En Pages todas sus rutas comparten el almacenamiento del navegador y el alcance de CORS. El formulario será público. Sesión, PKCE y canal del SDK llevan un prefijo independiente. Esta separación previene colisiones accidentales, pero cualquier script del mismo origen merece la misma confianza. Usar una ventana de validación breve y un perfil de navegador de confianza. Si se necesita que incluso el formulario sea privado, no habilitar Pages.

## Propietario

Abre el enlace en tu navegador habitual. Pulsa **Olvidé mi contraseña** y pide un solo mensaje al correo registrado. Abre el mensaje más reciente en el mismo dispositivo, navegador y perfil. Evita el visor de la aplicación de correo. Si se abrió en otro perfil, vuelve al navegador original y solicita un enlace nuevo si es necesario.

Pulsa **Activar verificación**. Usa el QR con tu autenticador o **Usar clave manual en este teléfono** si dispones de un único dispositivo. Confirma los seis dígitos, elige tu contraseña de al menos 12 caracteres y vuelve a entrar con un código nuevo. Configura un dispositivo de respaldo en **Seguridad** si lo tienes. No compartas el enlace del correo, códigos, QR ni contraseñas.

## Fotografías y cierre


El operador debe eliminar la URL temporal exacta de Supabase y ejecutar **Panel temporal → retirar**. Comprobar en un navegador limpio el aviso de cierre, la ausencia del JavaScript anterior y la portada pública vigente. Después usar **Settings → Pages → Unpublish site** si está disponible y retirar la variable pública temporal. Conservar repositorio y rama. El cierre es manual y no revoca sesiones por sí solo. Si hay un fallo de seguridad, detener el ensayo y gestionar las sesiones afectadas con autorización.

## Reproducción técnica

La rama local de trabajo contiene `scripts/activacion/preparar.mjs` para crear una vez la copia Git independiente y sin remotos. El empaquetador exige la revisión 70464b300531d4baec91439bc04287e1119f5449 y un destino nuevo. La salida habilitada contiene ocho archivos, incluida la hoja de estilos de la precarga. Cualquier recurso adicional inesperado, clave de servidor o ruta de la portada debe bloquear la salida.

En Linux ejecutar `npm run test:remoto` con los prerrequisitos del ensayo de titular. Prueba Chromium móvil, GoTrue, PostgreSQL, Mailpit, PostgREST, Deno y Storage efímeros. Se interceptan las URL de Pages y del proyecto. El código original de medios usa su regla de origen de Pages, con transporte de prueba limitado a loopback. Esta prueba aislada no verifica el gateway alojado, TLS, Gmail ni la configuración efectiva del dominio. Las evidencias HTTPS se enlazan al principio de esta guía. No se habilitan excepciones en producción.
