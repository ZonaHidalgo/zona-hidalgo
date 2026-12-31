import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { duplicar, verificar } from '../../scripts/qa/cierre.mjs';

const dir = mkdtempSync(join(tmpdir(), 'zh cierre '));
try {
  const uid = randomUUID(),
    id = randomUUID(),
    segunda = join(dir, 'otra ubicación');
  const imagen = readFileSync('logo-radio.webp');
  const objetos = [1, 2].map((i) => {
    writeFileSync(join(dir, i + '.webp'), imagen);
    return {
      ruta: id + '/' + randomUUID().replaceAll('-', '') + '/' + i + '.webp',
      bytes: imagen.length,
      etag: createHash('md5').update(imagen).digest('hex'),
    };
  });
  const ficha = {
    id,
    titulo: 'QA-F6',
    publicado: false,
    fotos: 2,
    foto1: objetos[0].ruta,
    foto2: objetos[1].ruta,
  };
  const datos = Buffer.from(JSON.stringify({ uid, objetos, ficha }));
  const celda = createHash('sha256').update(datos).digest('hex') + '.' + datos.toString('base64');
  writeFileSync(join(dir, 'copia.txt'), '\ufeff' + celda + '\r\n');
  assert.throws(() => duplicar(dir, randomUUID(), segunda));
  assert(!existsSync(segunda));
  assert.throws(() => duplicar(dir, uid, './copia-prohibida'));
  const copia = duplicar(dir, uid, segunda);
  assert.deepEqual(verificar(segunda, uid), copia);
  assert(!existsSync(join(segunda, '03-verificado.sql')));
  assert.throws(() => duplicar(dir, uid, segunda));
  writeFileSync(join(segunda, '1.webp'), imagen.subarray(1));
  assert.throws(() => verificar(segunda, uid));
  console.log(
    'Copia doble verificada. UID ajeno, destino Git, sobrescritura y truncamiento rechazados.',
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
