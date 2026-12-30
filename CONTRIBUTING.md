# Contribuir a Zona Hidalgo Radio

Esta convención se aplica a partir de la versión 2.0 ya desarrollada. Se conserva el historial anterior, incluidos los commits que no siguen esta convención, la rama `work` y la etiqueta `respaldo/pages-b74f29c`. No renombrar, reescribir, dividir ni eliminar referencias anteriores para uniformarlas.

## Ramas

| Nombre o prefijo | Punto de partida | Propósito y destino |
| --- | --- | --- |
| `main` | Producción | Versión estable. Solo recibe cambios revisados y autorizados por PR. |
| `develop` | Integración | Reúne los cambios revisados de la siguiente versión. |
| `feature/` | `develop` | Funcionalidad nueva hacia `develop`, por ejemplo `feature/galeria-interactiva`. |
| `fix/` | `develop` | Corrección ordinaria, como `fix/horarios-programacion`. |
| `hotfix/` | Revisión estable de `main` | Corrección urgente hacia `main`. Llevar el arreglo también a `develop` mediante revisión. |
| `refactor/` | `develop` | Reestructuración sin cambiar el comportamiento, como `refactor/arquitectura-astro`. |
| `chore/` | `develop` | Configuración y mantenimiento técnico, como `chore/preparar-publicacion`. |
| `docs/` | `develop` | Documentación, por ejemplo `docs/guia-editorial`. |
| `test/` | `develop` | Pruebas, por ejemplo `test/temporada-navidad`. |
| `release/` | `develop` validada | Candidato de versión, por ejemplo `release/v2.0.0`. Revisar hacia `main` y devolver a `develop` cualquier ajuste de estabilización. |
| `backup/` | Commit estable verificado | Solo cuando haga falta un respaldo de rama, por ejemplo `backup/produccion-b74f29c`. Preferir una etiqueta anotada para una referencia fija. |

Usar un prefijo y una descripción breve en minúsculas ASCII, sin espacios ni acentos, con palabras separadas por guiones. En `release/vX.Y.Z` se admiten los puntos de la versión. Validar los nombres nuevos con estas expresiones y con `git check-ref-format --branch`.

```text
^(main|develop)$
^(feature|fix|hotfix|refactor|chore|docs|test|backup)/[a-z0-9]+(-[a-z0-9]+)*$
^release/v[0-9]+\.[0-9]+\.[0-9]+$
```

En Fase 6, partir de la revisión autorizada de `test/panel-local-fase-6` y devolver allí únicamente los avances revisados. El mantenimiento se conserva por separado desde producción. Para preparar la salida seguir el [control de entrega](docs/entrega-fase-6.md).

## Revisión

- Cada cambio debe tener una sola intención. Usar Conventional Commits, por ejemplo `fix(panel): limitar la lectura de fotografías`. No reescribir mensajes antiguos.
- Comprobar el origen, rama y estado de Git. Nunca forzar una subida ni borrar ramas o respaldos. Obtener autorización para cambios remotos, publicación, usuarios y datos reales por separado.
- Usar Node de `.nvmrc`. Ejecutar `npm ci --ignore-scripts --include=optional`, `npm run check:cadena`, `npm run check`, `npm test` y las pruebas pertinentes del [README](README.md).
- Revisar los cambios de acciones, permisos, scripts y lockfile antes de ejecutar código externo. No aprobar fallos de seguridad por una demo satisfactoria.
- Revisar el diff y los archivos preparados. Describir pruebas, límites y reversión en la revisión. No adjuntar trazas, QR, contraseñas, tokens, ejemplos privados ni capturas reales del propietario.
