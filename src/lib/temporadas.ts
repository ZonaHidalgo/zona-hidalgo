import { zonaHoraria } from './horario';

export const temporadas = [
  ['reyes', 'Reyes Magos', '01-01', '01-06'],
  ['amor', 'San Valentín', '02-01', '02-14'],
  ['primavera', 'Primavera', '03-20', '03-31'],
  ['infancia', 'Día del Niño', '04-25', '04-30'],
  ['madres', 'Día de las Madres', '05-01', '05-10'],
  ['padres', 'Día del Padre', '06-08', '06-21'],
  ['verano', 'Verano', '07-01', '07-31'],
  ['feria', 'Identidad hidalguense', '08-01', '08-31'],
  ['patrias', 'Fiestas Patrias', '09-01', '09-16'],
  ['leyendas', 'Noche de leyendas', '10-25', '10-31'],
  ['muertos', 'Día de Muertos', '11-01', '11-07'],
  ['navidad', 'Navidad', '12-01', '12-25'],
  ['nuevo', 'Año Nuevo', '12-26', '12-31'],
] as const;
export type Fiesta = (typeof temporadas)[number][0];
export function enPeriodo(fecha: string, inicio: string, fin: string) {
  return inicio <= fin ? fecha >= inicio && fecha <= fin : fecha >= inicio || fecha <= fin;
}
// Usamos un eje UTC ficticio para hacer aritmética sobre el reloj civil mexicano.
const formato = new Intl.DateTimeFormat('en-GB', {
  timeZone: zonaHoraria,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
export function civil(fecha: Date) {
  const p = Object.fromEntries(formato.formatToParts(fecha).map((v) => [v.type, Number(v.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
export function calendario(ms: number) {
  const fecha = new Date(ms),
    dia = fecha.toISOString().slice(5, 10);
  const tercera = 15 + ((7 - new Date(Date.UTC(fecha.getUTCFullYear(), 5, 1)).getUTCDay()) % 7);
  const t = temporadas.find(([id, , inicio, fin]) =>
    id === 'padres'
      ? fecha.getUTCMonth() === 5 &&
        fecha.getUTCDate() >= tercera - 7 &&
        fecha.getUTCDate() <= tercera
      : enPeriodo(dia, inicio, fin),
  );
  return t && { id: t[0], nombre: t[1] };
}
export const temporadaActual = (ahora: Date) => calendario(civil(ahora));
