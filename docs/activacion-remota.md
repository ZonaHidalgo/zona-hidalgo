# Activación a distancia de la cuenta ya vinculada

Para la sesión actual usa la [guía única de cierre](cierre-controlado.md). Incluye el control de identidad, copias, pausa, retirada de QA, ensayo transaccional, activación y salida. Mantén el panel en modo validar-qa hasta completar la retirada.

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
