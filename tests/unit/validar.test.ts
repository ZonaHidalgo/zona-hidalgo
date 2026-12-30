import { expect, it } from 'vitest';
import { errorCampo, errorQA } from '../../src/admin/validar';

it.each([
  ['titulo', ' ', 'text'],
  ['lugar', '<a>', 'text'],
  ['nombre', 'A\tB', 'text'],
  ['descripcion', 'A\u0000B', 'textarea'],
  ['fecha', '2025-02-29', 'date'],
  ['fecha', '2101-01-01', 'date'],
  ['inicio', '1999-12-31T23:59', 'datetime-local'],
  ['inicio', '2027-12-31T17:00:05', 'datetime-local'],
  ['fin', '24:00', 'time'],
  ['codigo', '1234ab', 'text'],
  ['video', 'https://youtube.com.example.org/watch?v=abcdefghijk', 'url'],
  ['email', 'a@localhost', 'email'],
])('rechaza %s inválido en %s', (campo, valor, tipo) => {
  expect(errorCampo(campo, valor, 140, tipo)).toBeTruthy();
});

it('admite texto editorial, fechas y códigos válidos y respeta la contraseña visible', () => {
  expect(errorCampo('descripcion', 'Uno\nDos', 800, 'textarea')).toBe('');
  expect(errorCampo('fecha', '2028-02-29', 160, 'date')).toBe('');
  expect(errorCampo('inicio', '2028-02-29T23:59', 160, 'datetime-local')).toBe('');
  expect(errorCampo('codigo', '001234', 6, 'text')).toBe('');
  expect(errorCampo('password', '<>', 256, 'text')).toBe('');
  expect(errorCampo('titulo', 'a'.repeat(121), 120, 'text')).toBeTruthy();
});

it('reproduce las condiciones de la primera escritura temporal antes de transferir fotos', () => {
  expect(errorQA('Otro', false, 2)).toMatch(/QA-F6/);
  expect(errorQA('QA-F6', true, 2)).toMatch(/borradores/);
  for (const n of [0, 1, 3]) expect(errorQA('QA-F6', false, n)).toMatch(/dos fotografías/);
  expect(errorQA('QA-F6', false, 2)).toBe('');
});

import { normalizarCampo, eventoVencido } from '../../src/admin/validar';
import { mensajeError } from '../../src/admin/errores';
import { videoId } from '../../src/admin/coberturas';

it('normaliza sin alterar contraseñas, párrafos ni identificadores de perfiles', () => {
  expect(normalizarCampo('password', '  a b ')).toBe('  a b ');
  expect(normalizarCampo('descripcion', '  Uno\nDos  ')).toBe('Uno\nDos');
  expect(normalizarCampo('nombre', ' Ana    María ')).toBe('Ana María');
  expect(normalizarCampo('telefono', '+52 (771) 123-4567')).toBe('527711234567');
  expect(normalizarCampo('facebook', 'https://Facebook.com/profile.php?id=123&utm_source=ig')).toBe(
    'https://facebook.com/profile.php?id=123',
  );
  expect(normalizarCampo('enlace', 'https://Ejemplo.mx/ruta?x=3')).toBe(
    'https://ejemplo.mx/ruta?x=3',
  );
  expect(videoId(' https://youtube-nocookie.com/embed/abcdefghijk?start=2 ')).toBe('abcdefghijk');
  expect(videoId('https://youtu.be/abcdefghijk/?si=abc')).toBe('abcdefghijk');
});
it('distingue el minuto vigente del evento anterior según Ciudad de México', () => {
  const ahora = new Date('2027-01-01T05:59:50Z');
  expect(eventoVencido('2026-12-31T23:58', ahora)).toBe(true);
  expect(eventoVencido('2026-12-31T23:59', ahora)).toBe(false);
  expect(eventoVencido('2027-01-01T00:00', ahora)).toBe(false);
});
it.each([
  [{ code: '23505' }, 'igual'],
  [{ code: 'PGRST116' }, 'cambió'],
  [{ status: 401 }, 'sesión'],
  [{ status: 403 }, 'permiso'],
  [{ status: 503 }, 'servidor'],
  [{ status: 0 }, 'Conexión'],
  [{ code: 'P0001', message: 'QA: edición bloqueada' }, 'restringida'],
  [{ motivo: 'almacenamiento' }, 'almacenamiento'],
  [{ code: '23514' }, 'regla'],
  [{ code: 'P0001', message: 'Sin espacio' }, 'límite'],
])('clasifica %o y oculta detalles', (e, fragmento) => {
  const msg = mensajeError({ details: 'fila privada', ...e });
  expect(msg).toContain(fragmento);
  expect(msg).not.toContain('privada');
});
