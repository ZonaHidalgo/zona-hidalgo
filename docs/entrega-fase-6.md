# Zona Hidalgo 2.0 · Control de entrega

**Estado de preproducción.** La rama de pruebas de GitHub llegó a `ed5720a`. La web permanece en mantenimiento. Los ensayos posteriores y el flujo de publicación están en ramas locales. La activación real, las escrituras de prueba y la publicación requieren autorización. Costo adicional de esta intervención de **$0 MXN**.

## 1. Continuar desde Windows

Detén el servidor anterior con Ctrl+C. Abre PowerShell en la carpeta clonada y ejecuta `git status --short --branch`. Continúa únicamente en `test/panel-local-fase-6` con la copia limpia. Ejecuta una línea a la vez.

```powershell
git pull --ff-only origin test/panel-local-fase-6
git rev-parse --short=7 HEAD
npm.cmd run panel:local
```

Espera `ed5720a` antes de iniciar el servidor. No cambiaron las dependencias. No necesitas descargar archivos de Cloud, instalar la CLI de Supabase ni abrir un túnel.

**Para practicar con fotografías ahora.** Abre `http://127.0.0.1:3000/demo/` en la misma computadora, pulsa **Explorar el panel** y crea una cobertura con imágenes de prueba. Puedes guardar, previsualizar, modificar, publicar dentro de la demo y eliminar. Los cambios permanecen en el navegador. Usa una ventana privada separada y ciérrala al terminar para descartar los datos. No introduzcas claves ni información personal.

**Para la futura activación real.** Abre `http://127.0.0.1:3000/` en la computadora del titular. Usa solo la clave publicable en la pantalla de conexión. Pulsa **Comprobar conexión** y **Abrir acceso administrativo**. Este panel sí conecta con datos reales. Reserva las ediciones para el ensayo autorizado.

### Direcciones de autenticación

| Uso | Valor exacto |
| --- | --- |
| Portada de GitHub Pages | `https://zonahidalgo.github.io/zona-hidalgo/` |
| Panel, Site URL final y Redirect URL final | `https://zonahidalgo.github.io/zona-hidalgo/admin/` |
| Redirect URL temporal para Windows | `http://127.0.0.1:3000/zona-hidalgo/admin/` |
| Origen CORS de la función alojada | `https://zonahidalgo.github.io` |

En **Authentication → URL Configuration**, durante el ensayo autorizado agrega únicamente el retorno temporal a **Redirect URLs**. Mantén el Site URL actual hasta preparar la salida. Para el lanzamiento, agrega la dirección final exacta a Redirect URLs y úsala como Site URL al habilitar la ruta definitiva. El panel procesa el código PKCE y requiere el mismo navegador y perfil. No añadas comodines, parámetros, fragmentos ni una ruta adicional de recuperación.

## 2. Validaciones antes de entregar al propietario

**Resultados comprobados en aislamiento.** El panel de escritorio con segundo factor y la portada móvil usaron PostgreSQL, Auth, Storage y la función medios locales. El ensayo rechazó solicitudes sin JWT, con firma inválida, de otro origen y de un visitante que intentaba abrir un borrador. Se verificaron dos WebP, sustitución, rechazo de la versión anterior, retirada parcial, regreso a borrador, eliminación y retrato de equipo. Al finalizar quedaron cero objetos de prueba. La demo del puerto 3000 también completó el ciclo sin solicitudes externas.

Se simuló la dirección HTTPS final con archivos compilados locales y correo capturado en Mailpit. Un enlace en otra pestaña llevó al panel, se retiró el código de la URL y se solicitó TOTP. La prueba automática `npm run test:prepublicacion` usa servicios efímeros en Cloud y mantiene intacta la salida de publicación. La verificación de firma local es una simulación del gateway. Faltan comprobar el gateway de Supabase y la entrega por Gmail.

La plantilla **Reset password** debe conservar el enlace de confirmación generado por Supabase, `{{ .ConfirmationURL }}`. No pegues la dirección del panel en lugar del enlace firmado. Retira el retorno temporal al concluir las pruebas. Si se revierte la publicación, suspende las solicitudes de recuperación hasta disponer de un destino operativo y autorizado.

### Lista indispensable

