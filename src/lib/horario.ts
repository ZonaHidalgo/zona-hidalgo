export const zonaHoraria = 'America/Mexico_City';
const reloj = new Intl.DateTimeFormat('es-MX', {
  timeZone: zonaHoraria,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

export function horaLocal(fecha: Date) {
  const { year, month, day, hour, minute } = Object.fromEntries(
    reloj.formatToParts(fecha).map(({ type, value }) => [type, value]),
  );
  return {
    fecha: month + '-' + day,
    dia: new Date(Date.UTC(+year, +month - 1, +day)).getUTCDay(),
    minutos: +hour * 60 + +minute,
  };
}

export const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export interface Programa {
  nombre: string;
  dias: number[];
  inicio: string;
  fin: string;
}

function minutos(hora: string) {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

// Compara horas de pared del centro de México. Incluye la víspera para turnos nocturnos.
export function emisiones(programas: Programa[], fecha: Date) {
  const ahora = horaLocal(fecha);
  let actual: Programa | undefined;
  for (let distancia = -1; distancia <= 7; distancia++) {
    const dia = (ahora.dia + distancia + 7) % 7;
    const ordenados = programas
      .filter((p) => p.dias.includes(dia))
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
    for (const programa of ordenados) {
      const inicio = minutos(programa.inicio);
      const fin = minutos(programa.fin);
      const tiempo = ahora.minutos - distancia * 1440;
      if (tiempo < inicio) return { actual, proximo: { programa, dia, distancia } };
      if (tiempo < fin + (fin < inicio ? 1440 : 0)) actual = programa;
    }
  }
  return { actual, proximo: undefined };
}
