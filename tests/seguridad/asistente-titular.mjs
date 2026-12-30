import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { completarAlta, plantilla } from '../../scripts/titular.mjs';

const alta = plantilla('alta');
const consulta = plantilla('verificar');
assert.match(consulta, /^begin read only;/m);
assert(!consulta.includes('insert into zh_privado.administradores'));
for (const archivo of [alta, consulta]) {
  assert(archivo.includes('SQL_VERIFICADO'));
  assert(archivo.includes('segundo_factor_obligatorio'));
  assert(archivo.includes('chat_realtime'));
  assert(!archivo.includes('create table'));
}
const id = randomUUID();
assert.equal(completarAlta(alta, id.toUpperCase()).replace(id, 'PEGAR_UID_AQUI'), alta);
for (const valor of [
  '',
  '00000000-0000-0000-0000-000000000000',
  id + ';',
  'uid',
  'editor@example.invalid',
  id + '\n',
  id + id,
])
  assert.throws(() => completarAlta(alta, valor));
for (const plantilla of [consulta, alta + alta]) assert.throws(() => completarAlta(plantilla, id));
assert.throws(() => plantilla('02-aplicar.sql'));
console.log(
  'Asistente sin red: huellas 03 y 04, sustitución única y 10 entradas inválidas verificadas.',
);

// Simula una actualización de una copia Windows anterior a .gitattributes.
// Se trabaja solo sobre archivos públicos en un directorio desechable.
const dir = mkdtempSync(join(tmpdir(), 'zh-crlf-'));
try {
  const copiar = (ruta) => {
    const destino = join(dir, ruta);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, readFileSync(ruta, 'utf8').replace(/\r?\n/g, '\r\n'));
  };
  copiar('scripts/titular.mjs');
  for (const sub of ['migrations', 'operaciones']) {
    const base = join('supabase', sub);
    for (const nombre of readdirSync(base, { recursive: true }))
      if (/\.(?:sql|sha256|mjs)$/.test(nombre)) copiar(join(base, nombre));
  }
  const win = await import(pathToFileURL(join(dir, 'scripts', 'titular.mjs')).href);
  assert(win.plantilla('alta') === alta && win.plantilla('verificar') === consulta);
  const archivo = join(dir, 'supabase', 'operaciones', 'panel', 'propietario.sql');
  writeFileSync(archivo, readFileSync(archivo, 'utf8') + '\r\n-- Cambio de control');
  assert.throws(() => win.plantilla('alta'), /Huella distinta/);
  console.log('CRLF produce SQL idéntico. Una plantilla alterada se rechaza.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
