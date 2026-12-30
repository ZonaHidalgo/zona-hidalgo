# Hidalgo en trece escenas

La ilustración de la portada usa un calendario civil en America/Mexico_City. Argel no necesita editar datos, activar tareas programadas ni generar la página cada año. Fuera de temporada se desmontan las capas. Se conserva el control de efectos de la portada y su preferencia local. Los reproductores y enlaces conservan sus nodos.

## Calendario editorial

| Fechas inclusivas | Dirección de arte |
|---|---|
| 1–6 enero | Caravana de Reyes, huellas de luz y estrella de Belén |
| 1–14 febrero | Vuelo de dos aves en forma de corazón y pétalos |
| 20–31 marzo | Monarcas entre flores y hojas |
| 25–30 abril | Papalote, avión de papel, globos y confeti |
| 1–10 mayo | Paseo de madre e hijo y jardín |
| Siete días anteriores y tercer domingo de junio | Padre e hijo con papalote al atardecer |
| Julio | Globos aerostáticos y aves sobre la sierra |
| Agosto | Feria de Hidalgo con rueda y góndolas suspendidas |
| 1–16 septiembre | Papel picado, campanas, banderas y pirotecnia tricolor |
| 25–31 octubre | La Llorona, niebla, zombis y murciélagos |
| 1–7 noviembre | Catrinas, cempasúchil, luces y veladoras |
| 1–25 diciembre | Navidad aprobada con trineo, guirnalda y nieve interactiva |
| 26–31 diciembre | Cuenta regresiva y confeti dorado |

Los primeros 18 segundos del 1 de enero se superponen los fuegos de Año Nuevo con Reyes. Al volver de una pestaña oculta se consulta de nuevo el reloj. Con movimiento reducido se dibuja una composición quieta y sigue actualizándose la cifra de la cuenta regresiva.

## Código y decisiones

- `src/lib/temporadas.ts` convierte el instante al reloj local con Intl. Junio se calcula por día de semana. El intervalo de la tabla para junio representa las fechas posibles, no una ventana fija.
- `src/scripts/escenas/motor.ts` coordina la preferencia, el cambio de día y el desmontaje de cada escena. La entrada pública es `src/scripts/temporada.ts`.
- `taller.ts` conserva los trazados y dibuja una sola vez el paisaje por tamaño. `figuras.ts` dibuja personas, aves, papalotes, globos y feria. `paisaje.ts` compone el cielo, las trayectorias y el primer plano. Las escenas nuevas usan Canvas con un límite de resolución y densidad, pausa por visibilidad e interacción mediante Pointer Events. La franja ilustrada no captura clics.
- `Cielo.astro`, `navidad.ts` y `sitio.css` mantienen el invierno con SVG, CSS y Canvas. No hay pistas de audio, llamadas de pago ni imágenes externas de personajes.
- `scripts/temporadas` reúne exclusivamente los controles de demostración y el empaquetado. La muestra incrusta la portada, el mismo motor, la tipografía y sus imágenes. No contiene panel, contador, datos de acceso ni consultas a Supabase. Los destinos externos requieren conexión. Los controles no escriben la preferencia del visitante.

## Reproducir

Con Node 24.24 y el lockfile, sin variables de Supabase en la compilación de muestra, desde la raíz:

```sh
npm ci --ignore-scripts --include=optional
npm run check
npm test
npm run build
node scripts/temporadas/empaquetar.mjs
node scripts/temporadas/probar.mjs
npm run test:e2e -- tests/e2e/temporadas.spec.ts tests/e2e/radio.spec.ts tests/e2e/interactividad.spec.ts
```

Playwright necesita Chromium instalado o CHROMIUM_PATH apuntando al ejecutable. El HTML queda en `dist-privada/Temporadas.html`. La prueba inyecta el documento en Chromium sin red y genera 26 capturas en `dist-privada/escenas`. Para mostrar el cruce lunar se fija el instante del vuelo en las capturas. El recorrido completo se evalúa aparte en las pruebas de portada. El panel abre con la feria. Seleccionar Año Nuevo sitúa el reloj a diez segundos del cambio de año. El botón Fin de año en 5 s permite repetirlo.

La muestra HTTPS es temporal y está separada del despliegue estable. El siguiente despliegue normal del panel temporal reemplaza el artefacto entero y retira esta ruta. Conservar el HTML para la revisión posterior. No incluir la demostración en dist ni publicar materiales del cliente en el portafolio sin su permiso.
