# Activación a distancia de la cuenta ya vinculada

Estado comunicado por el operador: un administrador, cero TOTP, chat fuera de Realtime y bucket privado. No repetir el alta, las migraciones ni la vinculación. El panel temporal y su retirada requieren autorización. El ensayo local no envía correo real.

## Operador

1. Confirmar que la cuenta de GitHub ZonaHidalgo controla el origen `https://zonahidalgo.github.io`, sin dominios personalizados ni aplicaciones no confiables bajo ese origen. En Pages todas sus rutas comparten el almacenamiento del navegador y el alcance de CORS. El formulario será público. Sesión, PKCE y canal del SDK llevan un prefijo independiente. Esta separación previene colisiones accidentales, pero cualquier script del mismo origen merece la misma confianza. Usar una ventana de validación breve y un perfil de navegador de confianza. Si se necesita que incluso el formulario sea privado, no habilitar Pages.
2. El repositorio público `ZonaHidalgo/zh-validacion` ya existe. Confirmar autorización y acceso de escritura al repositorio nuevo. No activar servicios de pago. La preparación local `dist-privada/zh-validacion` contiene exclusivamente el empaquetador y un workflow manual, en la rama `validacion`. Solo está autorizada la subida de esa rama al repositorio nuevo. No hay que subir cambios al repositorio principal.
3. En el repositorio temporal, **Settings → Secrets and variables → Actions → Variables**. El operador ya configuró `PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Revisar solo si falla la compilación. Nunca usar una clave privada. Tras la primera subida, verificar la rama predeterminada validacion, seleccionar **Settings → Pages → Source → GitHub Actions** y comprobar HTTPS. En **Actions → Panel temporal → Run workflow** elegir validacion y habilitar. La acción lee el código de la candidata pública fijada por SHA. Solo sirve el panel y sus recursos. Usa un ejecutor estándar en el repositorio público. Si el plan indica cargos, detenerse.
4. Confirmar que la ruta del panel contesta sin cambiar de dominio, la portada de mantenimiento sigue intacta y la raíz temporal no contiene el sitio. En **Supabase → Authentication → URL Configuration → Redirect URLs** agregar exactamente `https://zonahidalgo.github.io/zh-validacion/admin/`. No usar comodines ni cambiar Site URL. Evitar retornos de pruebas que ya no estén en uso. Conservar la plantilla de recuperación con `{{ .ConfirmationURL }}`. No cambiar JWT, origen de medios, políticas, MFA ni bucket.
5. Comunicar al propietario solamente la dirección del panel. El propietario inicia la recuperación desde su equipo. No acceder a su correo ni interceptar el enlace. Verificar por MCP de lectura o con el SQL 03 existente que el resultado cambie a un administrador con TOTP, sin alteraciones de chat o Storage.

## Propietario

Abre el enlace en tu navegador habitual. Pulsa **Olvidé mi contraseña** y pide un solo mensaje al correo registrado. Abre el mensaje más reciente en el mismo dispositivo, navegador y perfil. Evita el visor de la aplicación de correo. Si se abrió en otro perfil, vuelve al navegador original y solicita un enlace nuevo si es necesario.

Pulsa **Activar verificación**. Usa el QR con tu autenticador o **Usar clave manual en este teléfono** si dispones de un único dispositivo. Confirma los seis dígitos, elige tu contraseña de al menos 12 caracteres y vuelve a entrar con un código nuevo. Configura un dispositivo de respaldo en **Seguridad** si lo tienes. No compartas el enlace del correo, códigos, QR ni contraseñas.

## Fotografías y cierre

Solo con autorización para la prueba en la base real y respaldo verificado, crear una cobertura desechable con dos imágenes propias sin datos personales y un enlace de YouTube válido. Guardar **como borrador**, abrir de nuevo con el lápiz y comprobar ambas imágenes. Eliminar solo la ficha de prueba si se autorizó su limpieza. Verificar la retirada y que no haya objetos residuales. Un borrador no demuestra la lectura anónima de una foto publicada. Para esa comprobación se requiere contenido autorizado para publicación. El propietario debe cerrar sesión y cerrar las pestañas.

El operador debe eliminar la URL temporal exacta de Supabase y ejecutar **Panel temporal → retirar**. Comprobar en un navegador limpio el aviso de cierre, la ausencia del JavaScript anterior y la portada de mantenimiento. Después usar **Settings → Pages → Unpublish site** si está disponible y retirar la variable pública temporal. Conservar repositorio y rama. El cierre es manual y no revoca sesiones por sí solo. Si hay un fallo de seguridad, detener el ensayo y gestionar las sesiones afectadas con autorización.

## Reproducción técnica

La rama local de trabajo contiene `scripts/activacion/preparar.mjs` para crear una vez la copia Git independiente y sin remotos. El empaquetador exige la revisión 70464b300531d4baec91439bc04287e1119f5449 y un destino nuevo. La salida contiene siete archivos. Cualquier recurso adicional inesperado, clave de servidor o ruta de la portada debe bloquear la salida.

En Linux ejecutar `npm run test:remoto` con los prerrequisitos del ensayo de titular. Prueba Chromium móvil, GoTrue, PostgreSQL, Mailpit, PostgREST, Deno y Storage efímeros. Se interceptan las URL de Pages y del proyecto. El código original de medios usa su regla de origen de Pages, con transporte de prueba limitado a loopback. El gateway alojado, TLS, Gmail, la configuración efectiva del dominio y la ejecución real de Actions quedan pendientes. No se habilitan excepciones en producción.
