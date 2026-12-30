# Fase 6 · Validación del panel

## Alcance

El responsable confirmó el guardado de la cobertura alojada después del Script 02c. La sentencia que registraba la ficha sin WHERE en el disparador temporal había activado safeupdate. Los registros previos mostraban dos cargas correctas y la compensación tras el rechazo de la inserción. Esta revisión deja intactos el borrador, sus archivos, el propietario y las protecciones temporales. No se consultó el estado remoto ni se abrió otra ventana.

El aviso de horario en Equipo y Patrocinadores procedía del tratamiento común de errores de perfiles. Los textos de Agenda y Videos agrupaban fallos distintos. Esos mensajes no acreditan ningún rechazo concreto de PostgreSQL. El perfil temporal limita las escrituras a la prueba de Coberturas.

## Código y pruebas

- `src/admin/validar.ts` comparte normalización, reglas de campo, asociación de errores, foco y detección de cambios. Se usa desde acceso, seguridad, editor, cartelera y perfiles. Los formularios se preparan antes de insertarlos en el documento. La prueba comprueba que se detecten los cinco campos de una cobertura vacía.
- `src/admin/errores.ts`, `coberturas.ts`, `directorio.ts` y `cartelera.ts` traducen motivos conocidos, controlan las respuestas y evitan escrituras fuera del alcance QA. Nunca se imprime el detalle del proveedor. Si se pierde la respuesta hay que consultar la lista antes de reenviar.
- `src/styles/panel.css` contiene los estados de validación. La animación institucional se conserva. `supabase/functions/medios/index.ts` aplica comprobaciones independientes y entrega motivos acotados. No se modificaron migraciones ni políticas de acceso.
- `scripts/activacion/preparar.mjs` y `temporal.yml` incluyen los estilos y fijan el árbol del panel con el parche aplicado. El artefacto local de ocho archivos se construyó con clave sintética. Este proceso no instala la función medios.

| Módulo | Evidencia aislada |
| --- | --- |
| Coberturas | Validación, dos WebP, borrador, lectura, publicación sin retransmitir imágenes, retirada, enlace anterior y eliminación local |
| Agenda | Fecha inválida y evento pasado diferenciados, hora de Ciudad de México, edición, visibilidad, versión y eliminación. Rechazo QA simulado con datos conservados |
| Videos | Rechazo de dominio engañoso, normalización de enlace corto, alta, edición, publicación y baja |
| Programas | Selección de días, horario nocturno, solapamientos y ciclo de edición |
| Equipo | Nombre, biografía, imagen opcional y ciclo editorial |
| Patrocinadores | Sitio opcional HTTPS y ciclo editorial |
| Contacto y redes | Validación de medios y perfiles, actualización versionada y bloqueo de cambios sin permiso. Es un registro único |
| Acceso | Pruebas con cuentas efímeras, correo local y segundo factor. No se usó el SMTP alojado |

## Reproducción local

Linux, Docker Compose, GCC, Node 24, Deno y Chromium. Ejecutar en serie desde una copia sin configuración real. Las pruebas crean y retiran sus propios contenedores. La bandera de protección debe estar presente en los tres comandos. El instalador solo actúa en el contenedor de prueba. Comprueba la huella SHA-256 antes de compilar y admite un archivo ya descargado en ZH_SAFEUPDATE_C. Verifica el rechazo de UPDATE y DELETE sin filtro antes de utilizar PostgREST.

```bash
npm run check
npm test
deno check --no-config supabase/functions/medios/index.ts
deno run --no-config --allow-env=SUPABASE_URL,SUPABASE_PUBLISHABLE_KEYS,SUPABASE_SECRET_KEYS tests/seguridad/codec-edge.mjs
node scripts/demo.mjs && node tests/demo/verificar.mjs
export ZH_SAFEUPDATE=1
npm run test:directorio
npm run test:actualizacion
npm run test:integracion
```

Los escenarios de interfaz en Firefox y WebKitGTK usan datos simulados en el navegador. Chromium también se conecta a los servicios locales. Las pruebas de fallos inducidos de medios usan respuestas simuladas. Los análisis automáticos de accesibilidad no sustituyen una revisión con lector de pantalla.

## Siguiente sesión alojada, solo con autorización

1. Conservar la pausa. Consultar solo recuentos de permisos, sesiones, borradores, objetos y protecciones. Detenerse ante diferencias con el cierre registrado. No ejecutar 02a sobre la ficha existente ni reutilizar scripts de alta o limpieza.
2. Tras autorización específica, preparar en una copia limpia el paquete temporal y contrastar el árbol con el flujo. Conservar la revisión anterior como reversión. Autorizar aparte cualquier actualización de medios. Verificar la ruta HTTPS, integridad, JWT, CORS y almacenamiento privado antes de iniciar sesión.
3. Para validar los demás módulos sin cambios reales, usar una sesión autorizada de lectura con MFA y bloquear escrituras desde el navegador de prueba además de las protecciones vigentes. Si no hay acceso de lectura permitido, mantener la pausa y continuar en aislamiento. Revisar formularios vacíos, errores, foco, conservación y bloqueo QA. Comprobar que no se emitieron escrituras de contenido ni de Storage.
4. Cerrar sesión y contrastar los mismos recuentos. No incluir datos personales ni tokens en evidencias. Si hay discrepancias, detenerse, conservar la evidencia y retirar la revisión temporal según la autorización disponible. Las pruebas de persistencia de los demás módulos permanecen en la copia aislada. Cualquier escritura alojada o Etapa B requiere un alcance y permiso independientes.

## Evidencia de esta revisión

- Astro revisó 97 archivos sin diagnósticos. Vitest pasó 77 pruebas en ocho archivos. Deno verificó tipos y el contrato de medios con servicios simulados.
- El análisis automático en Chromium cubrió 11 vistas a 320, 390 y 1440 píxeles sin infracciones detectadas en las reglas seleccionadas. Firefox a 390 y WebKitGTK a 447 verificaron el recorrido editorial simulado.
- Con PostgreSQL y PostgREST aislados se verificaron 31 solicitudes de Agenda y Videos y 60 de Directorio y Contacto. Las pruebas incluyen rechazos esperados. Las solicitudes de prueba que evaluaban permisos sin filtro ahora acotan el registro para distinguir RLS del rechazo previo por safeupdate.
- La integración móvil aislada verificó el enlace PKCE capturado en el buzón local, TOTP, cambio de contraseña, pérdida del permiso de la sesión anterior, nueva sesión AAL2 y cierre.
- El árbol esperado de la fuente temporal tras aplicar el parche es `cf3a9b0298f4ef9100a345231e88f11d075e212f`. El artefacto local incluye el mensaje de restricción QA y los estilos de error. La actualización posterior del selector SVG produjo los mismos ocho archivos con idéntica configuración local. Consultar las evidencias del despliegue temporal en la guía de activación.
