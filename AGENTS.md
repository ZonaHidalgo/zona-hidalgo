# Instrucciones para Zona Hidalgo Radio

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) antes de trabajar con Git y [README.md](README.md) para ejecutar y comprobar el proyecto. Respeta las instrucciones adicionales aplicables a cada directorio.

## Ramas e historial

- Empieza comprobando `git status --short --branch`, las referencias locales y el punto de partida. Conserva cambios ajenos, ramas existentes, etiquetas y commits históricos.
- Reserva `main` para producción y `develop` para integración. Crea una rama local por tarea desde `develop`, salvo la base de pruebas autorizada de Fase 6, hotfix, respaldo y mantenimiento independiente. No modifiques directamente `main`.
- Usa `feature/`, `fix/`, `hotfix/`, `refactor/`, `chore/`, `docs/`, `test/`, `release/` o `backup/` según el propósito. Escribe descripciones en minúsculas ASCII separadas por guiones, sin espacios ni acentos. Para versiones usa `release/v2.0.0` como modelo.
- Los hotfix y respaldos parten de la versión estable verificada. Conserva la etiqueta histórica `respaldo/pages-b74f29c`. Mantén `feature/pagina-mantenimiento` basada en producción y separada de la migración Astro.
- Aplica Conventional Commits a cada cambio nuevo, por ejemplo `feat(galeria): incorporar visor accesible`, `fix(programacion): corregir horario` o `chore(ci): validar artefacto`. Separa las intenciones independientes. No cambies mensajes anteriores, no reescribas historial, no elimines ramas y nunca utilices force push.

## Autorización y entrega

- Requiere aprobación expresa del usuario antes de cualquier operación remota, incluso consultas de GitHub, fetch, push y creación de PR. La aprobación de una operación no autoriza otras. No integres, publiques, despliegues ni cambies la configuración remota sin autorización específica.
- Mantén la salida estática de Astro en `/zona-hidalgo/` para GitHub Pages gratuito. No contrates servicios de pago ni incluyas credenciales. Mantén Supabase Free, RLS, TOTP obligatorio, verificación JWT y Storage privado. No actives el contador real en pruebas.
- Para Astro publica únicamente el artefacto `dist/` tras la aprobación. Excluye el mantenimiento independiente. No integres Astro si Pages sigue sirviendo la raíz de `main`. Sigue el procedimiento de respaldo y reversión de docs/entrega-fase-6.md.
- Revisa los cambios preparados y ejecuta las comprobaciones pertinentes. Informa de la rama, los commits, las pruebas realizadas, las limitaciones y las aprobaciones pendientes. Distingue siempre las referencias locales del estado remoto verificado.
