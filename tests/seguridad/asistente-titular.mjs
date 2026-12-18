import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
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
