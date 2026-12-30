import { describe, it, expect } from 'vitest';
import { emisiones, horaLocal } from '../../src/lib/horario';
import { temporadaActual, enPeriodo } from '../../src/lib/temporadas';
import programas from '../../src/content/programas.json';

describe('Parrilla en hora de Tepeapulco', () => {
  const cartel = programas.find((p) => p.id === 'cotorreando-y-anime')!;
  const agenda = (fecha: string) => emisiones([cartel], new Date(fecha));
  it('respeta el cambio de día en México central', () => {
    expect(horaLocal(new Date('2026-12-06T05:59:00Z'))).toEqual({
      fecha: '12-05',
      dia: 6,
      minutos: 1439,
    });
  });
  it('conserva el horario oficial de fin de semana', () => {
    expect(cartel).toMatchObject({ dias: [6, 0], inicio: '20:00', fin: '21:30' });
  });
  // Hora local expresada con el desfase del centro de México.
  it.each([
    ['2026-12-05T18:00:00', false, 6, 0],
    ['2026-12-05T19:59:59', false, 6, 0],
    ['2026-12-05T20:00:00', true, 0, 1],
    ['2026-12-05T21:29:59', true, 0, 1],
    ['2026-12-05T21:30:00', false, 0, 1],
    ['2026-12-06T19:59:59', false, 0, 0],
    ['2026-12-06T20:00:00', true, 6, 6],
    ['2026-12-06T21:29:59', true, 6, 6],
    ['2026-12-06T21:30:00', false, 6, 6],
  ] as const)('programa actual y siguiente el %s', (fecha, activo, dia, distancia) => {
    const resultado = agenda(fecha + '-06:00');
    expect(resultado.actual).toBe(activo ? cartel : undefined);
    expect(resultado.proximo).toMatchObject({ programa: cartel, dia, distancia });
  });
  it('soporta un turno nocturno y días sin programación', () => {
    const turno = { ...cartel, dias: [6], inicio: '23:00', fin: '01:00' };
    expect(emisiones([turno], new Date('2026-12-06T06:10:00Z')).actual).toBe(turno);
    expect(emisiones([], new Date()).proximo).toBeUndefined();
  });
});
describe('Estaciones', () => {
  it.each([
    ['2026-12-01T05:59:59Z', undefined],
    ['2026-12-01T06:00:00Z', 'navidad'],
    ['2026-12-26T05:59:59Z', 'navidad'],
    ['2026-12-26T06:00:00Z', 'reyes'],
    ['2027-01-07T05:59:59Z', 'reyes'],
    ['2028-01-01T06:00:00Z', 'reyes'],
    ['2027-01-07T06:00:00Z', undefined],
  ] as const)('%s', (fecha, activa) => {
    expect(temporadaActual(new Date(fecha))?.id).toBe(activa);
  });
  it('admite un intervalo dentro del año', () => {
    expect(enPeriodo('09-16', '09-01', '09-30')).toBe(true);
    expect(enPeriodo('10-01', '09-01', '09-30')).toBe(false);
  });
});
