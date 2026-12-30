# Fase 6 · Activación privada del propietario

> Registro histórico. Consulta la [auditoría de la candidata](auditoria-rc.md) y el [control de entrega vigente](entrega-fase-6.md) para conocer el estado, las claves públicas necesarias y la reversión. No repitas las migraciones.

**Actualización.** GitHub ya contiene `ed5720a` en `test/panel-local-fase-6`. Seguir el [control de entrega](entrega-fase-6.md) para la secuencia vigente. El texto siguiente conserva el estado anterior a esa subida.

**Avance estimado del 80 %.** La activación se completó en aislamiento. El proyecto real aún no tiene usuarios. La siguiente decisión es autorizar la actualización de la rama de pruebas y coordinar la activación con el titular. Costo adicional de **$0 MXN**.

## Estado y resultados

**Supabase alojado.** Una consulta MCP de solo lectura confirmó cero usuarios, administradores y factores TOTP verificados, cero tablas del chat en Realtime y el bucket privado. El operador ya confirmó las migraciones, el rechazo anónimo HTTP 401 de medios con JWT activo, el registro cerrado, Gmail SMTP y la vista local de Windows. Sigue pendiente comprobar la entrega real del correo. No se enviaron mensajes reales, crearon cuentas reales ni cambiaron permisos o infraestructura durante esta intervención.

**Entorno aislado.** Node 24.18.0, Chromium y servicios desechables de PostgreSQL, Auth, PostgREST, Storage y Mailpit. El navegador usó el retorno exacto del puerto 3000, con solicitudes dirigidas a servicios locales. Los casos de compatibilidad con instalaciones anteriores se complementaron con el lote de seis migraciones y MFA obligatorio para probar el alta.

| Comprobación | Evidencia en aislamiento |
| --- | --- |
| Sitio y panel | Astro sin diagnósticos, 38 pruebas unitarias y 21 de regresión en Chromium aprobadas. Seis comprobaciones de axe sin infracciones detectadas en portada habitual, Navidad y acceso a 390 y 1440 px con el servicio inaccesible. |
| Alta y contraseña | Registro rechazado por signup_disabled. Creación individual sin invitación, UID vinculado con 04, correo capturado, canje PKCE y TOTP antes de la contraseña. Se rechazaron el código incorrecto y la contraseña anterior. Cero sesiones al terminar. |
| Recuperación | Se distinguen límite de solicitudes y fallo de envío simulado. Un perfil distinto, un enlace inválido o uno reutilizado no abren el panel. La recarga conserva el paso de activación. Se probó la recuperación con un segundo dispositivo y la revocación de la sesión anterior. |
| Acceso y datos | 23 solicitudes específicas a medios, 79 de la batería del panel, 54 de directorio y contacto y 25 de agenda y videos. Incluyen operaciones auxiliares. Se comprobaron borradores, acceso ajeno, revocación, publicación y retirada en la copia local. |
| SQL y continuidad | Reversión antes de confirmar, UID incorrecto y alta duplicada rechazados, pausa y reanudación. Se simuló la pérdida de ambos factores mediante relevo controlado. El asistente comprueba las huellas de 03 y 04, rechaza entradas inválidas y acepta los saltos de línea de Windows. |

**Correcciones.** El panel evita informar de un envío fallido como aceptado, conserva la solicitud vigente ante un enlace inválido, limpia los verificadores temporales y solicita el cierre global al cambiar la contraseña. La prueba de una foto diferida espera a que exista la URL Blob antes de decodificarla. Se mantuvieron el diseño, las migraciones y el código desplegado.

**Criterio de avance.** Base y controles SQL 25/25, medios y lecturas 15/20, panel local y asistente 15/15, identidad y recuperación 15/25, validación final 10/15. La estimación refleja trabajo pendiente. Las pruebas automatizadas no garantizan la seguridad del servicio alojado.

## Próxima sesión en Windows

**1. Actualizar la copia únicamente después de autorizar y confirmar la subida.** Punto de partida `012fbb1`. En PowerShell, desde la carpeta clonada, detén el servidor anterior con Ctrl+C y ejecuta `git status --short --branch`. Continúa solo si estás en `test/panel-local-fase-6` y la copia está limpia. No se cambiaron las dependencias.

```powershell
git pull --ff-only origin test/panel-local-fase-6
npm.cmd run panel:local
```

Abre `http://127.0.0.1:3000/` en un equipo de confianza del titular. Usa únicamente la clave publicable para **Comprobar conexión** y pulsa **Abrir acceso administrativo**. Deja el servidor abierto. No introduzcas contraseñas de Gmail, claves de servidor ni secretos de aplicación.

