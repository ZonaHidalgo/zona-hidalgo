# Validación temporal con un administrador de prueba

> Para un borrador ya guardado, seguir el [cierre con copia vinculada](../../../docs/activacion-remota.md). No repetir A ni ejecutar la plantilla 03 directamente. La secuencia siguiente documenta el ensayo original.

Propuesta en dos autorizaciones para el proyecto de preproducción de Zona Hidalgo. Nada se instala con las migraciones ni con GitHub Actions. No usar en un sitio abierto a edición. Estos archivos se ejecutan completos en SQL Editor como operador. Confirmar el proyecto en la cabecera. No incluir datos personales, enlaces de recuperación, secretos ni contraseñas en los scripts.

## Alcance y límites

El modelo actual no tiene un rol restringido a un borrador. La función medios valida al editor y escribe con la cuenta de servicio. Por eso 01 añade una tabla privada con RLS, una función privada de disparador y cuatro disparadores de PostgreSQL. Bloquean las escrituras normales en contacto, directorio y cartelera para todos, incluida la función de medios. En coberturas solo permiten insertar una ficha QA-F6, en borrador y con dos fotos. Las rutas de Storage se generan antes de guardar la ficha. Ante fallo comprobar objetos huérfanos y detenerse. No se modifica Auth del titular, la función es_editor, las políticas existentes, el gateway, Storage ni el sitio. La pausa de ediciones dura hasta 04.

La cuenta de prueba es una cuenta real con acceso de lectura de editor y MFA obligatorio. El límite de 90 minutos en 01 y 30 minutos en 03 bloquea escrituras en las cuatro tablas, **no revoca la cuenta ni sus sesiones**. Ejecutar 02 al acabar cada etapa o ante cualquier fallo. Si se interrumpe el trabajo, volver a comprobar el resultado. Conservar el calendario de cierre y tener 02 listo antes de abrir. No iniciar la activación del propietario hasta finalizar.

## Aprobación A

1. Confirmar autorización para copia, creación, vínculo, un correo de recuperación al buzón de QA, pruebas MFA, borrador y pausa. En SQL Editor ejecutar 00 antes del alta. Debe decir BASE_OK. Exportar la fila completa a almacenamiento privado cifrado y guardar su huella. No subir a Git. La copia incluye las cuatro tablas editoriales, sin Auth ni chat. Solo sirve en el estado inicial sin fotografías. Detenerse si faltan datos, el estado es distinto o no se puede conservar la copia.
2. En Authentication → Users → Add user → Create new user usar un buzón exclusivo verificado por el operador. Generar una clave aleatoria única de larga longitud en su gestor y usar Auto Confirm User. No invitar, editar ni reutilizar la cuenta del propietario. Confirmar destinatario y UID. Guardar el UID solo localmente. En menos de 30 minutos sustituir el único marcador de 01 por ese UID. Ejecutar 01 y comprobar QA_ABIERTA. Nunca usar el alta original del titular.
3. En un perfil limpio, abrir https://zonahidalgo.github.io/zh-validacion/admin/ y pulsar Olvidé mi contraseña. Solicitar una vez al correo de QA. Verificar recepción, remitente, dominio del enlace y retorno HTTPS exacto. Abrir en el mismo navegador, dispositivo y perfil, fuera del visor del correo. El código de retorno debe desaparecer de la barra de direcciones. El mensaje del formulario por sí solo no demuestra entrega. Activar TOTP, definir contraseña única de al menos 12 caracteres, reingresar con un código nuevo. En Seguridad → Vincular otro dispositivo registrar una segunda aplicación independiente. Cerrar sesión y entrar con Respaldo. No guardar capturas de autenticadores ni copiar tokens.
4. En Nueva cobertura usar el título exacto QA-F6, fecha, ubicación, breve descripción interna y un enlace de YouTube válido. Añadir exactamente dos fotos propias sin datos sensibles, guardar borrador y reabrir con Editar. No publicar. Comprobar ambas fotos tras recargar y el estado de medios en Edge Functions → medios → Invocations sin copiar cabeceras ni registros. Un 401 o 403 requiere detenerse sin tocar JWT ni CORS.
5. Con el panel abierto ejecutar 02. Debe mostrar QA_SIN_PERMISO y permisos_qa igual a 0. Cambiar de pestaña y regresar. El panel debe volver a pedir acceso. Confirmar con estado.sql o MCP dos factores QA, cero sesiones, un borrador, dos objetos, cero publicadas, titular pendiente igual a 1 y bucket privado. Detenerse hasta la segunda aprobación. Eliminar el permiso y cerrar una sesión son operaciones distintas.

## Aprobación B

