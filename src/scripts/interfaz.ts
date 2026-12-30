const menu = document.querySelector<HTMLElement>('#menu')!;
const abrir = document.querySelector<HTMLButtonElement>('#abrir')!;
const movil = matchMedia('(max-width: 1160px)');
function desplegar(visible = false) {
  abrir.hidden = !movil.matches;
  menu.hidden = movil.matches && !visible;
  abrir.setAttribute('aria-expanded', String(visible));
}
desplegar();
movil.addEventListener('change', () => desplegar());
abrir.addEventListener('click', () => {
  desplegar(Boolean(menu.hidden));
  if (!menu.hidden) menu.querySelector('a')?.focus();
});
document.addEventListener('click', (e) => {
  if (!abrir.contains(e.target as Node)) desplegar();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && movil.matches && !menu.hidden) {
    desplegar();
    abrir.focus();
  }
});
document.addEventListener('focusin', (e) => {
  if (!(e.target as Element).closest('header')) desplegar();
});

function seccion() {
  const id = location.hash.slice(1);
  const destino = document.getElementById(id);
  if (destino instanceof HTMLDetailsElement) destino.open = true;
  if (destino?.matches('.programa')) destino.querySelector('details')!.open = true;
  if (id === 'staff') document.getElementById('equipo')?.scrollIntoView();
  menu.querySelectorAll('a').forEach((a) => {
    const zona = id === 'staff' ? 'equipo' : destino?.closest('section')?.id || id || 'inicio';
    if (a.hash === '#' + zona) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}
seccion();
window.addEventListener('hashchange', seccion);

function compartir() {
  document.querySelectorAll<HTMLButtonElement>('.compartir').forEach((boton) => {
    if (botones.has(boton)) return;
    botones.add(boton);
    boton.hidden = false;
    boton.addEventListener('click', async () => {
      const enlace = new URL(document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href);
      enlace.hash = boton.dataset.id ?? '';
      const salida = boton
        .closest('article, .presentacion')!
        .querySelector<HTMLElement>('.resultado')!;
      try {
        if (navigator.share) {
          await navigator.share({ title: document.title, url: enlace.href });
        } else {
          await navigator.clipboard.writeText(enlace.href);
          salida.textContent = 'Enlace copiado';
          setTimeout(() => (salida.textContent = ''), 3000);
        }
      } catch (error) {
        if ((error as Error).name !== 'AbortError') salida.textContent = enlace.href;
      }
    });
  });
}
const botones = new WeakSet<HTMLButtonElement>();
compartir();
document.addEventListener('zh-horarios', () => {
  compartir();
  seccion();
});

// Conserva los marcadores del sitio anterior. Las pruebas y vistas locales no usan CounterAPI.
async function visitas() {
  if (
    location.origin !== 'https://zonahidalgo.github.io' ||
    location.pathname !== '/zona-hidalgo/' ||
    navigator.webdriver ||
    /bot|crawler|spider/i.test(navigator.userAgent)
  )
    return;
  try {
    const clave = 'zonaHidalgoVisited_v2';
    const sesion = 'zonaHidalgoIncrementedThisSession_v2';
    const sumar = !localStorage.getItem(clave) && !sessionStorage.getItem(sesion);
    if (sumar) sessionStorage.setItem(sesion, 'true');
    const base = 'https://api.counterapi.dev/v2/zonahidalgos-team-1562/zona-hidalgo-visitantes';
    const respuesta = await fetch(base + (sumar ? '/up' : ''), {
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(5000),
    });
    if (!respuesta.ok) return;
    const json = await respuesta.json();
    const n = json.data?.up_count ?? json.data?.count ?? json.count ?? json.up_count;
    if (!Number.isSafeInteger(n) || n < 0) return;
    if (sumar) localStorage.setItem(clave, 'true');
    const contador = document.getElementById('visitas')!;
    contador.textContent = 'Visitas registradas: ' + n.toLocaleString('es-MX');
    contador.hidden = false;
  } catch {
    /* La emisora se puede consultar aunque no haya estadísticas. */
  }
}
if (document.hidden) document.addEventListener('visibilitychange', visitas, { once: true });
else void visitas();
