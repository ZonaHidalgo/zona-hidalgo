# Zona Hidalgo Radio 2.0

Sitio público de la estación independiente de Tepeapulco, Hidalgo. Astro genera HTML estático para GitHub Pages con la base `/zona-hidalgo/`. El navegador resuelve las interacciones, el calendario y la decoración. No se requiere un servidor de aplicación, una suscripción ni una base de datos.

## Desarrollo

Usar Node 24 LTS y npm 11. En entornos que restringen la escritura en la carpeta personal, exportar antes `ASTRO_TELEMETRY_DISABLED=1` y `npm_config_cache=/tmp/zh-npm`.

```sh
npm ci
npm run dev
```

Abrir la ruta `/zona-hidalgo/` del servidor anunciado por Astro. En desarrollo el puerto predeterminado es 4321. Para verificar la salida usar `npm run build` y después `npm run preview`. El servidor de vista previa lee únicamente `dist/`. El archivo `mantenimiento.html` es independiente y se revisa desde la raíz del repositorio con `python3 -m http.server 3000 --bind 127.0.0.1` en la ruta `/mantenimiento.html`. No publicar la raíz de este repositorio.

## Organización

| Ruta | Contenido |
| --- | --- |
| `src/pages/index.astro` | Documento, navegación, SEO, equipo y contacto |
| `src/components/` | Portada, guía de programación, información institucional, galería, marca e iconos |
| `src/content.config.ts`, `src/content/` | Esquemas y datos editoriales validados al compilar |
| `src/assets/` | Originales que procesa Astro Assets |
| `src/lib/` | Canales oficiales, horarios y calendario anual |
| `src/scripts/` | Menú, compartir, contador y ciclo de los efectos visuales |
| `src/styles/sitio.css` | Tailwind 4 y reglas de diseño propias |
| `public/` | Archivos copiados literalmente, incluida la licencia de Archivo |
| `tests/` | Vitest y Playwright con axe-core |
| `mantenimiento.html`, `mantenimiento/`, `logo.jpg` | Recurso temporal separado, con el logotipo de la estación |
| `.github/workflows/ci.yml` | Comprobación sin permisos de publicación |
| `.github/workflows/pages.yml` | Publicación manual del artefacto de Astro desde una revisión aprobada de `main` |

La composición recuerda una funda de disco. El marco contiene la portada completa en proporción 16:9. La gráfica utiliza la onda sonora y el micrófono junto al rojo de la portada, fondo carbón, papel marfil y tipografía Archivo variable local. Conservar la jerarquía semántica, el contraste y el foco visible. Las anclas anteriores siguen disponibles, incluido `#staff` como acceso a Equipo.

## Cambios editoriales

1. Confirmar autorización de publicación y uso de imágenes. Evitar datos de salud, menores, terceros, ubicaciones privadas y metadatos personales. El repositorio es público, incluso si un archivo queda fuera de la compilación.
2. Guardar los originales aprobados en `src/assets/`. Las rutas JSON se resuelven desde `src/content/`. Usar nombres estables y mantener los identificadores existentes para no romper enlaces compartidos.
3. Editar los datos de la colección correspondiente, ejecutar las pruebas y revisar en móvil y escritorio.

