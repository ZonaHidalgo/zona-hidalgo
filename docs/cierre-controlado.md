# Zona Hidalgo Radio · Guía única de cierre

**Punto de partida** · Hay un borrador QA-F6 y dos fotos según la última prueba. Verifícalo antes de actuar. El proyecto es `xqakbslqwrujbiezzvqm`. La cuenta del titular ya está vinculada. No repitas migraciones, alta, rotación, 01, 02a ni 02c. No ejecutes la plantilla 03 directamente. Cada consulta va completa en una pestaña nueva de Supabase → SQL Editor → Run, sin seleccionar fragmentos. Si un resultado difiere, detente.

## 1 · Operador, preparar Windows y comprobar el estado

Usa una sesión privada de Windows con disco cifrado y sincronización e historial del portapapeles desactivados. Conserva una copia editorial previa comprobada, los ajustes de Pages y Auth y la versión anterior de medios. Comprueba que la segunda unidad privada esté disponible. Usa Git y Node 24 en una misma ventana de PowerShell. No necesitas instalar paquetes. Cada llamada a `PasoZH` copia texto, nunca lo ejecuta.

```powershell
$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA ("ZH-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $base | Out-Null
git clone --config core.autocrlf=false --single-branch --branch test/cierre-controlado-fase-6 https://github.com/ZonaHidalgo/zona-hidalgo.git "$base/repo"
if ($LASTEXITCODE) { throw 'Revisar acceso a GitHub' }
Set-Location "$base/repo"
git merge-base --is-ancestor 09d67c48b5db8726bd6de6513e0d29011a5bb8e5 HEAD
if ($LASTEXITCODE) { throw 'Revision incorrecta' }
git diff --exit-code 09d67c48b5db8726bd6de6513e0d29011a5bb8e5 -- scripts supabase
if ($LASTEXITCODE) { throw 'Revisar scripts' }
git fetch --no-tags origin refs/heads/main
if ($LASTEXITCODE) { throw 'Sin acceso a la portada estable' }
if ((git rev-parse FETCH_HEAD) -ne 'd4341db7f53ccf7a90a2e57972f3dab3568310bf') { throw 'Cambio la portada estable' }
node scripts/reversion.mjs "$base/portada"
if ($LASTEXITCODE) { throw 'Sin reversion verificada' }
$copia = New-Item -ItemType Directory -Path "$base/copia"
function PasoZH([ValidateSet('estado','copia-b','02-pausar','04-finalizar','05-ensayar-modulos','00-copia-editorial')][string]$paso) {
  Get-Content -LiteralPath "$base/repo/supabase/operaciones/qa/$paso.sql" -Raw -Encoding UTF8 | Set-Clipboard
}
explorer.exe $copia.FullName
PasoZH estado
```

**Exige** nueve archivos de mantenimiento verificados y una fila SQL con pausada y titular_pendiente verdaderos, limpieza, ventana y bucket_publico falsos, permisos_qa, sesiones_qa y publicadas en cero, cuentas_qa y borradores_qa en uno, totp_qa y objetos en dos. Si sigue abierta A, cerrar sesión y ejecutar `PasoZH 02-pausar` en SQL Editor antes de volver a leer el estado. Si ya figura limpieza, no reabrir. Nunca pasar a B con incidencias de identidad, sesión o respaldo.

## 2 · Operador, verificar las dos copias sin abrir permisos

1. En Authentication → Users coteja el correo y UID de pruebas con tu registro. Conserva ambos en privado. En PowerShell ejecuta `PasoZH copia-b` y pega en SQL Editor. Copia únicamente el valor completo de la celda copia_qa. No lo envíes ni lo pegues en la terminal. Es información privada codificada.
2. Ejecuta el siguiente bloque. En Storage → zh-coberturas descarga los originales del único borrador a la carpeta abierta como **1.webp** y **2.webp**. Comprueba las imágenes visualmente. Evita dejar copias en Descargas.

```powershell
$celda = (Get-Clipboard -Raw).Trim()
if ($celda -cnotmatch '^[0-9a-f]{64}\.[A-Za-z0-9+/]+=*$') { throw 'Copiar solo la celda' }
[IO.File]::WriteAllText("$base/copia/copia.txt",$celda,[Text.Encoding]::ASCII)
Remove-Variable celda
Set-Clipboard -Value 'ZH'
```

3. Tras guardar las fotos, proporciona localmente la ruta de una carpeta existente en la segunda unidad cifrada. El programa crea una subcarpeta y verifica ambas copias.

```powershell
$uidQA = (Read-Host 'UID de pruebas comprobado en Users').Trim()
$unidad = Read-Host 'Carpeta privada de la segunda unidad sin comillas'
if (-not (Test-Path -LiteralPath $unidad -PathType Container)) { throw 'Revisar unidad' }
$segunda = Join-Path (Resolve-Path -LiteralPath $unidad).Path ("ZH-" + [guid]::NewGuid())
node scripts/qa/cierre.mjs $copia.FullName $uidQA $segunda
if ($LASTEXITCODE) { throw 'No continuar con la limpieza' }
PasoZH 02-pausar
```

