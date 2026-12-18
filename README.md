# Zona Hidalgo Radio 2.0

Sitio de Zona Hidalgo Radio, plataforma de contenido digital y radio independiente de Tepeapulco, Hidalgo. El canal de YouTube es el destino principal. La cabecera conserva el acceso a la radio durante el recorrido. Astro genera HTML estático para GitHub Pages con la base `/zona-hidalgo/`. El navegador resuelve las interacciones, el calendario y la decoración. La portada esencial funciona sin base de datos. El panel y las coberturas dinámicas requieren Supabase Free y su configuración explícita. Consulta la [guía técnica](docs/fase-3.md) y el [manual del propietario](docs/manual-panel.md).

## Fase 6 · Panel privado en Windows

Requisitos locales de esta rama: Git, Node.js 24 LTS y npm. Abrir PowerShell en una carpeta de trabajo. El primer comando clona solo la rama de pruebas en una carpeta nueva y conserva los finales de línea originales.

```powershell
git clone --single-branch --branch test/panel-local-fase-6 --config core.autocrlf=false https://github.com/ZonaHidalgo/zona-hidalgo.git ZonaHidalgo-Fase6
if ($LASTEXITCODE -ne 0) { throw "No se pudo clonar la rama." }
Set-Location -LiteralPath .\ZonaHidalgo-Fase6
npm.cmd ci --include=dev --include=optional --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw "No se pudieron instalar las dependencias." }
npm.cmd run panel:local
```

Esperar a que aparezca **Vista local lista**. Si el puerto está ocupado, detenerse antes de introducir datos. Abrir `http://127.0.0.1:3000/` en el equipo que ejecutó el comando. Conservar la consola abierta. Para volver a iniciar basta con ejecutar `npm.cmd run panel:local` desde la carpeta clonada. El comando compila en `dist-privada/` y escucha solo en la interfaz local. Detener con Ctrl+C.

1. Introducir la clave pública `sb_publishable_…` en el navegador. Dejar vacía la clave legacy anon para probar el acceso. No se necesitan archivos de entorno, credenciales de servicio, contraseñas SMTP ni tokens en PowerShell.
2. Pulsar **Comprobar conexión** y **Abrir acceso administrativo**. El acceso apunta al proyecto real. Para ensayar cambios en contenidos usar exclusivamente la demostración.
3. Antes del alta, comprobar que la lista de redirecciones de Auth incluya exactamente `http://127.0.0.1:3000/zona-hidalgo/admin/` durante la prueba. Usar el mismo navegador y perfil del titular para solicitar y abrir el enlace. No sustituir la dirección por localhost. No solicitar correo antes de autorizar y vincular la cuenta. Retirar la redirección temporal al terminar.

La prueba local de autenticación no exige aplicar SQL, desplegar funciones, cambiar JWT ni abrir Storage. Las operaciones de medios con sesión de editor siguen sujetas al origen autorizado por Supabase. No publicar la carpeta privada.

## Desarrollo

Usar Node 24 LTS y npm 11. En entornos que restringen la escritura en la carpeta personal, exportar antes `ASTRO_TELEMETRY_DISABLED=1` y `npm_config_cache=/tmp/zh-npm`.

```sh
npm ci
npm run dev
```

Abrir la ruta `/zona-hidalgo/` del servidor anunciado por Astro. En desarrollo el puerto predeterminado es 4321. Para verificar la salida usar `npm run build` y después `npm run preview`. El servidor de vista previa lee únicamente `dist/`. El archivo histórico `mantenimiento.html` de esta rama no es la portada actualizada. La nueva versión temporal se revisa en `feature/identidad-digital-mantenimiento`, desde `index.html`. El archivo histórico es independiente y se revisa desde la raíz del repositorio con `python3 -m http.server 3000 --bind 127.0.0.1` en la ruta `/mantenimiento.html`. No publicar la raíz de este repositorio.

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

La composición recuerda una funda de disco. El marco contiene la portada completa en proporción 16:9. La gráfica utiliza la onda sonora y el micrófono junto al rojo de la portada, fondo carbón, papel marfil y tipografía Archivo variable local. Conservar la jerarquía semántica, el contraste y el foco visible. Las anclas anteriores siguen disponibles, incluido `#staff` como acceso a Equipo.

### Logotipo oficial