6. Solo si se autoriza reemplazar y borrar estas imágenes, borrar este borrador y retirar la cuenta de prueba. Ejecutar 03 y comprobar QA_LIMPIEZA. Iniciar sesión con MFA, editar el borrador, quitar ambas fotos, añadir las dos en orden inverso y guardar borrador. Reabrir, comprobar el cambio y confirmar dos objetos. Eliminar solo QA-F6 y confirmar. Cerrar sesión y ejecutar 02 de nuevo. Exigir cero permisos QA, sesiones QA, coberturas y objetos. Si se abortó antes de crear un borrador y no hay archivos, omitir 03 y revisar la baja por separado.
7. En Authentication → Users cotejar correo y UID exactos guardados en el paso 2. Solo entonces eliminar esa identidad de prueba con la interfaz de Auth. No borrar filas de auth ni de storage a mano. Ejecutar 04 para retirar exclusivamente los controles de QA. Esperar QA_CERRADA y repetir 00, comparando SHA-256 con el original. Confirmar una sola identidad, un administrador, cero sesiones y cero factores del propietario. Eliminar únicamente los códigos de prueba de los autenticadores tras verificar el cierre. Retirar el panel temporal en una operación autorizada aparte cuando ya no sea necesario.

Ante incidencias usar 02 y detenerse. No repetir escrituras si una respuesta es incierta. estado.sql permite comprobar el estado entre 01 y 04. Si quedan archivos no ejecutar limpiezas generales, revisar las rutas exactas con el operador. Ante un error de transacción usar ROLLBACK solo si sigue abierta. Tras COMMIT usar el procedimiento de cierre.

## Reproducción en aislamiento

Ejecutar desde la raíz de la candidata en Linux con Docker Compose, Node, Deno y Chromium, sin credenciales alojadas ni copias reales.

```sh
ZH_QA=1 ZH_REMOTO=1 ZH_TITULAR=1 ZH_INTEGRACION=1 bash tests/seguridad/local.sh
```

El transporte usa loopback, GoTrue, Mailpit, PostgREST, PostgreSQL, Storage y Deno. La prueba de restauración usa datos sintéticos, pg_dump y lecturas WebP comparadas por SHA-256. No recupera cuentas de Auth. El gateway de Supabase, Gmail y los dos dispositivos físicos requieren una validación real.

## Interrupción antes de la etapa B

Si se desconoce el resultado de 01, consultar primero `select to_regclass('zh_privado.prueba_f6') is not null as instalada;`. El alta del Dashboard es independiente. No crear otra cuenta. Si la respuesta es falsa, no hay instalación que pausar. Si es verdadera, ejecutar 02 aun si no se llegó a configurar MFA. La pausa quita el permiso de editor y conserva las cuatro restricciones de escritura. Cerrar las pestañas con sesión después de comprobar la salida del panel.

Solo si hay que cancelar la prueba y liberar la edición sin borrar nada, terminar las operaciones de fotos en curso, verificar que queda un único titular con MFA obligatorio y cero permisos QA, y ejecutar 02b-interrupcion.sql. Esta salida excepcional desactiva exclusivamente los cuatro disparadores temporales de QA. No concede ni revoca sesiones de Auth, no borra el borrador, no elimina cuentas y no altera los controles previos. Confirmar EDICION_LIBERADA. Si hay un error de bloqueo, resolver la transacción abierta y verificar de nuevo. Mientras estén desactivados, 03 rechazará la reapertura. Antes de reanudar se requiere autorización de B, revisar los cambios desde la pausa y restablecer los cuatro disparadores temporales para la limpieza. Si no hubo datos de prueba se puede proceder a la baja autorizada y a 04 tras comprobarlo.

Prueba específica sin red con Docker y la imagen local de PostgreSQL 17 disponible en la pila de pruebas. Ejecutar `bash tests/seguridad/interrupcion-qa.sh`. Usa las migraciones reales y tablas auxiliares simuladas de Auth y Storage.

### Pausa por fallo de guardado y reanudación controlada

Cerrar la sesión de prueba y ejecutar 02 incluso si venció el plazo. Si el panel no responde, priorizar 02. Confirmar con estado.sql que el titular conserva MFA, la ventana está cerrada, permisos_qa y sesiones_qa son cero y el bucket es privado. Si quedan sesiones, cerrar las de la **cuenta temporal identificada** desde Auth con el responsable. No borrar cuentas. Detenerse ante discrepancias.

- Con un borrador y dos objetos, verificar que son los de la ficha. No repetir el alta. Mantener la pausa hasta recibir autorización para B.
- Sin borrador ni objetos, con dos TOTP verificados y cuatro protecciones activas, 02a-reanudar.sql permite repetir únicamente A durante 20 minutos **tras nueva autorización expresa**. Cotejar la identidad antes de ejecutar. Confirmar QA_REANUDADA. Ejecutar 02 al terminar o al primer error. Nunca programar la reapertura.
- Si hay objetos sin ficha, un resultado ambiguo o una protección desactivada, conservar el estado para conciliación. No usar limpieza automática, 01 ni migraciones. Una respuesta perdida puede ocultar una escritura confirmada.

Para ensayar en la pila efímera, la variable de proceso ZH_QA=1 activa la validación previa del paquete temporal durante su compilación. Exige QA-F6, borrador y dos fotos antes de subir. No cambia el paquete ya desplegado. Estas condiciones complementan los disparadores. Una respuesta HTTP 400 por sí sola no identifica la restricción que falló. Registrar solo hora con zona, estado HTTP, operación y contadores. No copiar cabeceras, enlaces de recuperación ni cuerpos con fotografías.

La prueba independiente `node tests/seguridad/interrupcion-acceso.mjs` usa Chromium y respuestas simuladas. Comprueba indisponibilidad al validar permisos, límite de intentos al cambiar la contraseña y cierre ante permiso denegado.
