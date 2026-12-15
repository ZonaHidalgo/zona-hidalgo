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

**Excepción para la página temporal.** `feature/pagina-mantenimiento` nace de la producción estable por medio de `858d2ce`, hijo directo de `b74f29c`. Ese commit solo añadió la página temporal y sus recursos. La rama incorpora por separado el ajuste de color de la versión 2.0. No mezclar `develop` ni la migración de Astro en esta rama. Su `index.html` conserva la portada original. El documento temporal se abre desde `mantenimiento.html`.

## Commits y revisión

Usar [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) con el formato `tipo(alcance): descripcion breve`. Elegir un alcance descriptivo en minúsculas y redactar la acción en infinitivo. El cuerpo es opcional. Para un cambio incompatible, usar `!` antes de los dos puntos y explicar la incompatibilidad y la transición en el pie `BREAKING CHANGE:`.

```text
feat(galeria): incorporar visualizacion interactiva
fix(programacion): corregir calculo de horarios
refactor(arquitectura): separar la carga de contenido
style(interfaz): ajustar el contraste de la navegacion
test(navidad): validar activacion automatica
docs(readme): documentar proceso de despliegue
chore(ci): configurar integracion continua
```

Las ramas `feature/` usan normalmente commits `feat`. Las ramas `hotfix/` usan `fix`. Cada commit debe describir una sola intención verificable. Incluir las pruebas relacionadas, separar trabajo independiente y evitar archivos generados, credenciales o datos privados.

1. Comprobar la rama y los cambios locales. Preservar el trabajo ajeno. Crear la rama de tarea desde la base adecuada, por ejemplo `git switch -c fix/horarios-programacion develop` si la referencia local es la correcta.
2. Revisar `git diff`, preparar rutas concretas y comprobar `git diff --cached --check` y `git diff --cached` antes del commit.
3. Para el sitio Astro, ejecutar las comprobaciones del [README](README.md). Revisar la ruta base, teclado y pantallas móviles cuando corresponda. Para mantenimiento, comprobar el HTML independiente, los enlaces y los recursos sin depender de Astro.
4. Previa autorización remota, abrir un PR que indique objetivo, alcance, pruebas ejecutadas, pendientes, capturas si procede y reversión. Verificar el destino y revisar los cambios antes de integrar. Preservar los commits existentes y evitar reescrituras, borrados de ramas y envíos forzados.
5. Antes de adoptar las instrucciones en `develop`, revisar el PR de `chore/preparar-publicacion` hacia esa rama. Crear `release/v2.0.0` solo cuando se apruebe el candidato. No fusionar mantenimiento para activar la página temporal.

## Respaldo remoto y publicación

**Requieren autorización expresa.** Las órdenes remotas de esta sección son un plan. No ejecutarlas hasta tener permiso para la operación correspondiente. La autorización para respaldar no incluye publicar ni desplegar.

### 1. Verificar y respaldar

La última referencia local de producción es `b74f29c`. Comparar su SHA completo con el último despliegue exitoso de Pages y la punta remota de `main`. Consultar también los nombres de destino antes de crearlos.

```sh
git rev-parse 'respaldo/pages-b74f29c^{commit}'
git ls-remote origin refs/heads/main refs/heads/develop refs/heads/feature/pagina-mantenimiento refs/heads/chore/preparar-publicacion 'refs/tags/respaldo/pages-b74f29c*'
```

Si hay diferencias, detener la publicación y revisar el historial nuevo. No mover la etiqueta. Si cambió la producción, conservar también la nueva versión mediante una etiqueta anotada distinta y reevaluar la base de mantenimiento. Si existe una referencia remota distinta, reconciliarla por revisión sin sobrescribirla.

Con los destinos comprobados, respaldar primero la etiqueta anotada. Luego transferir solo las ramas autorizadas. No enviar todas las ramas o etiquetas en bloque.

```sh
git push origin refs/tags/respaldo/pages-b74f29c:refs/tags/respaldo/pages-b74f29c
git push origin refs/heads/develop:refs/heads/develop
git push origin refs/heads/feature/pagina-mantenimiento:refs/heads/feature/pagina-mantenimiento
git push origin refs/heads/chore/preparar-publicacion:refs/heads/chore/preparar-publicacion
```

