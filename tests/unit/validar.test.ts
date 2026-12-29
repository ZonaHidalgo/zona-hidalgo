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