- [ ] **Operador.** Confirmar autorización para el alta y el envío al titular, identidad por otro canal, registro y accesos anónimos desactivados, correo activo, mínimo 12 caracteres, TOTP habilitado y retorno temporal exacto. Si ya existe alguna cuenta, detener el alta y revisar.
- [ ] **Operador.** En Authentication → Users → Add user → Create new user crear solo la cuenta acordada. Usar una contraseña inicial aleatoria, larga y desechable. Autoconfirmar solo tras verificar el correo. No enviar invitación ni iniciar sesión. En otra ventana de PowerShell ejecutar `npm.cmd run titular:alta` y pegar únicamente el UID solicitado. Verificar proyecto, correo y UID antes de ejecutar el SQL 04 en SQL Editor una vez. Limpiar el portapapeles después. Esperar `SQL_VERIFICADO | 1 | 0 | 0 | false`.
- [ ] **Titular.** Usar **Olvidé mi contraseña** una vez. Comprobar la recepción real, abrir el enlace en el mismo perfil y equipo, activar TOTP, definir la contraseña y entrar con un código nuevo. Añadir un autenticador de respaldo y probarlo por separado. No enviar QR, códigos o contraseñas al operador.
- [ ] **Operador.** Verificar el resultado por MCP de lectura o con el SQL 03 preparado por `npm.cmd run titular:verificar`. Esperar `SQL_VERIFICADO | 1 | 1 | 0 | false`. No repetir los SQL 01, 02 ni un alta incierta. Verificar recuperación posterior, cierre y revocación efectiva.
- [ ] **Operador y titular.** Con autorización específica para datos de prueba, validar las fotos reales desde un origen permitido, incluida la retirada y la limpieza, sin compartir tokens. Comprobar permiso de escritura con MFA, rechazo de sesiones revocadas y privacidad de borradores. El servidor del puerto 3000 solo reenvía lecturas públicas. No abrir CORS, desactivar JWT ni hacer público el bucket.
- [ ] **Titular.** Validar contenido, horarios, equipo, contacto, radio, YouTube, vista móvil, manual y canal de soporte. Confirmar que conoce el procedimiento ante pérdida del teléfono. Registrar resultados sin datos personales. El titular solo necesita acceso al panel, a su correo y a sus autenticadores.

## 3. Publicación y reversión controladas

**Todavía sin ejecutar.** Requiere autorización expresa. No existe despliegue automático al subir la rama de pruebas. Los ensayos de publicación y reversión no cambian infraestructura.

### Preparar la salida

1. Confirmar el uso real de Supabase Free, GitHub Pages gratuito y Actions en repositorio público con ejecutor estándar. No habilitar ampliaciones de cuota ni recursos de pago. Obtener y comprobar una copia actual de la base y las fotos antes de intervenir. El respaldo histórico del chat no cubre los datos nuevos. Guardar fuera de Git los ajustes de Auth y Pages sin copiar contraseñas.
2. Revisar el último SHA de producción. Se preparó la reversión para `d4341db7f53ccf7a90a2e57972f3dab3568310bf`. Si cambió, detener la salida y actualizar y probar la copia estable. No hacer un merge directo de la rama de pruebas. En la futura rama de lanzamiento resolver el conflicto del index.html de raíz conservando la portada de mantenimiento y sus recursos, y mantener la aplicación Astro en src. Solo dist se usa para la web nueva.
3. Tras aprobar la integración, revisar el PR y la CI. Incluir el flujo manual y el script de reversión. En Settings → Secrets and variables → Actions → Variables preparar solo `PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `PUBLIC_SUPABASE_ANON_KEY` del proyecto. La segunda es la clave pública legacy anon que requiere el gateway. Nunca usar una clave de servidor. Confirmar la URL final de Auth. No distribuir la compilación de pruebas.
4. Durante la ventana autorizada, asegurar que Pages reciba exclusivamente artefactos de GitHub Actions antes de integrar código Astro en main. Si sigue publicando desde rama, evitar que exponga la raíz del repositorio. Conservar la portada previa disponible para volver atrás. Confirmar la revisión exacta aprobada de main y no permitir cambios concurrentes durante la salida.

### Publicar o volver a mantenimiento

En **Actions → Publicación manual de Zona Hidalgo → Run workflow**, seleccionar la rama main. Escribir en **revision** el SHA completo de la revisión aprobada que contiene el flujo. Elegir **astro** para publicar o **mantenimiento** para recuperar la portada. Usar el SHA aprobado de main en ambos casos. La versión estable de los archivos se fija por separado en el script. Confirmar el resultado de ambos trabajos y el enlace de Pages.

**Tras publicar**, comprobar desde una ventana limpia los recursos, el diseño, YouTube, radio, contacto, navegación móvil, acceso con MFA y el enlace real de recuperación. Probar la función medios desde el origen final solo con autorización. Si la prueba real de medios requiere ese origen y no existe todavía un entorno permitido, dejar la salida pendiente de una decisión explícita sobre la ventana de validación. No asumir que el ensayo local acredita producción.

**Ante un fallo crítico**, detener la salida. Si el sitio ya cambió, seleccionar mantenimiento con la autorización de reversión acordada. El script recupera nueve archivos por SHA-256 sin instalar dependencias. Confirmar portada, radio, YouTube y ausencia del panel en una sesión nueva. La reversión web no revoca sesiones ni restaura datos. En un incidente de seguridad, aislar y revocar el acceso afectado por el procedimiento autorizado. No reabrir el chat ni volver a ejecutar migraciones.

En el ensayo local, la secuencia mantenimiento → candidato → mantenimiento recuperó la huella inicial y el panel volvió a responder 404. Se probaron 390 y 1440 px. Se revisó el YAML localmente. La ejecución real en GitHub Actions y la actualización de Pages continúan pendientes.