- **Programación**. Cada registro de `programas.json` usa un ID único, nombre, cartel, descripción, días de 0 (domingo) a 6 (sábado) y horas HH:mm. Inicio incluido, fin excluido. Una hora final anterior a la inicial indica que el programa termina al día siguiente. Evitar solapamientos. Confirmar horarios con la estación. La guía describe la parrilla prevista y nunca verifica el audio del proveedor. La etiqueta de la siguiente emisión procede de la misma colección.
- **Equipo**. Editar `equipo.json` con ID, nombre, ruta de foto y biografía pública. Los originales vigentes se reutilizan con versiones WebP. Revisar el encuadre de cada retrato.
- **Galería**. En `galeria.json`, añadir a `estacion.fotos` objetos con las claves `foto` (ruta relativa) y `descripcion` (texto alternativo significativo). El orden de la lista controla el recorrido. Una lista vacía activa el mensaje editorial. El visor usa botones, flechas, Escape y desplazamiento táctil. Con scripts deshabilitados se puede abrir cada enlace a la imagen grande.
- **Portada**. Sustituir `src/assets/portada.jpeg` solo con autorización. Actualizar el texto alternativo de Portada.astro y las dimensiones de las variantes si cambia el original. Astro genera cinco tamaños WebP y una copia JPEG para vistas sociales.
- **Contacto**. Los destinos de la radio, teléfono, correo y redes están en `src/lib/estacion.ts`. Revisar también la página de mantenimiento al actualizar datos de contacto. La transmisión se abre en el sitio externo. Antes de integrar un reproductor se requieren autorización, dirección HTTPS compatible y pruebas con el proveedor.

## Temporadas

`src/lib/temporadas.ts` contiene el calendario por mes y día. Navidad abarca del 1 de diciembre al 6 de enero inclusive como configuración inicial. Se usa `America/Mexico_City` y se revisa cada 30 segundos y al recuperar visibilidad. En caso de solapamiento se aplica la primera coincidencia. Al finalizar se desmonta el efecto y se oculta el botón. Para añadir una celebración, declarar su ID, intervalo y etiqueta, implementar una función que reciba el lienzo y devuelva la limpieza de sus recursos, y registrarla en `src/scripts/temporada.ts`. Añadir pruebas de inicio, fin y cambio de año si corresponde.

El control del copo guarda la preferencia en `zona-hidalgo:temporadas`. Si el navegador restringe almacenamiento, funciona mientras se mantenga abierta la página. Se conservan las luces y una composición estática con movimiento reducido. El lienzo se pausa al ocultar la pestaña o salir la portada del área visible. En móvil se reducen los copos de 78 a 24. No hay audio automático. Para revisar fuera de temporada se puede usar el reloj de Playwright como en las pruebas, sin modificar el calendario del sitio.

## Pruebas y seguridad

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
```

En Linux con Chromium instalado se puede usar `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e` en lugar de descargarlo. Para la matriz completa usar `npx playwright install --with-deps chromium firefox webkit` y `TODOS_LOS_NAVEGADORES=1 npm run test:e2e`. Las pruebas levantan su propio servidor de compilación en el puerto 4322. La integración continua usa la matriz completa. Revisar también manualmente el lector de pantalla, el teclado, el contraste, los gestos y las presentaciones de redes. El presupuesto de 800 000 bytes corresponde a una carga inicial local en el navegador de pruebas, no a Core Web Vitals de producción.

CounterAPI se consulta únicamente desde el origen y ruta de producción, fuera de automatización. Se conservan las marcas locales anteriores. El valor se presenta como visitas registradas, sin garantizar usuarios únicos. Confirmar la política de privacidad antes del lanzamiento. El servicio externo puede fallar sin bloquear el resto del contenido. No poner secretos en JSON, variables públicas, HTML, scripts ni recursos. El ajuste de `css-what` en package.json corrige avisos transitivos de SVGO. Revisarlo al actualizar Astro y retirarlo cuando la cadena sea compatible con la versión corregida. Actualizar dependencias con el archivo de bloqueo y ejecutar la batería completa en cada revisión.

## Control de versiones, publicación y recuperación

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para la convención de ramas y commits, el respaldo remoto, la página temporal y los procedimientos de despliegue y reversión. Las instrucciones permanentes de trabajo están en [AGENTS.md](AGENTS.md).

La última versión HTML estable identificada localmente está en `respaldo/pages-b74f29c`. La página temporal se conserva en `feature/pagina-mantenimiento`. El flujo manual de Pages está preparado para publicar únicamente `dist/`. Antes de integrar Astro, verificar con autorización el origen de Pages y coordinar la transición desde la publicación de la raíz de `main` hacia GitHub Actions.
