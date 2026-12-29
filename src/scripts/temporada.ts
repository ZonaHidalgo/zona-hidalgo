import { temporadaActual, type Temporada } from '../lib/temporadas';
import { navidad } from './navidad';

const efectos = { navidad, reyes: navidad } satisfies Record<Temporada['id'], typeof navidad>;
const boton = document.querySelector<HTMLButtonElement>('#temporada')!;
const canvas = document.querySelector<HTMLCanvasElement>('#nieve')!;
let activa: Temporada | undefined;
let detener: (() => void) | undefined;
const preferencia = 'zona-hidalgo:temporadas';
let habilitada = true;
try {
  habilitada = localStorage.getItem(preferencia) !== 'off';
} catch {
  /* Almacenamiento restringido. */
}

function aplicar() {
  detener?.();
  detener = undefined;
  boton.hidden = !activa;
  canvas.hidden = !activa || !habilitada;
  boton.setAttribute('aria-pressed', String(!canvas.hidden));
  document.documentElement.classList.toggle('reyes', activa?.id === 'reyes' && habilitada);
  if (!activa) return;
  boton.setAttribute('aria-label', activa.etiqueta);
  boton.title = (habilitada ? 'Desactivar ' : 'Activar ') + activa.etiqueta.toLowerCase();
  if (habilitada) detener = efectos[activa.id](canvas);
}

function calendario() {
  const temporada = temporadaActual(new Date());
  if (temporada === activa) return;
  activa = temporada;
  aplicar();
}
boton.addEventListener('click', () => {
  habilitada = !habilitada;
  try {
    localStorage.setItem(preferencia, habilitada ? 'on' : 'off');
  } catch {
    /* El control sigue funcionando durante esta visita. */
  }
  aplicar();
});
// Comprobar al inicio de cada minuto para alcanzar la medianoche local.
function siguienteMinuto() {
  calendario();
  setTimeout(siguienteMinuto, 60000 - (Date.now() % 60000));
}
siguienteMinuto();
document.addEventListener('visibilitychange', calendario);
