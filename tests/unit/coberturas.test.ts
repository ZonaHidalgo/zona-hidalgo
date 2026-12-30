import { expect, it } from 'vitest';
import { mensajeRechazo, videoId, enlace, fechaTexto } from '../../src/admin/coberturas';
it('normaliza enlaces de video y descarta rastreo', () => {
  for (const url of [
    'youtu.be/abcdefghijk?si=1',
    'www.youtube.com/watch?v=abcdefghijk&t=1',
    'm.youtube.com/shorts/abcdefghijk',
    'youtube.com/live/abcdefghijk',
  ])
    expect(videoId('https://' + url)).toBe('abcdefghijk');
});
it('rechaza protocolos, dominios y rutas no válidos', () => {
  for (const url of [
    'http://youtu.be/abcdefghijk',
    'https://youtube.com.ejemplo.com/watch?v=abcdefghijk',
    'javascript:alert(1)',
    'https://youtu.be/user/abcdefghijk',
    'https://youtu.be/abc',
    'https://youtube.com@ejemplo.com/watch?v=abcdefghijk',
  ])
    expect(videoId(url)).toBeNull();
});
it('conserva el día civil y codifica el identificador', () => {
  expect(fechaTexto('2026-01-01')).toContain('2026');
  expect(enlace('a&b')).toBe('?cobertura=a%26b#galeria');
});
it('rechaza enlaces con dos identificadores de video y puertos alternativos', () => {
  expect(videoId('https://www.youtube.com/watch?v=abcdefghijk&v=mnopqrstuvw')).toBeNull();
  expect(videoId('https://youtu.be:8080/abcdefghijk')).toBeNull();
});
it('separa cada foto por versión para descartar enlaces obsoletos', async () => {
  const { rutaFoto } = await import('../../src/admin/coberturas');
  const r = {
    id: 'a&b',
    titulo: 'a',
    fecha: '2026-12-01',
    lugar: 'b',
    descripcion: 'c',
    video: 'abcdefghijk',
    publicado: true,
    version: 2,
    fotos: 1,
  };
  const url = new URL(rutaFoto(r, 1));
  expect(url.searchParams.get('id')).toBe(r.id);
  expect(url.searchParams.get('v')).toBe('2');
  expect(url.searchParams.get('foto')).toBe('1');
  expect(url.href).not.toBe(rutaFoto({ ...r, version: 3 }, 1));
});

it('distingue el rechazo de inserción sin mostrar texto del servidor', () => {
  expect(mensajeRechazo('ventana')).toContain('cerrada');
  expect(mensajeRechazo('cupo')).toContain('límite');
  expect(mensajeRechazo('proteccion')).toContain('bloqueó');
  expect(mensajeRechazo('restriccion')).toContain('regla');
  expect(mensajeRechazo('insercion')).toContain('rechazó la cobertura');
  expect(mensajeRechazo('datos internos')).toBe(mensajeRechazo(undefined));
});