Exige **SEGUNDA_COPIA_VERIFICADA** y **COPIA_QA_OK**. Deja 02 pegado en una pestaña de emergencia. Conserva las rutas y ambos manifiestos. El respaldo incluye la ficha, metadatos y WebP. No restaura credenciales ni autenticadores. La copia editorial completa con `respaldo-editorial.sh` y `fotos.mjs` requiere un operador con libpq y Bash en Linux o WSL y un destino privado nuevo. No ejecutes Bash como PowerShell ni pongas claves en la terminal.

## 3 · Operador, medios y ventana B

En Edge Functions → medios → Code, coteja las huellas SHA-256 de los archivos originales exportados en UTF-8 con LF. Mantén Verify JWT encendido. Conserva el código previo en privado. Si ya coinciden, omite la sustitución. Si cambia el codec, detente. Solo si falta la revisión de index.ts copia con el bloque siguiente, sustituye únicamente ese archivo, despliega y verifica de nuevo la integridad. Ante fallo vuelve al index anterior y no abras B.

```powershell
$indice = 'supabase/functions/medios/index.ts'
if ((Get-FileHash $indice).Hash -ne '02ca46ae0025fab95945ca2a7da53e3df24f12450798eca5621ee192b55364cf') { throw 'Revision desconocida' }
Get-Content $indice -Raw -Encoding UTF8 | Set-Clipboard
```

