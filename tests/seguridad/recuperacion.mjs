import { fotos } from '../../supabase/operaciones/fotos.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';
import { sql, token, otro, jwt } from './cuentas.mjs';

export async function ensayo(medios, guardar, edge) {
  const db = (cmd, input) =>
    execFileSync(
      'docker',
      ['compose', '-f', 'tests/seguridad/compose.yaml', 'exec', '-T', 'db', 'bash', '-ec', cmd],
      { encoding: 'utf8', input },
    );
  assert.equal(
    sql(`select count(*) from pg_class where relrowsecurity and oid in
    ('public.coberturas'::regclass,'public.cartelera'::regclass,'public.directorio'::regclass,
     'public.contacto'::regclass,'zh_privado.administradores'::regclass,'public.chat_messages'::regclass,
     'public.chat_settings'::regclass,'storage.objects'::regclass)`),
    '8',
  );
  const intento = async (origin, body, status) => {
    const res = await fetch(edge, {
      method: 'POST',
      headers: { origin, Authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body,
    });
    assert.equal(res.status, status);
  };
  await intento('https://example.invalid', JSON.stringify(guardar()), 403);
  await intento('http://127.0.0.1:4322', ' '.repeat(520001), 413);
  await medios(token, { ...guardar(), id: [] }, 400);
  await medios(token, { ...guardar(), conservar: true }, 400);
  const { registro: r } = await medios(token, guardar());
  const edicion = { ...guardar({ titulo: 'Respaldo', foto1: null }, r), conservar: true };
  await medios(otro, edicion, 403);
  const { registro: c } = await medios(token, edicion);
  assert.equal(c.foto1, r.foto1);
  const ruta = '?id=' + c.id + '&foto=1&v=' + c.version;
  await medios(null, null, 404, ruta);
  const tmp = mkdtempSync('/tmp/zh-fotos-');
  try {
    db(
      'PGSERVICEFILE=/tmp/servicio PGSERVICE=local DESTINO_PRIVADO=/tmp bash',
      readFileSync('supabase/operaciones/respaldo-editorial.sh'),
    );
    const rutas = db('cd /tmp/editorial; sha256sum -c SHA256SUMS >/dev/null; cat rutas.txt')
      .trim()
      .split('\n');
    assert.deepEqual(rutas, [r.foto1]);
    const copiar = (modo) => fotos(tmp + '/fotos', rutas, jwt, modo, true);
    await copiar('copiar');
    await medios(token, { accion: 'eliminar', id: c.id, version: c.version });
    assert.equal(sql('select count(*) from storage.objects'), '0');
    const file = tmp + '/fotos/' + readdirSync(tmp + '/fotos').find((s) => s.endsWith('.webp'));
    const ok = readFileSync(file);
    writeFileSync(file, 'error');
    await assert.rejects(copiar('restaurar'), /Copia dañada/);
    writeFileSync(file, ok);
    await copiar('restaurar');
    await copiar('restaurar');
    db(
      'pg_restore -U postgres -d postgres --single-transaction --exit-on-error -a -t coberturas /tmp/editorial/datos.dump',
    );
    await medios(null, null, 404, ruta);
    const res = await medios(token, null, 200, ruta);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), ok);
    await medios(token, { accion: 'eliminar', id: c.id, version: c.version });
    console.log(
      'RLS en 8 tablas, origen, tamaño, conservación, respaldo, copia dañada, restauración y privacidad verificados.',
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