Volver a consultar las referencias para confirmar los SHA. Comparar la entrada de etiqueta terminada en `^{}` con el commit, ya que la otra representa el objeto de etiqueta. Mantener la referencia estable protegida y conservar una copia independiente de la última salida pública válida.

### 2. Revisar y activar Pages

- El último origen conocido de Pages es la raíz de `main`. Astro genera la entrada en `dist/index.html`. **No integrar Astro mientras Pages publique desde la raíz.** Confirmar el origen actual y planificar el cambio de origen a GitHub Actions coordinado con la integración aprobada. Mantener GitHub Pages en el plan gratuito y no añadir servicios pagos.
- Proponer protección de `main` y `develop` con PR, comprobaciones de CI y sin borrados ni envíos forzados. Configurar el entorno `github-pages` para permitir únicamente `main` y requerir revisión humana antes de publicar. Comprobar la disponibilidad de estas opciones en el plan vigente. Si faltan controles, revisar la estrategia antes de proceder.
- `.github/workflows/ci.yml` solo verifica. `.github/workflows/pages.yml` se ejecuta exclusivamente por solicitud manual. Para poder iniciarlo desde GitHub debe estar en la rama predeterminada. Tras la revisión del candidato y la integración autorizada, seleccionar `main` e introducir en `revision` el SHA completo aprobado de esa rama. Si la referencia o el SHA no corresponden, los trabajos se omiten. Un flujo omitido no acredita una publicación.
- El trabajo de compilación usa Node 24, instalación reproducible, comprobación de tipos, Vitest, compilación y Playwright en Chromium. Verifica la existencia de la entrada, la base de rutas y la ausencia de enlaces simbólicos y rutas reservadas. Carga exclusivamente `./dist`. Solo el trabajo de publicación recibe permisos de Pages y OIDC. El YAML por sí solo no configura revisores en GitHub.
- Tras aprobar el entorno, comprobar la URL `https://zonahidalgo.github.io/zona-hidalgo/`, los enlaces históricos, estilos, imágenes, escucha y contacto. Registrar SHA, ejecución y resultado. Guardar el artefacto estable y su suma de verificación fuera del almacenamiento temporal de Actions.

### 3. Mantenimiento opcional

La página temporal requiere autorización independiente. Para revisarla, exportar solo sus archivos desde la rama estable de mantenimiento a un directorio temporal nuevo y usar `mantenimiento.html` como `index.html` únicamente dentro de la copia.

```sh
temporal=$(mktemp -d)
git archive feature/pagina-mantenimiento mantenimiento.html mantenimiento logo.jpg | tar -x -C "$temporal"
mv "$temporal/mantenimiento.html" "$temporal/index.html"
python3 -m http.server 3000 --bind 127.0.0.1 --directory "$temporal"
```

Verificar el contenido del paquete y no publicar la rama entera. El flujo Astro no admite ese paquete. Si se aprueba mostrarlo, revisar por separado el mecanismo temporal y su restitución antes de cambiar el origen de Pages.

### 4. Reversión

Ante errores de entrada, rutas, acceso a la radio o exposición de información, suspender nuevos lanzamientos y solicitar autorización para recuperar el último estado verificado.

- Para una versión Astro, preparar un PR desde una rama `hotfix/` con un nuevo commit que restaure los archivos de la versión válida, sin reescribir el historial. Verificar y publicar el nuevo SHA de `main` mediante el mismo flujo manual. No introducir el SHA anterior si ya no es la punta aprobada.
- Para volver al sitio HTML original, preparar en una rama de recuperación desde el estado vigente de `main` un cambio revisado que restaure el árbol estable guardado, incluida la entrada original y sus recursos. Tras integrar la restauración autorizada, comprobar el árbol antes de volver a elegir la raíz de `main` como origen. No intentar compilar esa versión con Astro.
- Comprobar la URL pública, registrar el resultado y trasladar las correcciones necesarias a `develop` mediante revisión. Conservar todos los respaldos.