`logo.jpg` conserva el JPEG original con la palabra RADIO para las tarjetas sociales. La cabecera, la portada, el pie y el icono comparten `logo-radio.webp`, una copia de 512 × 512 con compresión WebP sin pérdida. La portada coloca esta copia sobre el logotipo anterior integrado en la fotografía. Al cambiar la foto, revisar la posición de `.sello` en escritorio y móvil. La página publicada de mantenimiento tiene su propia rama y sus propios archivos.

### Pantalla de carga

`src/components/Precarga.astro` espera únicamente a la imagen de portada (`.funda`) y a la marca oficial, que ya utiliza la cabecera. Si siguen pendientes después de 180 ms, muestra el trazado SVG en ciclos de 4,8 s. En cuanto las imágenes terminan de cargar o devuelven error, inicia un fundido de 280 ms y deja pasar la interacción. La salida no espera al final del ciclo.

El panel nace oculto. Se omite con enlaces directos a secciones y se retira ante la primera interacción o a los 8 s como máximo. Sin JavaScript sigue oculto. Con movimiento reducido se muestra una imagen estática. Si cambia el logotipo, revisar los contornos del SVG contra el WebP oficial de 512 × 512.

Para ver el ciclo completo en desarrollo, abrir la página sin fragmento con la caché desactivada y limitar la velocidad de red en las herramientas del navegador. Las pruebas en `tests/e2e/precarga.spec.ts` controlan la respuesta de la portada sin introducir demoras en el sitio publicado.

## Cambios editoriales

1. Confirmar autorización de publicación y uso de imágenes. Evitar datos de salud, menores, terceros, ubicaciones privadas y metadatos personales. El repositorio es público, incluso si un archivo queda fuera de la compilación.
2. Guardar los originales aprobados en `src/assets/`. Las rutas JSON se resuelven desde `src/content/`. Usar nombres estables y mantener los identificadores existentes para no romper enlaces compartidos.
3. Editar los datos de la colección correspondiente, ejecutar las pruebas y revisar en móvil y escritorio.

- **Programación**. Cada registro de `programas.json` usa un ID único, nombre, cartel, descripción, días de 0 (domingo) a 6 (sábado) y horas HH:mm. Inicio incluido, fin excluido. Una hora final anterior a la inicial indica que el programa termina al día siguiente. Evitar solapamientos. Confirmar horarios con la estación. La guía describe la parrilla prevista y nunca verifica el audio del proveedor. La etiqueta de la siguiente emisión procede de la misma colección.
- **Equipo**. Editar `equipo.json` con ID, nombre, ruta de foto y biografía pública. Los originales vigentes se reutilizan con versiones WebP. El campo opcional `rotulo` superpone la marca oficial sobre la pared del retrato actual de Argel. Retirarlo si se cambia esa fotografía. Revisar el encuadre de cada retrato.
- **Galería**. En `galeria.json`, añadir a `estacion.fotos` objetos con las claves `foto` (ruta relativa) y `descripcion` (texto alternativo significativo). El orden de la lista controla el recorrido. Una lista vacía activa el mensaje editorial. El visor usa botones, flechas, Escape y desplazamiento táctil. Con scripts deshabilitados se puede abrir cada enlace a la imagen grande.
- **Portada**. Sustituir `src/assets/portada.jpeg` solo con autorización. Actualizar el texto alternativo de Portada.astro y las dimensiones de las variantes si cambia el original. Astro genera cinco tamaños WebP y una copia JPEG para vistas sociales.
- **Contacto**. Los destinos de la radio, teléfono, correo y redes están en `src/lib/estacion.ts`. Revisar también la página de mantenimiento al actualizar datos de contacto. La transmisión se abre en el sitio externo. Antes de integrar un reproductor se requieren autorización, dirección HTTPS compatible y pruebas con el proveedor.

## Temporadas

`src/lib/temporadas.ts` contiene el calendario por mes y día. Navidad abarca del 1 de diciembre al 6 de enero inclusive como configuración inicial. Se usa `America/Mexico_City` y se revisa cada 30 segundos y al recuperar visibilidad. En caso de solapamiento se aplica la primera coincidencia. Al finalizar se desmonta el efecto y se oculta el botón. Para añadir una celebración, declarar su ID, intervalo y etiqueta, implementar una función que reciba el lienzo y devuelva la limpieza de sus recursos, y registrarla en `src/scripts/temporada.ts`. Añadir pruebas de inicio, fin y cambio de año si corresponde.

