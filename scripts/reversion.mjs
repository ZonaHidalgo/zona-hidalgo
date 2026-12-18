// Reconstruye solo la portada aprobada. No usa npm, red, Supabase ni credenciales.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const revision = 'd4341db7f53ccf7a90a2e57972f3dab3568310bf';
const huellas = {
  'index.html': '64414ac779330755c862a030f56b4613ae578377fa73e3d2fcf32b5eeb19d0bf',
  'logo.jpg': 'bc628229c27213d3e34eca43cda12e5b490e2c90ad4914fd151c7941ce3d4b13',
  'logo-radio.webp': '1643ab4bbe00aec4f946e7a3ebc25bbdac58906395074dfb1345251fb91af583',
  'mantenimiento/archivo-OFL.txt':
    'c3c8402eec0e31dc9a76851235b1c02a0bb821488b2db8e35bcc2ab60ca8fc2b',
  'mantenimiento/archivo-latin.woff2':
    'e3a28eade21a900c7155a247757f4b2834c07bb7ef07ad7efa55cebaac1e8f5e',
  'mantenimiento/estilos.css': '063e0c183a08f4cae964077843bcee69fa72fc3df6e8b7436b07a90c719bfada',
  'mantenimiento/noche.css': '163df70428fc8f3042c6410212553c6928fd2fd98dd245471189404509d5def2',
  'mantenimiento/precarga.css': '746ec73a8dd7a80126dd55ba69480ca1326a06c66fbb14ca3e8fe0787c13804a',
  'mantenimiento/temporadas.js': 'e03a1650762ca68ea311a10f342057969f95e63544ae12afbafef5c2c1201ba6',
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
export function comprobar(dir) {
  const encontrados = readdirSync(dir, { recursive: true, withFileTypes: true });
  for (const e of encontrados)
    assert(e.isFile() || (e.isDirectory() && e.name === 'mantenimiento'));
  assert.equal(encontrados.length, Object.keys(huellas).length + 1);
  for (const [ruta, esperada] of Object.entries(huellas)) {
    assert.equal(
      sha(readFileSync(join(dir, ruta))),
      esperada,
      'Archivo de reversión alterado: ' + ruta,
    );
  }
}
export function preparar(dir) {
  const archivos = Object.entries(huellas).map(([ruta, esperada]) => {
    const bytes = execFileSync('git', [
      '--no-replace-objects',
      'cat-file',
      'blob',
      revision + ':' + ruta,
    ]);
    assert.equal(sha(bytes), esperada);
    return [ruta, bytes];
  });
  // Falla si ya existe la carpeta. No sobrescribir ninguna salida del operador.
  mkdirSync(dir);
  mkdirSync(join(dir, 'mantenimiento'));
  for (const [ruta, bytes] of archivos) writeFileSync(join(dir, ruta), bytes, { flag: 'wx' });
  comprobar(dir);
  console.log('Mantenimiento verificado. Nueve archivos de ' + revision + '.');
}
if (import.meta.main) preparar(process.argv[2] ?? 'dist');
