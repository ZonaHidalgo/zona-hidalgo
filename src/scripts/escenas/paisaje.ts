import type { Fiesta } from '../../lib/temporadas';
import type { Ambiente } from './motor';
import {
  taller,
  sierra,
  tau,
  sin,
  cos,
  rosa,
  oro,
  flor,
  crema,
  jade,
  tinta,
  paleta,
} from './taller';
import { ave, globo, caminante, cometa, feria } from './figuras';

const cielos: Record<string, string[]> = {
  amor: ['#9a426c', '#ffa397', '#ffe6ab'],
  primavera: ['#26899d', '#8ddccb', '#ffea95'],
  infancia: ['#357ec3', '#86cee4', '#ffe38c'],
  madres: ['#bf617d', '#ffb49a', '#ffe098'],
  padres: ['#68356e', '#e6645b', '#ffbb50'],
  verano: ['#2071b3', '#69c9db', '#fbdfac'],
  feria: ['#171343', '#4c2f78', '#ec7471'],
  patrias: ['#051f2d', '#104142', '#4c7768'],
  leyendas: ['#101125', '#35345f', '#8c98b2'],
  muertos: ['#24133f', '#612762', '#e95644'],
  nuevo: ['#07132c', '#1b2d50', '#945f48'],
};
export function paisaje(
  hero: HTMLElement,
  id: Fiesta,
  luzDia: Ambiente,
  reloj: () => number,
  medianoche: boolean,
) {
  const canvas = document.createElement('canvas');
  canvas.className = 'panorama';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  const c = canvas.getContext('2d')!;
  const fondo = document.createElement('canvas');
  const p = taller(c),
    { grupo, trazo, linea, caja, oval, luz, roseta } = p;
  const noche =
    luzDia === 'natural'
      ? ['feria', 'patrias', 'leyendas', 'muertos', 'nuevo'].includes(id)
      : luzDia === 'noche';
  const reducida = matchMedia('(prefers-reduced-motion: reduce)');
  const eventos = new AbortController(),
    opts = { passive: true, signal: eventos.signal };
  let w = 0,
    x = 0,
    t = id === 'amor' ? 0.25 : 0,
    prev = 0,
    raf = 0,
    ultimo = -1,
    visible = true;
  let px = -500,
    py = -500,
    impulso = -20;
  const bajo = navigator.hardwareConcurrency <= 4;
  const fiesta = id === 'patrias';
  const jardin = id === 'madres' || id === 'primavera' || id === 'muertos';
  function fondoEscena() {
    // ResizeObserver puede entregar una notificación pendiente después de ocultar la pestaña.
    // No cambiar las dimensiones del lienzo durante la pausa: asignarlas borra sus píxeles.
    if (document.hidden || !canvas.isConnected || !canvas.clientHeight || !canvas.clientWidth)
      return false;
    const escala = (Math.min(bajo ? 1.25 : 1.75, devicePixelRatio) * canvas.clientHeight) / 220;
    const ancho = (220 * canvas.clientWidth) / canvas.clientHeight;
    const anchoFisico = Math.round(ancho * escala), altoFisico = Math.round(220 * escala);
    if (w === ancho && canvas.width === anchoFisico && canvas.height === altoFisico)
      return false;
    w = ancho;
    x = w / 2;
    canvas.width = fondo.width = anchoFisico;
    canvas.height = fondo.height = altoFisico;
    for (const ctx of [c, fondo.getContext('2d')!]) {
      ctx.scale(escala, escala);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
    sierra(taller(fondo.getContext('2d')!), w, noche, id === 'padres');
    arrancar();
    return true;
  }
  function cielo() {
    const colores = luzDia === 'natural' ? cielos[id] : noche ? cielos.feria : cielos.verano;
    const grad = c.createLinearGradient(0, 0, 0, 190);
    colores.forEach((color, i) => grad.addColorStop(i / 2, color));
    c.fillStyle = grad;
    c.fillRect(0, 0, w, 220);
    if (noche)
      for (let i = 0; i < w / 13; i++) {
        oval((i * 137.3) % w, 8 + ((i * 73.4) % 126), 1 + 0.48 * sin(i + t), crema);
      }
    const a = id === 'leyendas' ? 0.65 : id === 'nuevo' ? 0.83 : 0.72,
      h = id === 'padres' ? 94 + 29 * sin(t * 0.28) : 53;
    luz(w * a, h, 102, '#fff2a780');
    oval(w * a, h, id === 'leyendas' ? 42 : 28, noche ? '#fff4cf' : '#ffdf8d');
    if (noche)
      for (let i = 0; i < 5; i++)
        oval(w * a + 16 * sin(i * 2), h + 16 * cos(i * 2), 3 + i, '#daba8038');
    for (let i = 0; i < 6; i++)
      grupo(((i * 197 + t * (4 + i)) % (w + 180)) - 90, 34 + i * 13, 0.8, 0, () => {
        trazo(
          'M-80 0Q-67-5-48-4Q-37-25-20-16Q4-46 26-13Q44-19 51-5Q71-4 80 0Z',
          noche ? '#fffafd12' : '#fff8d86b',
        );
      });
  }
  function artificio(i: number) {
    const u = (t * 0.36 + i * 0.43) % 1,
      r = 59 * (1 - (1 - u) ** 3);
    const color = fiesta
      ? ['#40ffc2', '#fffbe6', '#ff5252'][i % 3]
      : ['#ffc24d', '#fff9dc', '#ff9546'][i % 3];
    const cx = x + (i % 2 ? -1 : 1) * (w * 0.23 + sin(i * 4) * w * 0.11),
      cy = 43 + i * 13;
    grupo(cx, cy, 1, i, () => {
      c.globalAlpha = sin(u * Math.PI) * 0.92;
      for (let j = 0; j < 24; j++) {
        const a = (j * tau) / 24,
          d = j % 2 ? r : r * 0.64;
        linea(
          color,
          1.6,
          cos(a) * d * 0.67,
          sin(a) * d * 0.67 + u * u * 34,
          cos(a) * d,
          sin(a) * d + u * u * 48,
        );
        oval(cos(a) * d, sin(a) * d + u * u * 48, 1.7, color);
      }
    });
  }
  function banderines() {
    const colores = ['#00885a', '#fff8e9', '#d72f3c'];
    for (let i = 0; i < w / 39; i++) {
      const y = 5 + 11 * sin(i * 0.45) ** 2;
      grupo(i * 39 + 18, y, 1, 0.08 * sin(t * 2 + i), () => {
        linea(tinta, 1, -20, 0, 20, 0);
        trazo('M-16 0H16V19L11 23L6 19L0 23L-6 19L-11 23L-16 19Z', colores[i % 3]);
        for (let j = -1; j <= 1; j++)
          grupo(j * 9, 10, 1, Math.PI / 4, () => caja(-2, -2, 4, 4, '#243551'));
      });
    }
    for (const lado of [-1, 1])
      grupo(x + lado * 54, 73, 1, lado * 0.38, () => {
        caja(-2, 0, 4, 108, oro);
        for (let i = 0; i < 69; i++)
          caja(lado * i, 5 * sin(i * 0.09 - t * 2), lado * 1.2, 41, colores[Math.floor(i / 23)]);
        oval(lado * 34, 21 + 5 * sin(3 - t * 2), 6, '#935a2a');
        trazo(lado === 1 ? 'M27 23Q34 32 41 23' : 'M-27 23Q-34 32-41 23', '#00885a', 2);
      });
    for (const lado of [-1, 1])
      grupo(x + lado * 21, 65, 0.92, lado * 0.22 + 0.25 * sin(2 * t), () => {
        oval(0, 0, 6, oro);
        oval(-6 * sin(t * 2), 52, 6, '#ac512c');
        trazo('M-27 48Q-17 40-17 18Q-12-4 0 2Q16 1 17 21Q17 41 27 48Z', oro);
        oval(0, 48, 27, '#a24e23', 5);
        trazo('M-10 14L-14 37', crema, 3);
        linea('#a56124', 2, -18, 40, 18, 40);
      });
  }
  function protagonista() {
    const centro = x + sin(t * 0.28) * Math.min(65, x * 0.24);
    const paso = ((t * 23 + w * 0.5 + 85) % (w + 240)) - 130;
    switch (id) {
      case 'amor': {
        const fase = 0.88 + 0.89 * (1 - cos(t * 0.9));
        grupo(x, 74, 1, 0, () => {
          for (const k of [-1, 1]) {
            const corazon = (a: number) => [
              k * 63 * sin(a) ** 3,
              -4 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)),
            ];
            for (let j = 0; j < 64; j++) {
              const [a, b] = corazon((j * Math.PI) / 64);
              oval(a, b, 1.75, '#ffeeb8ca');
            }
            const [a, b] = corazon(fase);
            ave(p, a, b, t, -k * 1.15, crema);
          }
        });
        break;
      }
      case 'primavera':
        for (let i = 0; i < 5; i++) {
          const a = x + w * 0.32 * sin(t * 0.36 + i * 1.2),
            b = 72 + 34 * sin(t * 1.6 + i) + i * 6;
          grupo(a, b, i === 0 ? 1.1 : 0.61, 0.42 * sin(t + i), () => {
            for (const lado of [-1, 1])
              grupo(
                0,
                0,
                lado * (0.59 + 0.38 * sin(t * 8 + i)),
                0,
                () => {
                  trazo('M0 0C9-26 46-44 35-13Q33-6 21 0C52 16 8 38 1 8Z', tinta);
                  trazo('M2 0Q11-18 31-25Q33-5 2 0M3 3Q29-5 23 14Q9 26 3 3', flor);
                  for (let j = 0; j < 4; j++) {
                    linea(tinta, 1.3, 3, 0, 12 + 6 * j, -10 - j * 5);
                    oval(35 - j, -19 + j * 4, 1.25, crema);
                    oval(11 + j * 4, 20 - j, 1, crema);
                  }
                },
                1,
              );
            oval(0, 0, 2, tinta, 13);
            linea(tinta, 1, -6, -18, 0, -8, 6, -18);
          });
        }
        break;
      case 'infancia':
        cometa(p, centro, 53 + 8 * sin(t), t, rosa, x - 70, 197);
        grupo(((t * 61 + w * 0.7) % (w + 120)) - 60, 94 + 28 * sin(t), 1, 0.31 * cos(t), () => {
          trazo('M-30-19L40 0L-20 15L-9 0Z', crema);
          trazo('M-20 15L-9 0L40 0Z', '#86bed8');
          trazo('M-20 15L-7 6L0 9Z', '#22608b');
        });
        break;
      case 'madres':
      case 'padres': {
        const padre = id === 'padres',
          a = padre ? x - 43 : paso;
        caminante(p, a, 1, padre ? 1.25 + 0.13 * sin(t) : t * 2.1, padre ? 'padre' : 'madre');
        caminante(p, a + 28, 0.64, padre ? 0.72 + 0.17 * sin(t * 1.7) : t * 2.7, 'menor');
        if (padre) {
          const mano = 146 + 4 * sin(t * 1.2);
          linea(oro, 3.6, a + 30, 152, a + 37, 155, a + 42, mano);
          oval(a + 42, mano, 2.5, '#f4aa77');
          cometa(p, x + 66 + 23 * sin(t * 0.76), 45 + 9 * cos(t), t, flor, a + 42, mano);
        }
        break;
      }
      case 'verano':
        for (let i = 0; i < 3; i++)
          globo(
            p,
            x + (i - 1) * w * 0.25 + sin(t * 0.39 + i) * 27,
            66 + i * 13 + 14 * sin(t * 0.6 + i),
            [0.75, 1.28, 0.53][i],
            i,
          );
        for (let i = 0; i < 4; i++)
          ave(
            p,
            ((w * 0.21 + t * 36 + i * 27) % (w + 60)) - 30,
            55 + sin(i + t) * 12,
            t + i,
            0.46,
            tinta,
          );
        break;
      case 'feria':
        feria(p, x, t, noche);
        break;
      case 'patrias':
        banderines();
        break;
      case 'leyendas':
        for (let i = 0; i < 2; i++)
          caminante(p, paso + 51 * i, 0.84 + i * 0.15, t * 1.7 + i, 'zombi');
        grupo(centro + 44, 88 + 8 * sin(t * 1.4), 1, 0.06 * sin(t), () => {
          oval(0, -15, 11, tinta, 16);
          grupo(0, 0, 1, 0.15 * sin(t * 1.7), () =>
            trazo('M-9-21Q-8-34 3-24Q14-9 29-8Q18-4 12-10L29 10Q9 4-9-21', tinta),
          );
          trazo(
            'M-12-14Q-8-43 9-26Q22 11 48 23L21 20Q29 72 59 76Q30 94 15 76Q0 92-25 83Q-6 57-15 8L-40 29Z',
            '#e0fafaad',
          );
          trazo('M-5-12Q-1-24 5-15L10 3L1-3L-8 7Z', '#313653');
          trazo('M-6 14Q11 50-8 77M5 20Q3 59 26 75', '#d9f6ff7d', 2);
        });
        for (let i = 0; i < 6; i++)
          grupo(
            ((t * 39 + i * 94) % (w + 90)) - 45,
            42 + 19 * sin(t * 2 + i),
            0.8,
            0.2 * sin(t + i),
            () => {
              grupo(
                0,
                0,
                1,
                0,
                () =>
                  trazo(
                    'M0 6Q-4-1-9 2Q-10-6-21-8Q-6-11-2-3L-2-7L0-4L3-7L2-3Q8-12 21-8Q9-6 9 2Q4-1 0 6',
                    tinta,
                  ),
                0.62 + 0.38 * sin(t * 9 + i),
              );
            },
          );
        break;
      case 'muertos':
        for (let i = 0; i < 2; i++)
          caminante(p, paso + 78 * i, 1.14 - i * 0.21, t * 2 + i, 'catrina');
        for (let i = 0; i < w / 79; i++) {
          const a = 22 + i * 79,
            b = 166 + 6 * sin(i);
          caja(a - 4, b, 8, 22, crema);
          luz(a, b, 28, '#ff8c22cd');
          oval(a, b - 4, 3, '#fff1ac', 6 + sin(t * 5 + i));
        }
        break;
      case 'nuevo': {
        const d = new Date(reloj()),
          s = Math.ceil((Date.UTC(d.getUTCFullYear() + 1, 0, 1) - d.getTime()) / 1000);
        const relojTexto = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
          .map((v) => String(v).padStart(2, '0'))
          .join(':');
        grupo(x, 82, 1, 0, () => {
          c.fillStyle = '#071329db';
          c.beginPath();
          c.roundRect(-137, -51, 274, 88, 16);
          c.fill();
          c.textAlign = 'center';
          c.fillStyle = crema;
          c.font = 'bold 16px system-ui';
          c.fillText(
            medianoche ? '¡FELIZ AÑO NUEVO!' : 'RUMBO A ' + (d.getUTCFullYear() + 1),
            0,
            -23,
          );
          c.font = 'bold 34px monospace';
          c.fillText(
            medianoche ? String(d.getUTCFullYear()) : Math.floor(s / 86400) + 'd ' + relojTexto,
            0,
            18,
          );
        });
        break;
      }
    }
  }
  function detalles() {
    if (jardin)
      for (let i = 0; i < w / 21; i++) {
        const brote =
          reducida.matches || id === 'muertos' ? 1 : Math.min(1, 0.25 + t / (1.1 + (i % 5) * 0.31));
        const h = (15 + 18 * sin(i * 4) ** 2) * (0.83 + 0.17 * sin(t * 1.3 + i)) * brote;
        const a = 10 + i * 21,
          b = 192 - h;
        linea('#297668', 2, a, 196, a + 3 * sin(t + i), b);
        roseta(
          a + 3 * sin(t + i),
          b,
          h * 0.37,
          id === 'muertos' ? (i % 2 ? flor : '#ffa515') : paleta[i % 5],
          id === 'muertos' ? 15 : 8,
        );
      }
    const niebla = id === 'leyendas',
      globos = id === 'infancia',
      alma = id === 'muertos';
    const n = Math.min(bajo ? 26 : 65, Math.floor(w / 14));
    for (let i = 0; i < n; i++) {
      const grande = globos && i % 4 === 0;
      const v = (i * 57 + t * (12 + (i % 7) * 2)) % 280;
      let a = (((i + 1) * 151.71 + w + sin(t * 0.86 + i) * 18) % (w + 25)) - 10,
        b = niebla ? 174 + 17 * sin(i + t * 0.45) : grande || alma ? 251 - v : v - 40;
      const fuerza =
        Math.max(0, 1 - (t - impulso) / 1.4) * Math.max(0, 1 - Math.hypot(a - px, b - py) / 89);
      a += (a - px) * fuerza * 2;
      b -= (grande ? 90 : 39) * fuerza;
      const color = paleta[i % 5];
      if (niebla) {
        grupo(a, b, 1, 0, () => luz(0, 0, 123, '#d0edff1d'), 0.27);
        continue;
      }
      if (alma) {
        luz(a, b, 16, '#ffdf8199');
        oval(a, b, 2, crema, 4);
        continue;
      }
      if (grande) {
        linea(crema, 1, a, b + 8, a + 3, b + 36);
        oval(a, b, 11, paleta[(i / 4) % 5], 15);
        oval(a - 4, b - 5, 2, crema, 4);
        continue;
      }
      grupo(a, b, 0.55 + (i % 3) * 0.25, t + i, () => {
        if (id === 'amor' && i % 2) trazo('M0 7C-19-4-3-10 0-4C4-10 17-4 0 7', rosa);
        else if (jardin || id === 'amor')
          trazo(
            'M-6 3Q-3-9 7-4Q5 5-6 3',
            id === 'primavera' ? '#6eaa48' : i % 2 ? '#ffb6b0' : rosa,
          );
        else if (globos || id === 'nuevo' || fiesta)
          caja(
            -2,
            -4,
            4,
            8,
            globos ? color : fiesta ? [jade, crema, flor][i % 3] : i % 2 ? oro : crema,
          );
        else oval(0, 0, 1.8, crema);
      });
    }
  }
  function pintar(ms: number) {
    if (document.hidden || !visible || !canvas.isConnected) return;
    if (!reducida.matches) raf = requestAnimationFrame(pintar);
    const delta = ms - prev;
    if (prev && delta < (bajo ? 40 : 30)) return;
    if (prev) t += Math.min(delta, 100) / 1000;
    prev = ms;
    cielo();
    if (fiesta || medianoche) for (let i = 0; i < 5; i++) artificio(i);
    c.drawImage(fondo, 0, 0, w, 220);
    protagonista();
    detalles();
    const fundido = c.createLinearGradient(0, 192, 0, 220);
    fundido.addColorStop(0, '#14141400');
    fundido.addColorStop(1, '#141414');
    c.fillStyle = fundido;
    c.fillRect(0, 192, w, 28);
    if (reducida.matches && id === 'nuevo') ultimo = window.setTimeout(arrancar, 1000);
  }
  function arrancar() {
    cancelAnimationFrame(raf);
    clearTimeout(ultimo);
    prev = 0;
    pintar(performance.now());
  }
  function mover(e: PointerEvent) {
    if (reducida.matches || !visible) return;
    const rect = canvas.getBoundingClientRect();
    px = ((e.clientX - rect.left) * w) / rect.width;
    py = ((e.clientY - rect.top) * 220) / rect.height;
    impulso = t;
  }
  const tam = new ResizeObserver(fondoEscena);
  tam.observe(canvas);
  const vista = new IntersectionObserver(([r]) => {
    visible = r.isIntersecting;
    arrancar();
  });
  vista.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (!fondoEscena()) arrancar();
  }, opts);
  reducida.addEventListener('change', arrancar, opts);
  window.addEventListener('pointermove', mover, opts);
  window.addEventListener('pointerdown', mover, opts);
  fondoEscena();
  return () => {
    visible = false;
    eventos.abort();
    tam.disconnect();
    vista.disconnect();
    cancelAnimationFrame(raf);
    clearTimeout(ultimo);
    canvas.remove();
  };
}