La escena de invierno combina el cielo de `Cielo.astro`, la cubierta nevada y las luces y partículas de `navidad.ts`. El puntero y los toques desplazan la nieve sin interceptar la navegación. El control del copo guarda la preferencia en `zona-hidalgo:temporadas`. Si el navegador restringe almacenamiento, funciona mientras se mantenga abierta la página. Se conservan las luces y una composición estática con movimiento reducido. La nieve abarca la ventana incluso al desplazarse. Se pausa junto con las luces y el trineo al ocultar la pestaña. El número de copos se ajusta al área visible, hasta 160 en móvil y 460 en escritorio. El trineo cruza el cielo durante 20 segundos y permanece fuera de la ventana otros cinco. No hay audio automático. Para revisar fuera de temporada se puede usar el reloj de Playwright como en las pruebas, sin modificar el calendario del sitio.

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

## Publicación y recuperación solo después de autorización

La rama de trabajo es `develop`. La etiqueta local `respaldo/pages-b74f29c` señala la última versión original verificada. El commit `858d2ce` conserva la página temporal. No hay flujo de despliegue en esta rama.

1. Antes de publicar, comprobar otra vez el commit servido y las modificaciones posteriores de producción. Conservar una copia del último artefacto válido y verificar la etiqueta. Si cambió producción, guardar una referencia adicional. Asegurar el acceso institucional y revisar la protección de `main`.
2. GitHub Pages actualmente lee la raíz de `main`. **No integrar la migración bajo ese método**. La nueva entrada es `dist/index.html` tras compilar. Preparar y revisar por separado un flujo de despliegue de Pages con aprobación manual, destino protegido y permisos mínimos para publicar el artefacto. Validar en una copia aislada el contenido de `dist/`, sin archivos de mantenimiento, directorios internos ni originales sin uso.
3. Al autorizar el lanzamiento, coordinar el cambio de origen a GitHub Actions con la integración revisada en `main`. Publicar únicamente el artefacto aprobado usando las acciones oficiales de Pages. Confirmar HTTPS, ruta base, anclas, recursos, escucha, contacto, teclado y SEO. Evitar un periodo de mantenimiento prolongado.
4. Ante errores críticos, volver a desplegar el último artefacto verificado. Para volver a la versión de rama original, crear una rama de recuperación desde la referencia estable y preparar un cambio revisado que restaure ese árbol sobre la rama de producción. Comprobar que vuelve a existir el index.html original antes de volver a seleccionar la raíz de la rama como origen. Verificar el sitio y documentar el resultado. No forzar ni reescribir el historial.
5. Para un retorno a mantenimiento, recuperar el artefacto vigente verificado. La referencia local de ensayo es `d1e5b50` con `index.html`, `logo-radio.webp` y `mantenimiento/`. Contrastar su huella con la versión de producción antes de usarla.

## Preparación vigente de Zona Hidalgo 2.0

Consultar [la auditoría y el procedimiento de Fase 5](docs/fase-5.md) antes de cualquier intervención. Las referencias de fases anteriores al contenido de reserva y al empaquetado del mantenimiento son históricas. La compilación independiente sin clave conserva las muestras de Astro para regresión. La futura entrega conectada requiere una clave publicable del proyecto, `npm run build:entrega` y revisión del resultado. Ninguna tarea de prueba publica el sitio.

## Integración controlada de Fase 6

Consultar [estado real, comprobaciones y reversión](docs/fase-6.md) y el [manual del propietario](docs/manual-panel.md). El comando `npm run test:integracion` ensaya el lote sobre una pila local desechable, con la exigencia de MFA desde el alta. Las baterías anteriores también conservan escenarios de compatibilidad con la configuración previa. Ejecutar una batería a la vez.

Para ensayar el acceso en el escritorio de Cloud, ejecutar `npm run preview:aislada` y abrir `http://127.0.0.1:4322/zona-hidalgo/admin/` en ese mismo escritorio. En **Olvidé mi contraseña**, introducir únicamente `editor@example.invalid` y abrir el enlace más reciente del buzón simulado en `http://127.0.0.1:15433/` en el mismo perfil. La aplicación de prueba usa TOTP temporal. Evitar datos reales y retirar del autenticador la entrada de ensayo al finalizar. El servidor de prueba escucha solo en la interfaz local y se cierra después de una hora. No exponer el buzón ni los servicios de ensayo a internet.

`node scripts/capacidad.mjs` genera las proyecciones en CSV. El contenido de `dist/` inmediatamente después de una prueba de integración contiene una clave ficticia y queda excluido de cualquier entrega alojada.
