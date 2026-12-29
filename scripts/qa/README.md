# Rotación de la cuenta de prueba de diciembre

Utilidad independiente de Node 24, fuera de Astro y Pages. Ejecutar `node scripts/qa/rotacion.mjs` en un equipo de confianza y abrir la URL aleatoria de loopback en una ventana privada sin extensiones. La consola solo recibe la URL local. La consulta de la pantalla es de lectura y devuelve datos personales de QA para uso local. No compartirlos. Confirmar la dirección antes de iniciar sesión. No usar cuentas del propietario ni claves privadas.

El navegador solo conecta con Auth del proyecto fijado. Usa la clave publicable y sesiones de usuario en memoria. No escribe en tablas editoriales, no habilita QA ni usa permisos de servicio. El servidor local no recibe los formularios. Las operaciones de cierre afectan a todas las sesiones de la identidad de pruebas. Detener el proceso con Ctrl+C al finalizar. Cerrar la pestaña no equivale a revocar la sesión.

| Acceso con código nuevo | Operación |
|---|---|
| Respaldo | Registrar Principal QA 2 |
| Principal QA 2 | Retirar Principal |
| Principal QA 2 | Registrar Respaldo QA 2 |
| Respaldo QA 2 | Retirar Respaldo |
| Principal QA 2 | Verificar el estado final y cerrar sesiones |

Conservar todas las entradas hasta que el control final dé dos factores nuevos, cero anteriores, cero pendientes, cero sesiones y cero permisos QA. No activar el script de reanudación anterior, que exige los nombres antiguos. Si se interrumpe, volver a obtener el control local con la consulta de la pantalla. El asistente detecta el paso según la lista real de factores. Un QR pendiente de este flujo solo se puede descartar tras verificar otro factor. Si queda un estado inesperado, detenerse y comprobar la cuenta antes de continuar. No compartir ni guardar capturas del QR.

La prueba `bash tests/seguridad/rotacion.sh` usa Docker, GoTrue y Chromium locales con red del navegador interceptada, datos sintéticos y correo de prueba local. No ejecutarla contra proyectos alojados.
