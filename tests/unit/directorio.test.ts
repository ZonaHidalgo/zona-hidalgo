import { it, expect } from 'vitest';
import { reglas, cruza, sitio, normalizar } from '../../src/lib/directorio';
import type { Perfil } from '../../src/admin/tipos';
import { estacion } from '../../src/lib/estacion';
const sabado: Perfil = {
  clase: 'programa',
  nombre: 'Test',
  inicio: '23:00',
  fin: '01:00',
  dias: [6],
  descripcion: 'Prueba',
  enlace: null,
  foto1: null,
  publicado: true,
};
it('reconoce un cruce de sábado a domingo y permite horarios consecutivos', () => {
  expect(cruza(sabado, { ...sabado, dias: [0], inicio: '00:30', fin: '01:00' })).toBe(true);
  expect(cruza(sabado, { ...sabado, dias: [0], inicio: '01:00', fin: '02:00' })).toBe(false);
  expect(cruza(sabado, { ...sabado, dias: [3, 4] })).toBe(false);
});
it('normaliza nombres antes de comparar', () =>
  expect(normalizar('  Dos   Palabras ')).toBe('dos palabras'));
it('admite los canales existentes y rechaza dominios parecidos', () => {
  for (const [k, v] of Object.entries(estacion.redes)) {
    const regla = reglas[k.toLowerCase() as keyof typeof reglas];
    expect(regla.test(v)).toBe(true);
    expect(regla.test(v.replace('.com/', '.com.example/').replace('.tv/', '.tv.example/'))).toBe(
      false,
    );
  }
});
it('comprueba contacto y enlaces del patrocinador', () => {
  expect(reglas.correo.test(estacion.correo)).toBe(true);
  expect(reglas.telefono.test(estacion.telefono)).toBe(true);
  expect(reglas.correo.test('usuario@dominio')).toBe(false);
  expect(reglas.whatsapp.test('abc')).toBe(false);
  expect(sitio.test('https://example.org/a?q=1')).toBe(true);
  for (const s of [
    'data:text/plain,test',
    'https://user@example.org',
    'https://127.0.0.1/',
    'http://example.org',
  ])
    expect(sitio.test(s)).toBe(false);
});
import { comprobarOriginal } from '../../src/admin/dimensiones';
import sharp from 'sharp';
import { videoId } from '../../src/admin/coberturas';
it('admite los tres formatos, con JPEG progresivo y WebP sin pérdida', async () => {
  for (const tipo of ['png', 'jpeg', 'webp'] as const) {
    const img = sharp({ create: { width: 50, height: 60, channels: 3, background: 'red' } });
    const bytes = await (
      tipo === 'jpeg'
        ? img.jpeg({ progressive: true })
        : tipo === 'webp'
          ? img.webp({ lossless: true })
          : img.png()
    ).toBuffer();
    await comprobarOriginal(new File([new Uint8Array(bytes)], 'foto', { type: 'image/' + tipo }));
  }
});
it('rechaza vídeo, peso excesivo y dimensiones excesivas antes de la decodificación', async () => {
  const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  bytes.writeUInt32BE(10000, 16);
  bytes.writeUInt32BE(10000, 20);
  await expect(
    comprobarOriginal(new File([new Uint8Array(bytes)], 'foto', { type: 'image/png' })),
  ).rejects.toThrow(/megapíxeles/);
  await expect(
    comprobarOriginal(new File([new Uint8Array(12582913)], 'foto', { type: 'image/jpeg' })),
  ).rejects.toThrow(/12 MB/);
  await expect(
    comprobarOriginal(new File(['video'], 'video.mp4', { type: 'video/mp4' })),
  ).rejects.toThrow(/YouTube/);
});
it('descarta enlaces de video ambiguos y direcciones mal formadas', () => {
  for (const v of [
    'https:youtu.be/abcdefghijk',
    'https://youtu.be/abcdefghijk?v=otro',
    'https://youtu.be/abcdefghijk?q=<texto>',
  ])
    expect(videoId(v)).toBeNull();
});
