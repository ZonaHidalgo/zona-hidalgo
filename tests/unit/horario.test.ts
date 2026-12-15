import { describe, it, expect } from 'vitest';
import { emisiones, horaLocal } from '../../src/lib/horario';
import { temporadaActual, enPeriodo } from '../../src/lib/temporadas';
import programas from '../../src/content/programas.json';

describe('Parrilla en hora de Tepeapulco', () => {
  const cartel = programas[0];
  const agenda = (fecha: string) => emisiones([cartel], new Date(fecha));
  it('respeta el cambio de día en México central', () => {
    expect(horaLocal(new Date('2026-12-06T05:59:00Z'))).toEqual({
      fecha: '12-05',
      dia: 6,
      minutos: 1439,
    });
  });
  it('anuncia el programa del sábado antes de las 18', () => {
    expect(agenda('2026-12-05T23:59:00Z')).toMatchObject({
      actual: undefined,
      proximo: { dia: 6, distancia: 0 },
    });
  });
  it('incluye la hora inicial y busca la siguiente emisión', () => {
    expect(agenda('2026-12-06T00:00:00Z')).toMatchObject({
      actual: cartel,
      proximo: { dia: 0, distancia: 1 },
    });
  });
  it('excluye el cierre del domingo y encuentra el sábado siguiente', () => {
    expect(agenda('2026-12-07T02:00:00Z')).toMatchObject({
      actual: undefined,
      proximo: { dia: 6, distancia: 6 },
    });
  });
  it('soporta un turno nocturno y días sin programación', () => {
    const turno = { ...cartel, dias: [6], inicio: '23:00', fin: '01:00' };
    expect(emisiones([turno], new Date('2026-12-06T06:10:00Z')).actual).toBe(turno);
    expect(emisiones([], new Date()).proximo).toBeUndefined();
  });
});
describe('Estaciones', () => {
  it.each([
    ['2026-12-01T05:59:59Z', false],
    ['2026-12-01T06:00:00Z', true],
    ['2027-01-07T05:59:59Z', true],
    ['2027-01-07T06:00:00Z', false],
  ] as const)('%s', (fecha, activa) => {
    expect(temporadaActual(new Date(fecha))?.id === 'navidad').toBe(activa);
  });
  it('admite un intervalo dentro del año', () => {
    expect(enPeriodo('09-16', '09-01', '09-30')).toBe(true);
    expect(enPeriodo('10-01', '09-01', '09-30')).toBe(false);
  });
});
