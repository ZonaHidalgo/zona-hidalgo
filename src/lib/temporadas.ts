import { horaLocal } from './horario';

// MM-DD, ambos extremos incluidos. En solapamientos gana la primera temporada.
export const temporadas = [
  { id: 'navidad', inicio: '12-01', fin: '01-06', etiqueta: 'Efectos navideños' },
] as const;
export type Temporada = (typeof temporadas)[number];

export function enPeriodo(fecha: string, inicio: string, fin: string) {
  return inicio <= fin ? fecha >= inicio && fecha <= fin : fecha >= inicio || fecha <= fin;
}
export function temporadaActual(ahora: Date) {
  const { fecha } = horaLocal(ahora);
  return temporadas.find((t) => enPeriodo(fecha, t.inicio, t.fin));
}
