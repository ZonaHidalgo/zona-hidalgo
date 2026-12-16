import { expect, it } from 'vitest';
import { videoId, enlace, fechaTexto } from '../../src/admin/coberturas';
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
