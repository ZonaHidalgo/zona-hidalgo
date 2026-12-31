// Ilustraciones en unidades de paisaje. Cada figura tiene su propio origen y articulaciones.
export const tau = Math.PI * 2,
  { sin, cos } = Math;
export const oro = '#ffbe47',
  flor = '#fa7042',
  jade = '#24b6a5',
  tinta = '#15182f',
  crema = '#fff1c6',
  rosa = '#ec3b70';
export const paleta = [flor, oro, jade, rosa, '#9272e8'];
const formas = new Map<string, Path2D>();
export function taller(c: CanvasRenderingContext2D) {
  function grupo(x: number, y: number, s: number, angulo: number, fn: () => void, sy = s) {
    c.save();
    c.translate(x, y);
    c.rotate(angulo);
    c.scale(s, sy);
    fn();
    c.restore();
  }
  function trazo(d: string, color: string, grosor = 0) {
    let ruta = formas.get(d);
    if (!ruta) {
      ruta = new Path2D(d);
      formas.set(d, ruta);
    }
    if (grosor) {
      c.strokeStyle = color;
      c.lineWidth = grosor;
      c.stroke(ruta);
    } else {
      c.fillStyle = color;
      c.fill(ruta);
    }
  }
  function linea(color: string, g: number, ...p: number[]) {
    c.strokeStyle = color;
    c.lineWidth = g;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  }
  function oval(x: number, y: number, r: number, color: string, h = r) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, 0, 0, tau);
    c.fill();
  }
  function caja(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function luz(x: number, y: number, r: number, color: string) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function roseta(x: number, y: number, r: number, color: string, n = 9) {
    grupo(x, y, r / 10, 0, () => {
      for (let i = 0; i < n; i++) {
        c.rotate(tau / n);
        oval(0, -6, 2.8, color, 4.6);
      }
      oval(0, 0, 4, oro);
      oval(0, 0, 2, '#ad421b');
    });
  }
  function maguey(x: number, y: number, s: number, color: string) {
    grupo(x, y, s, 0, () => {
      for (let i = -3; i < 4; i++)
        grupo(0, 0, 1 - 0.1 * Math.abs(i), i * 0.39, () => {
          trazo('M0 1 Q-12-8 0-43 Q0-24 6-16 Q10-5 0 1', color);
          trazo('M0-32 Q-4-13 1-5', '#ffffff31', 1);
        });
    });
  }
  return { c, grupo, trazo, linea, oval, caja, luz, roseta, maguey };
}
export type Pincel = ReturnType<typeof taller>;

// Fondo compuesto una sola vez al cambiar las dimensiones.
export function sierra(p: Pincel, w: number, noche: boolean, atardecer: boolean) {
  const { grupo, trazo, oval, caja, linea, maguey } = p;
  const fondo = noche ? '#454071' : atardecer ? '#c65c58' : '#5395a0';
  const medio = noche ? '#282753' : atardecer ? '#86465e' : '#256274';
  for (let i = 0; i < w + 500; i += 480) {
    grupo(i - 140, 0, 1, 0, () => {
      trazo(
        'M0 159L49 124L87 129L117 100L129 108L144 99L171 72L176 67L188 68L193 59L200 61L207 86L234 112L250 110L330 144L386 98L419 111L480 159V220H0Z',
        fondo,
      );
      trazo('M193 60L199 62L207 86L234 112L207 94L197 81L201 95L187 81Z', '#ffeac934');
      trazo(
        'M0 112L41 129L95 147L157 125L198 136L218 133L259 149L321 114L351 108L364 100L435 146L480 112V220H0Z',
        medio,
      );
    });
  }
  const ventanas = noche ? '#ffcd69' : '#17253e';
  for (let i = 0; i < w / 22 + 1; i++) {
    const x = i * 22,
      y = 158 + 9 * sin(i * 1.64) + 7 * cos(i * 0.48);
    caja(
      x,
      y,
      23,
      48,
      noche ? ['#482853', '#402846', '#572f51'][i % 3] : ['#ca6951', '#e1a351', '#597c86'][i % 3],
    );
    caja(x - 1, y, 24, 2, '#231b38');
    for (let j = 0; j < 3; j++) caja(x + 3 + j * 7, y + 5, 3, 5, ventanas);
  }
  // Reloj monumental y quiosco de la plaza.
  grupo(w * 0.16, 183, 0.79, 0, () => {
    caja(-16, -78, 32, 80, '#5b4055');
    caja(-13, -78, 20, 80, '#936259');
    for (let i = 0; i < 3; i++) {
      caja(-18, -34 * i - 8, 36, 4, '#342643');
      caja(-18, -34 * i - 8, 36, 1, oro);
    }
    for (let i = -1; i <= 1; i++) {
      caja(i * 9 - 2, -34, 4, 18, ventanas);
      oval(i * 9, -34, 2, ventanas, 4);
    }
    oval(0, -58, 11, tinta);
    oval(0, -58, 9, crema);
    linea(tinta, 1.6, -5, -61, 0, -58, 3, -64);
    trazo('M-19-78Q-8-80-5-96H5Q8-80 19-78Z', tinta);
    caja(-3, -101, 6, 7, tinta);
    linea(tinta, 2, 0, -100, 0, -109);
  });
  grupo(w * 0.84, 185, 0.84, 0, () => {
    for (let i = -2; i < 3; i++) {
      caja(i * 18 - 1.5, -52, 3, 52, tinta);
      oval(i * 18, -45, 2, ventanas);
    }
    trazo('M-48-49Q-10-52-3-86H3Q10-52 48-49L43-44H-43Z', '#341e37');
    for (let i = -2; i <= 2; i++) linea('#be6455', 1, 0, -82, i * 17, -50);
    linea(tinta, 2, 0, -85, 0, -99);
    oval(0, -88, 4, oro);
    caja(-40, -14, 80, 4, tinta);
    for (let i = -4; i < 5; i++) linea(tinta, 2, i * 8, -12, i * 8 + 4, 0, i * 8 + 8, -12);
  });

  caja(0, 182, w, 39, '#141414');
  for (let x = 0; x < w; x += 45) oval(x, 187, 48, tinta, 8 + sin(x) * 4);
  for (const x of [0, w]) {
    maguey(x, 192, 1.7, tinta);
    maguey(x === 0 ? 43 : w - 43, 195, 0.85, '#101927');
  }
}
