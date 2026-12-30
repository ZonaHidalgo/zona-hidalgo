import { calendario, civil, temporadas, type Fiesta } from '../../lib/temporadas';
import { navidad } from '../navidad';
import { paisaje } from './paisaje';
export type Ambiente = 'natural' | 'dia' | 'noche';
export function iniciar(demo = false) {
  const boton = document.querySelector<HTMLButtonElement>('#temporada')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#nieve')!;
  const hero = document.querySelector<HTMLElement>('.hero')!;
  const clave = 'zona-hidalgo:temporadas';
  type Modo = Fiesta | 'original' | 'auto';
  let fecha: number | undefined,
    inicio = 0,
    modo: Modo = 'auto',
    luz: Ambiente = 'natural',
    activo = true;
  let desmontar: (() => void) | undefined,
    anterior = '',
    timer = 0;
  if (!demo)
    try {
      activo = localStorage.getItem(clave) !== 'off';
    } catch {}
  const reloj = () => (fecha === undefined ? civil(new Date()) : fecha + Date.now() - inicio);
  function actualizar(reiniciar = false) {
    clearTimeout(timer);
    const ahora = reloj(),
      tiempo = new Date(ahora);
    const id = modo === 'auto' ? calendario(ahora)?.id : modo === 'original' ? undefined : modo;
    const nombre = temporadas.find((t) => t[0] === id)?.[1] ?? 'Diseño original';
    // Los primeros segundos de Reyes conservan la celebración del cambio de año.
    const medianoche =
      id === 'reyes' && modo === 'auto' && ahora - Date.UTC(tiempo.getUTCFullYear(), 0, 1) < 18000;
    const estado = [id, activo, luz, medianoche].join(':');
    if (estado !== anterior || reiniciar) {
      anterior = estado;
      desmontar?.();
      desmontar = undefined;
      const visible = !!id && activo;
      boton.hidden = !id && !demo;
      boton.setAttribute('aria-pressed', String(demo ? activo : visible));
      boton.setAttribute('aria-label', demo ? 'Efectos' : 'Efectos de ' + nombre);
      boton.title = (activo ? 'Desactivar' : 'Activar') + ' efectos';
      document.documentElement.classList.toggle('reyes', visible && id === 'reyes');
      hero.dataset.ambiente = luz;
      hero.dataset.fiesta = visible ? id : '';
      const invierno = id === 'navidad' || id === 'reyes';
      canvas.hidden = !visible || !invierno;
      if (visible && id) {
        const nieve = invierno ? navidad(canvas) : undefined;
        const escena =
          !invierno || medianoche
            ? paisaje(hero, medianoche ? 'nuevo' : id, luz, reloj, medianoche)
            : undefined;
        desmontar = () => {
          nieve?.();
          escena?.();
        };
      }
      if (demo) document.querySelector('#actual')!.textContent = nombre;
    }
    if (!document.hidden) {
      const lapso = demo || medianoche || id === 'nuevo' ? 1000 : 60000;
      timer = window.setTimeout(
        () => actualizar(),
        lapso - ((fecha === undefined ? Date.now() : ahora) % lapso),
      );
    }
  }
  boton.onclick = () => {
    activo = !activo;
    if (!demo)
      try {
        localStorage.setItem(clave, activo ? 'on' : 'off');
      } catch {}
    actualizar();
  };
  document.addEventListener('visibilitychange', () => actualizar());
  window.addEventListener('pageshow', () => actualizar());
  actualizar();
  return (seleccion: Modo, ambiente: Ambiente, fechaCivil?: number) => {
    modo = seleccion;
    luz = ambiente;
    fecha = fechaCivil;
    inicio = Date.now();
    actualizar(true);
  };
}
