import { describe, it, expect } from 'vitest';
import { validarSolicitud } from '../../src/lib/recuperacion';
const ahora = Date.now();
const solicitud = {
  hasta: ahora + 3600000,
  verificador: JSON.stringify('a'.repeat(56) + '/recovery'),
};

describe('recuperación entre pestañas', () => {
  it('acepta el formato del SDK con o sin clave publicable de la vista', () => {
    for (const publica of [undefined, 'sb_publishable_' + 'x'.repeat(30)]) {
      const dato = { ...solicitud, publica };
      expect(validarSolicitud(JSON.stringify(dato), ahora)).toEqual(dato);
    }
  });
  it('rechaza un registro corrupto', () => {
    for (const raw of [null, '', '{', 'null', '[]']) expect(validarSolicitud(raw)).toBeNull();
  });
  it.each([
    { hasta: ahora },
    { hasta: ahora + 3600001 },
    { hasta: 'mañana' },
    { publica: 'no-publicable' },
    { publica: 123 },
    { verificador: 'inválido' },
    { verificador: JSON.stringify('a'.repeat(56)) },
  ])('rechaza solicitudes caducadas, alteradas o de otros flujos (%#)', (cambio) => {
    expect(validarSolicitud(JSON.stringify({ ...solicitud, ...cambio }), ahora)).toBeNull();
  });
});