**2. Con autorización para la prueba real.** En Supabase → Authentication → URL Configuration → Redirect URLs agrega solo la siguiente dirección temporal, con la barra final. Guarda sin modificar Site URL, desactivar JWT, abrir el registro ni añadir comodines.

```text
http://127.0.0.1:3000/zona-hidalgo/admin/
```

**3. Operador.** Verifica identidad y correo por otra vía. Si Users ya muestra alguna cuenta, detente. En Authentication → Users → Add user → Create new user crea únicamente la cuenta acordada con una contraseña larga aleatoria de un solo uso, sin guardarla ni enviarla. Usa Auto Confirm User solo tras verificar al titular. No invites ni inicies sesión. Copia el UID de esa fila.

En otra ventana de PowerShell, en la misma carpeta, ejecuta `npm.cmd run titular:alta`. Pega el UID cuando se solicite. La herramienta valida la plantilla y prepara el SQL 04 en el portapapeles de Windows. No ejecuta consultas. Si no confirma la copia, detente. En el proyecto correcto abre SQL Editor → New query, base principal y rol postgres. Pega, coteja el UID y ejecuta todo una vez. Espera **SQL_VERIFICADO | 1 | 0 | 0 | false**. Limpia el portapapeles y su historial si está activo.

**4. Titular.** Con autorización para enviar el correo, pulsa **Olvidé mi contraseña** una sola vez. Abre el mensaje más reciente en el mismo equipo, navegador y perfil. Mantén la pestaña original. Activa TOTP, verifica seis dígitos y crea una contraseña única de al menos 12 caracteres. Tras el cierre, inicia sesión con un código nuevo. En Seguridad añade un segundo autenticador y pruébalo antes de retirar cualquier dispositivo. No compartas correo de recuperación, QR, contraseñas ni códigos.

**5. Cierre.** Confirmar por MCP o, en su defecto, preparar 03 con `npm.cmd run titular:verificar` y ejecutarlo en SQL Editor. Esperar **SQL_VERIFICADO | 1 | 1 | 0 | false**. Se cuentan titulares con TOTP, no dispositivos. Cerrar sesión, parar el servidor y retirar la redirección temporal al concluir las pruebas. Ante dudas sobre el resultado de 04, consultar 03. No repetir 01, 02 ni 04 a ciegas.

## Bloqueos, seguridad y trazabilidad

**Lo que falta comprobar en el servicio alojado**

- Autorización de la subida y de la activación real. La copia anterior de Windows aún carece del asistente. Se verificaron los finales CRLF en Linux. Queda por confirmar la integración con el portapapeles de Windows.
- Entrega real por Gmail, retorno exacto, primer acceso, recuperación posterior con MFA, autorización efectiva y revocación. Si el buzón no recibe el mensaje, revisar spam y el estado del envío en Auth sin reenviar repetidamente ni compartir el enlace. El SMTP personal tiene límites y su entrega no está garantizada.
- La función medios acepta el origen de Pages para las operaciones del navegador. La vista local reenvía únicamente lecturas de fotos públicas y evita reenviar sesiones de editor. No utilizarla para guardar contenido real. El resto del panel se conecta al proyecto real y sí puede modificar información después del alta.
- Pendientes una fotografía publicada con el gateway real y una prueba autorizada de edición desde un origen permitido. Mantener bucket privado, JWT activo y CORS restringido. No publicar para resolver la prueba. El operador aún debe contrastar cuotas con el Dashboard antes de aprobar la salida.

**Si se pierde acceso.** Usar el segundo autenticador. Si se pierden ambos, suspender la autorización individual y revocar las sesiones mediante una intervención aprobada. Verificar identidad por un canal independiente y revisar el procedimiento de relevo. El correo por sí solo no sustituye al segundo factor. No reabrir el registro público.

**Historial de esta intervención**

| Rama local | Commit y alcance |
| --- | --- |
| fix/recuperacion-y-sesiones-panel | `0734c2e` Retorno PKCE y cierre de sesiones. |
| chore/asistente-alta-titular | `acf9010` Asistente local para 03 y 04. |
| test/activacion-privada-fase-6 | `925e0c2` Ensayo de la activación privada. |
| fix/sql-panel-windows | `69da3f8` Compatibilidad con CRLF. |
| fix/reanudar-activacion-titular | `17b8aa9` Reanudación y limpieza de verificadores. |
| test/regresion-panel-windows | `e2c0dbe` Integridad de las plantillas. `dae3e4f` Espera de imágenes diferidas. |
| docs/continuidad-titular-fase-6 | Informe, manual y guía de operación. Incluye todas las ramas anteriores por ascendencia. |

La referencia local de origen para producción permanece en `d4341db`. Los nuevos commits siguen en Cloud. No hubo subida, PR, cambios en main ni publicación. La aprobación para continuar con las pruebas no equivale a autorizar el despliegue del sitio.