- codec.js debe conservar `8ab26045b25b34b27a8b0e45705a45322414172b826f25d978af2a41009a7343`.
- Si cambió index.ts, en Test verifica OPTIONS 204 con origen `https://zonahidalgo.github.io` y POST con cuerpo `{}`, Content-Type application/json, mismo Origin, apikey pública legacy anon y Authorization Bearer con esa misma anon. Exige 401 con ejecución de la función. No uses claves privilegiadas.
- Abre [el panel temporal](https://zonahidalgo.github.io/zh-validacion/admin/) en un perfil propio sin otras pestañas del mismo dominio. Confirma que solo hay páginas de confianza en zonahidalgo.github.io. Ambas rutas comparten origen y el prefijo de sesión no aísla scripts. Debe seguir en modo validar-qa. Si fue retirado, en ZonaHidalgo/zh-validacion → Actions → Panel temporal → Run workflow usa validacion y validar-qa. No uses habilitar todavía.

**Solo al estar listo** copia `Get-Content -LiteralPath "$base/copia/03-verificado.sql" -Raw -Encoding UTF8 | Set-Clipboard`, pega en SQL Editor y ejecuta. Exige QA_LIMPIEZA y anota la hora límite. Tienes 30 minutos. El vencimiento bloquea escrituras, pero aún debes ejecutar 02.

1. Entra con QA y MFA. Reabre QA-F6. Confirma dos fotos. Quita 2 y 1, añade las dos copias en orden inverso y guarda como borrador. Reabre y verifica ambas imágenes, dos objetos y cero publicaciones con `PasoZH estado`. No publiques ni guardes otras fichas.
2. Elimina solo QA-F6 desde el panel. Cierra sesión. **Al terminar o ante cualquier incidencia ejecuta 02 inmediatamente**. Exige QA_SIN_PERMISO, titular 1 y permisos, sesiones, borradores y objetos en cero. Si algo difiere, conserva el respaldo, no elimines cuentas ni reintentes escrituras. Anota hora, operación y estado HTTP sin compartir enlaces ni datos privados.
3. Con los resultados correctos, vuelve a cotejar correo y UID de prueba contra el respaldo. En Authentication → Users elimina solo esa identidad temporal. Esta baja es irreversible. No edites auth ni storage por SQL. Ejecuta `PasoZH 04-finalizar` y exige QA_CERRADA. Ejecuta `PasoZH 00-copia-editorial` y exige BASE_OK. Guarda la fila en privado y compara el SHA-256 con la base previa. Si no existe esa evidencia, concilia con el responsable antes de continuar.

## 4 · Operador, comprobar seis módulos en una consulta

En PowerShell usa `PasoZH 05-ensayar-modulos` y pega el contenido completo en SQL Editor después de 04 y antes del primer acceso del titular. Resultado único esperado **CINCO_BORRADORES_Y_CONTACTO_AISLADO_OK**. Si el editor no muestra la fila o falla, no lo des por validado. Ante transacción abortada ejecuta ROLLBACK en la misma sesión. No desactives disparadores ni liberes espacios borrando registros.

| Módulo | Datos internos del ensayo | Comprobación y retirada |
|---|---|---|
| Agenda | Sala de ensayo, 5 abril 2030 a las 12:30 | Editar título y eliminar solo el UUID nuevo |
| Videos | Identificador sintético QA000000001 sin petición a YouTube | Editar título y retirar borrador |
| Programas | Lunes de 10:00 a 10:30 | Editar descripción y retirar borrador |
| Equipo | Persona con nombre aleatorio, sin foto | Editar descripción y retirar borrador |
| Patrocinadores | Enlace HTTPS example.invalid | Editar descripción y retirar borrador |
| Contacto | Ficha temporal qa@example.invalid | Cambiar correo, rechazar correo inválido y revertir |

Los cinco borradores pasan de versión 1 a 2 en las tablas reales. Nunca se confirman. Se revierte la subtransacción y se compara el contenido de las tres tablas. Contacto carece de borrador y guarda inmediatamente. Se prueba su estructura y disparador en una copia temporal sin tocar la ficha legítima. SQL Editor no prueba el rol de navegador, RLS por sesión, los formularios ni la API de extremo a extremo. No atribuyas esas comprobaciones al ensayo.

## 5 · Operador y titular, activar a distancia

1. En Supabase → Authentication confirma registro público deshabilitado, TOTP activo, plantilla Reset password con `{{ .ConfirmationURL }}` y en URL Configuration el retorno exacto `https://zonahidalgo.github.io/zh-validacion/admin/`. Mantén Site URL hasta que la ruta definitiva funcione. En GitHub → zh-validacion → Actions → Panel temporal ejecuta **habilitar** desde validacion. Espera el éxito y revisa el acceso en un perfil nuevo.
2. Envía únicamente la dirección temporal y el [manual](manual-panel.md). El titular usa Olvidé mi contraseña, abre el mensaje en el mismo navegador y perfil, activa TOTP, fija contraseña y comprueba el acceso con el segundo dispositivo. Nunca solicites QR ni códigos. Debe ver sus seis secciones y los datos legítimos. Puede abrir formularios y cancelar. Comprueba la sesión cerrada al terminar.
3. Si se exige prueba real desde el panel con rol del titular, coordina exclusivamente borradores legítimos autorizados y sin publicación. No alteres el contacto para ensayar. Una escritura real de Contacto requiere una corrección auténtica acordada. Si falta una comprobación indispensable, conserva la portada de mantenimiento.

## 6 · Operador, salida y reversión

1. Solo con pruebas indispensables aprobadas, copia actual verificada y sin cambios concurrentes. En zona-hidalgo → Settings → Secrets and variables → Actions → Variables verifica PUBLIC_SUPABASE_PUBLISHABLE_KEY y PUBLIC_SUPABASE_ANON_KEY pública legacy del mismo proyecto, con ZH_MEDIOS_PUBLICABLE_VERIFICADA ausente mientras se conserve anon. Nunca uses service_role. Añade `https://zonahidalgo.github.io/zona-hidalgo/admin/` como retorno exacto. No añadas comodines.
2. Revisa PR #4, cabeza `50f460d684faf8c6c09499f0131ae417b7c85cc2`, CI verde y main estable `d4341db7f53ccf7a90a2e57972f3dab3568310bf`. Si cambian, vuelve a comprobar la integración. No fusiones la rama auxiliar de esta guía. Cambia Settings → Pages → Source a GitHub Actions **antes** de integrar Astro. Si se cancela antes de fusionar y main sigue exactamente en la revisión estable, puedes restaurar el origen anterior. Marca el PR listo y respeta las reglas de revisión. Fusiona solo con todos los controles cumplidos.
3. En Actions → Publicación manual de Zona Hidalgo → Run workflow selecciona main y pega en revision el SHA completo de main **después** de integrar. Puedes obtenerlo con `git ls-remote origin refs/heads/main`. Para comprobar primero la salida estable usa destino mantenimiento y revisa Pages. Luego usa astro con la misma revisión. Solo se publica dist. Si algo falla después de integrar, no vuelvas a servir la raíz de main. Ejecuta mantenimiento con la revisión aprobada, verifica radio, YouTube y /admin/ ausente. Suspende recuperaciones hasta tener destino válido. La reversión web conserva datos y no revoca sesiones.
4. Comprueba [portada](https://zonahidalgo.github.io/zona-hidalgo/) y [panel definitivo](https://zonahidalgo.github.io/zona-hidalgo/admin/) en móvil y escritorio. Revisa radio, YouTube, enlaces, secciones, fotografías legítimas disponibles, acceso del titular con MFA y cierre. Si faltan fotos públicas no des por validada su lectura. Cuando esté operativo fija Site URL en la URL del panel definitivo. Con el titular comprueba el retorno de recuperación definitivo en el mismo perfil, sin compartir credenciales.
5. Con acceso definitivo validado, cierra sesiones temporales. En zh-validacion ejecuta **retirar**, comprueba el aviso de cierre y elimina el retorno temporal y los locales sin uso. Conserva respaldos cifrados e historial. Entrega al titular solo el manual y el enlace definitivo.
