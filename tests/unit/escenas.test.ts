import { it, expect } from 'vitest';
import { temporadaActual, calendario } from '../../src/lib/temporadas';

const periodos = [
  ['reyes', 1, 1, 6],
  ['amor', 2, 1, 14],
  ['primavera', 3, 20, 31],
  ['infancia', 4, 25, 30],
  ['madres', 5, 1, 10],
  ['verano', 7, 1, 31],
  ['feria', 8, 1, 31],
  ['patrias', 9, 1, 16],
  ['leyendas', 10, 25, 31],
  ['muertos', 11, 1, 7],
  ['navidad', 12, 1, 25],
  ['nuevo', 12, 26, 31],
] as const;
for (const [id, mes, primero, ultimo] of periodos)
  it(id + ' en la medianoche de Ciudad de México', () => {
    for (const y of [2026, 2027, 2028]) {
      const a = Date.UTC(y, mes - 1, primero, 6),
        b = Date.UTC(y, mes - 1, ultimo + 1, 6);
      for (const t of [a, b - 1]) expect(temporadaActual(new Date(t))?.id).toBe(id);
      for (const t of [a - 1, b]) expect(temporadaActual(new Date(t))?.id).not.toBe(id);
    }
  });
it('ocho fechas exactas alrededor del tercer domingo, incluso en años bisiestos', () => {
  for (let y = 2025; y < 2060; y++) {
    const dias = Array.from({ length: 30 }, (_, i) => Date.UTC(y, 5, 1 + i));
    const domingo = dias.filter((d) => new Date(d).getUTCDay() === 0)[2];
    expect(dias.filter((d) => calendario(d)?.id === 'padres')).toEqual(
      dias.filter((d) => d >= domingo - 7 * 86400000 && d <= domingo),
    );
  }
});
