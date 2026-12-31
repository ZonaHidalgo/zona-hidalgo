import { type Pincel, sin, cos, tau, tinta, oro, flor, crema, rosa, jade, paleta } from './taller';

export function caminante(
  p: Pincel,
  x: number,
  s: number,
  paso: number,
  tipo: 'madre' | 'padre' | 'menor' | 'catrina' | 'zombi',
) {
  const { grupo, trazo, linea, oval, roseta } = p;
  const nino = tipo === 'menor',
    falda = tipo === 'madre' || tipo === 'catrina',
    huesos = tipo === 'catrina',
    z = tipo === 'zombi';
  const piel = huesos ? crema : z ? '#80a399' : '#f4aa77',
    blusa = huesos ? '#96347a' : nino ? oro : z ? '#596279' : jade;
  grupo(x, 188, s, 0, () => {
    for (const lado of [-1, 1]) {
      const a = sin(paso) * lado,
        k = Math.max(0, cos(paso) * lado),
        pie = a * 11;
      linea(tinta, 7, 0, -35, a * 4 + k * 6, -18, pie, -3 - 5 * k, pie + 5, -3 - 5 * k);
    }
    grupo(0, -35 - Math.abs(cos(paso)) * 1.6, 1, z ? 0.29 : 0.02 * sin(paso), () => {
      if (falda) {
        trazo('M-7-7Q-13 16-26 29Q-9 38 19 30L7-7Z', huesos ? '#862765' : '#c32257');
        trazo('M-20 22Q-8 28 16 23', oro, 3);
        trazo('M-24 28Q-9 34 17 28', rosa, 3);
        for (let i = 0; i < 5; i++)
          roseta(i * 6 - 14, 18 + 2 * sin(i), 3.3, i % 2 ? crema : flor, 6);
      }
      trazo('M-9 1L-10-21Q-3-31 8-24L10 1Z', blusa);
      if (!z) {
        trazo('M-8-20L0-14L8-20', crema, 2);
        trazo('M-9-16L0-10L8-16', rosa, 2);
      }
      oval(1, -34, 10, piel, 11);
      if (!huesos) trazo('M-8-28Q-17-49 6-46L13-41L1-39L-4-32L-3-26Z', tinta);
      if (falda) {
        oval(-10, -38, 7, tinta);
        linea(tinta, 5, -10, -37, -12, -22, -16, -15);
        roseta(-8, -41, 6, flor);
      }
      oval(6, -35, huesos ? 3 : 1.2, tinta);
      if (huesos) {
        oval(-2, -35, 3, tinta);
        linea(tinta, 1, -2, -28, 6, -28);
        for (let i = 0; i < 4; i++) linea(tinta, 1, i * 2, -30, i * 2, -27);
        oval(0, -47, 14, '#34204a', 10);
        oval(0, -44, 27, tinta, 4);
        for (let i = -2; i <= 2; i++) roseta(i * 7, -48 - i * i, 6, i % 2 ? flor : oro);
      }
      if (tipo === 'padre') {
        oval(1, -42, 19, '#d38439', 3);
        trazo('M-10-42L-7-52H8L12-42Z', oro);
      }
      if (z) {
        oval(6, -35, 1, oro);
        linea(tinta, 1, 2, -30, 8, -29);
        linea(piel, 5, 5, -23, 18, -27, 34, -33 + sin(paso) * 3);
      }
      const mano = z ? 32 : nino ? -18 : 17;
      linea(blusa, 6, -6, -21, z ? 12 : mano * 0.5, -11, mano, z ? -21 : nino ? -18 : 1);
      oval(mano, z ? -21 : nino ? -18 : 1, 3, piel);
    });
  });
}
export function cometa(
  p: Pincel,
  x: number,
  y: number,
  t: number,
  color: string,
  origen: number,
  base: number,
) {
  const { c, grupo, trazo, linea } = p;
  c.beginPath();
  c.moveTo(origen, base);
  c.quadraticCurveTo(x - 32, y + 92 + sin(t) * 6, x, y);
  c.strokeStyle = '#fff3d7ba';
  c.lineWidth = 1;
  c.stroke();
  grupo(x, y, 1, 0.2 * sin(t) + 0.24, () => {
    trazo('M0-25L22-6L0 29L-22-6Z', color);
    trazo('M0-25L22-6H0L-22-6L0 29Z', oro);
    linea(crema, 1, 0, -25, 0, 29);
    linea(crema, 1, -22, -6, 22, -6);
    let a = 0;
    for (let i = 1; i < 13; i++) {
      const b = sin(t * 3 - i * 0.45) * i * 0.8;
      linea(crema, 1, a, 25 + i * 4, b, 29 + i * 4);
      if (i % 3 === 0) grupo(b, 29 + i * 4, 1, b * 0.08, () => trazo('M-6-3L6 3V-3L-6 3Z', color));
      a = b;
    }
  });
}
export function ave(p: Pincel, x: number, y: number, t: number, s: number, color: string) {
  const { grupo, trazo, oval } = p;
  grupo(
    x,
    y,
    s,
    0,
    () => {
      trazo('M-5-2L-27-8L-20 0L-29 9L0 5Z', color);
      oval(0, 0, 13, color, 7);
      oval(10, -6, 6, color);
      oval(12, -7, 1, tinta);
      trazo('M15-8L22-5L15-4Z', oro);
      grupo(
        -1,
        0,
        1,
        0.1,
        () => trazo('M9 1Q2-19-21-24Q-12-19-14-14L-19-15Q-8 7 9 1', '#ffce72'),
        0.36 + 0.6 * sin(t * 6),
      );
    },
    Math.abs(s),
  );
}
export function globo(p: Pincel, x: number, y: number, s: number, i: number) {
  const { grupo, trazo, linea, oval, caja } = p;
  grupo(x, y, s, 0, () => {
    for (const k of [-1, 1]) linea(tinta, 1, k * 9, 30, k * 5, 43);
    caja(-6, 42, 12, 8, '#773c34');
    caja(-7, 41, 14, 3, oro);
    const forma = 'M-8 33C-15 15-34 10-30-13C-24-48 24-48 30-13C34 10 15 15 8 33Z';
    for (const [j, color] of [paleta[i], crema, paleta[(i + 2) % 5], oro].entries())
      grupo(0, 0, 1 - j * 0.27, 0, () => trazo(forma, color), 1);
    trazo('M-29-2L-19 6L-10-1L0 7L10-1L19 6L29-2', tinta, 3);
    oval(0, 7, 3, crema);
    caja(-8, 31, 16, 4, tinta);
  });
}
export function feria(p: Pincel, x: number, t: number, noche: boolean) {
  const { grupo, c, oval, linea, caja, trazo, luz } = p;
  for (const lado of [-1, 1])
    grupo(x + lado * 104, 182, 0.85, 0, () => {
      caja(-32, -37, 64, 37, '#8a2640');
      trazo('M-40-37L0-74L40-37Z', rosa);
      trazo('M-26-37L0-74L-9-37H9L0-74L26-37Z', crema);
      for (let k = -3; k <= 3; k++) oval(k * 10, -37, 5, k % 2 ? rosa : oro);
      caja(-26, -30, 52, 20, tinta);
      for (let k = -2; k <= 2; k++) oval(k * 10, -17, 4, paleta[k + 2]);
    });
  grupo(x, 92, 1, 0, () => {
    linea(tinta, 9, -38, 92, 0, 0, 38, 92);
    linea(flor, 3, -38, 92, 0, 0, 38, 92);
    for (const r of [51, 65]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.lineWidth = 4;
      c.strokeStyle = tinta;
      c.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const a = t * 0.21 + (i * tau) / 14,
        dx = 65 * cos(a),
        dy = 65 * sin(a);
      linea('#dd935d', 1.7, 0, 0, dx, dy, 51 * cos(a + 0.22), 51 * sin(a + 0.22));
      if (noche) luz(dx, dy, 18, '#ffab3988');
      grupo(dx, dy, 1, 0.09 * sin(a * 4 + t), () => {
        oval(0, 0, 4, crema);
        linea(tinta, 1, -6, 13, -5, 3, 5, 3, 6, 13);
        caja(-8, 10, 16, 8, paleta[i % 5]);
        caja(-8, 9, 16, 2, crema);
      });
    }
    oval(0, 0, 11, flor);
    oval(0, 0, 6, oro);
  });
}
