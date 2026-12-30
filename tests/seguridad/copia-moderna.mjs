// Integridad y cabeceras en memoria. Sin red ni objetos reales.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fotos } from '../../supabase/operaciones/fotos.mjs';

await mkdir('dist-privada', { recursive: true });
const tmp = await mkdtemp('dist-privada/copia-');
const objeto = await readFile('logo-radio.webp');
const rutas = [randomUUID() + '/' + randomUUID().replaceAll('-', '') + '/1.webp'];
const pedir = globalThis.fetch;
try {
  for (const moderna of [true, false]) {
    const dir = join(tmp, moderna ? 'moderna' : 'anterior');
    const clave = moderna ? 'sb_secret_' + randomUUID() : 'prueba.local.ficticia';
    let actual = objeto;
    let escrituras = 0;
    globalThis.fetch = async (_, op) => {
      assert.equal(op.headers.apikey, clave);
      assert.equal(op.headers.Authorization, moderna ? undefined : 'Bearer ' + clave);
      assert.equal(op.redirect, 'error');
      if (op.method === 'POST') {
        assert.equal(op.headers['x-upsert'], 'false');
        assert.equal(actual, null);
        actual = op.body;
        escrituras++;
        return new Response();
      }
      return actual ? new Response(actual) : new Response(null, { status: 404 });
    };
    await fotos(dir, rutas, clave, 'copiar', true);
    actual = null;
    await fotos(dir, rutas, clave, 'restaurar', true);
    await fotos(dir, rutas, clave, 'restaurar', true);
    assert.deepEqual(actual, objeto);
    const [foto] = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));
    foto.sha = 'alterada';
    await writeFile(join(dir, 'manifest.json'), JSON.stringify([foto]));
    await assert.rejects(fotos(dir, rutas, clave, 'restaurar', true), /Copia dañada/);
    assert.equal(escrituras, 1);
  }
  console.log(
    'Storage simulado: dos formatos, recuperación sin sobrescritura y rechazo de manifiesto alterado.',
  );
} finally {
  globalThis.fetch = pedir;
  await rm(tmp, { recursive: true, force: true });
}
