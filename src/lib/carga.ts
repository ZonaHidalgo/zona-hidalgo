// Un único indicador para operaciones solapadas. Nunca prolonga la promesa.
const pendientes = new Set<symbol>();
let terminar: () => void;
let mostrar = 0;
let ocultar = 0;
let limite = 0;

export async function conCarga<T>(tarea: PromiseLike<T>): Promise<T> {
  const capa = document.getElementById('precarga');
  if (!capa) return tarea;
  const logo = capa.querySelector('img')!;
  const revelar = () => capa.classList.add('con-logo');
  const turno = Symbol();
  function cerrar() {
    pendientes.clear();
    logo.removeEventListener('load', revelar);
    clearTimeout(mostrar);
    clearTimeout(limite);
    window.removeEventListener('pagehide', cerrar);
    window.removeEventListener('keydown', cerrar);
    if (!capa || capa.hidden) return;
    capa.classList.add('saliendo');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) capa.hidden = true;
    else ocultar = window.setTimeout(() => { capa.hidden = true; }, 290);
  }
  pendientes.add(turno);
  if (pendientes.size === 1) {
    terminar = cerrar;
    clearTimeout(ocultar);
    window.addEventListener('pagehide', cerrar);
    window.addEventListener('keydown', cerrar);
    const abrir = () => {
      logo.addEventListener('load', revelar, { once: true });
      capa.classList.toggle('con-logo', !!logo.naturalWidth);
      capa.classList.remove('saliendo');
      capa.hidden = false;
    };
    if (capa.hidden) mostrar = window.setTimeout(abrir, 180);
    else abrir();
    limite = window.setTimeout(cerrar, 8000);
  }
  try {
    return await tarea;
  } finally {
    if (pendientes.delete(turno) && !pendientes.size) terminar();
  }
}
