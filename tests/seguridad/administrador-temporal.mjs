// Solo servicios efímeros. El correo se captura en Mailpit y la restauración usa Storage local.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { verificar as verificarCopia } from '../../scripts/qa/cierre.mjs';
import { createHash } from 'node:crypto';
import { copyFileSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { fotos } from '../../supabase/operaciones/fotos.mjs';
import { pin } from './totp-local.mjs';

export async function prepararQA({ ejecutar: sql, post, uid, email, password }) {
  assert.match(process.env.COMPOSE_PROJECT_NAME || '', /^zh_prueba_\d+$/);
  assert(!process.env.ZH_COPIA_LOCAL && email === 'prueba@example.invalid');
  assert.match(uid, /^[0-9a-f-]{36}$/);
  const leer = (n) => readFileSync('supabase/operaciones/qa/' + n + '.sql', 'utf8');
  const iniciar = (id) => leer('01-abrir').replace('PEGAR_UID_NUEVO_DE_PRUEBAS', id);
  const pausa = leer('02-pausar'),
    limpiar = leer('03-autorizar-limpieza'),
    fin = leer('04-finalizar');
  const crear = await post('/admin/users', { email, password, email_confirm: true }, true);
  assert.equal(crear.status, 200);
  const qa = (await crear.json()).id;
  assert.match(qa, /^[0-9a-f-]{36}$/);
  assert.notEqual(qa, uid);
  const inicial = () =>
    sql(`select md5(to_jsonb(u)::text),
    (select md5(jsonb_agg(d order by id)::text) from public.directorio d),
    (select md5(to_jsonb(c)::text) from public.contacto c)
    from auth.users u where u.id='${uid}'`);
  const huella = inicial();
  assert(huella);
  assert.throws(() => sql(iniciar(uid)), /UID o estado/);
  assert.equal(sql("select to_regclass('zh_privado.prueba_f6') is null"), 't');
  assert.match(sql(iniciar(qa)), /^QA_ABIERTA/);
  for (const operacion of [
    'update public.contacto set telefono=telefono',
    'delete from public.directorio',
    "insert into public.cartelera(tipo,titulo,video) values('video','QA','abcdefghijk')",
  ])
    assert.throws(() => sql(operacion), /edición bloqueada/);
  assert.throws(() => sql(limpiar), /Estado de limpieza/);
  console.log('Rechazados UID del propietario, cambios ajenos y limpieza prematura.');

  return async (p, nueva, principal, verificar) => {
    const boton = (name) => p.getByRole('button', { name, exact: true });
    const menu = async (name) => {
      if (await boton('Menú').isVisible()) await boton('Menú').click();
      await boton(name).click();
    };
    const codigo = async (secreto) => {
      await p.locator('[name=codigo]').waitFor();
      // Esperar a que empiece un intervalo con un código nuevo.
      await p.waitForTimeout(30300 - (Date.now() % 30000));
      await p.fill('[name=codigo]', pin(secreto));
      await boton('Verificar código').click();
    };
    const entrar = async (secreto) => {
      await p.fill('[name=email]', email);
      await p.fill('[name=password]', nueva);
      await boton('Iniciar sesión').click();
      if (secreto !== principal) await p.selectOption('[name=autenticador]', { label: 'Respaldo' });
      await codigo(secreto);
      await boton('Nueva cobertura').waitFor();
    };
    const salir = async () => {
      await menu('Cerrar sesión');
      await boton('Iniciar sesión').waitFor();
      assert.equal(sql('select count(*) from auth.sessions'), '0');
    };
    await entrar(principal);
    await menu('Seguridad');
    await boton('Vincular otro dispositivo').click();
    const respaldo = await p.locator('.secreto').textContent();
    await codigo(respaldo);
    await p.getByText('Dispositivo vinculado', { exact: true }).waitFor();
    await salir();
    const reanudar = leer('02a-reanudar');
    assert.throws(() => sql(reanudar), /estado de reanudación/);
    assert.match(sql(pausa), /^QA_SIN_PERMISO/);
    assert.match(sql(reanudar), /^QA_REANUDADA/);
    await entrar(respaldo);
    await boton('Nueva cobertura').click();
    for (const [campo, valor] of Object.entries({
      titulo: 'QA-F6',
      fecha: '2026-01-01',
      lugar: 'Hidalgo',
      descripcion: 'Uso interno',
      video: 'https://youtu.be/abcdefghijk',
    }))
      await p.fill('[name=' + campo + ']', valor);
    await p.fill('[name=titulo]', 'Incompleto');
    await boton('Guardar borrador').click();
    await p.getByText(/título exacto QA-F6/).waitFor();
    await p.fill('[name=titulo]', 'QA-F6');
    await boton('Guardar borrador').click();
    await p.getByText(/exactamente dos fotografías/).waitFor();
    assert.equal(sql('select count(*) from public.coberturas'), '0');
    const guardar = async (archivos) => {
      await p.locator('input[type=file]').setInputFiles(archivos);
      await p.getByText('Fotos listas para guardar.').waitFor();
      await boton('Guardar borrador').click();
      await p.getByText('Borrador guardado.').waitFor();
    };
    const imagenes = ['src/assets/portada.jpeg', 'src/assets/img1.jpeg'];
    await guardar(imagenes);
    const rutas = () =>
      sql("select name from storage.objects where bucket_id='zh-coberturas' order by name")
        .split('\n')
        .filter(Boolean);
    const detalle = () => sql('select to_jsonb(c)::text from public.coberturas c');
    const antes = detalle(),
      originales = rutas();
    assert.equal(originales.length, 2);
    assert.equal(sql('set role anon; select count(*) from public.coberturas'), '0');
    assert.throws(() => sql('update public.coberturas set publicado=true'), /solo borrador/);
    assert.throws(() => sql('delete from public.coberturas'), /falta autorizar/);
    assert.throws(
      () =>
        sql('begin; update zh_privado.prueba_f6 set hasta=now(); delete from public.coberturas'),
      /ventana cerrada/,
    );
    const dir = mkdtempSync(join(tmpdir(), 'zh-qa-'));
    try {
      const backup = execFileSync(
        'docker',
        [
          'compose',
          '-f',
          'tests/seguridad/compose.yaml',
          'exec',
          '-T',
          'db',
          'pg_dump',
          '-U',
          'postgres',
          '-a',
          '--column-inserts',
          '-t',
          'public.coberturas',
          'postgres',
        ],
        { encoding: 'utf8' },
      );
      const copiar = (sub, modo) =>
        fotos(join(dir, sub), originales, process.env.ZH_SERVICE, modo, true);
      await copiar('original', 'copiar');
      assert.match(sql(pausa), /^QA_SIN_PERMISO\|1\|0\|1\|1\|2/);
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await boton('Iniciar sesión').waitFor();
      assert.equal(sql('select count(*) from auth.sessions'), '0');
      assert.throws(() => sql(fin), /Quedan datos/);
      assert.throws(() => sql(reanudar), /estado de reanudación/);
      writeFileSync(join(dir, 'copia.txt'), sql(leer('copia-b')));
      const archivo = (ruta) =>
        join(dir, 'original', createHash('sha256').update(ruta).digest('hex') + '.webp');
      for (const ruta of originales) copyFileSync(archivo(ruta), join(dir, ruta.split('/').at(-1)));
      assert.throws(() => verificarCopia(dir, uid));
      const { apertura } = verificarCopia(dir, qa);
      writeFileSync(join(dir, '1.webp'), 'truncado');
      assert.throws(() => verificarCopia(dir, qa));
      assert.throws(
        () =>
          sql(apertura.replace(/is distinct from '[a-f0-9]{64}'/, "is distinct from 'alterado'")),
        /copia y el estado/,
      );
      assert.match(sql(apertura), /^QA_LIMPIEZA/);
      console.log(
        'Copia vinculada al UID y los dos WebP. Titular, truncado y estado distinto rechazados.',
      );
      await entrar(respaldo);
      const editar = async () => {
        await p.getByTitle('Editar').click();
        await expect
          .poll(() =>
            p
              .locator('.pieza img')
              .evaluateAll((imgs) => imgs.filter((i) => i.naturalWidth > 0).length),
          )
          .toBe(2);
      };
      await editar();
      await boton('Quitar 2').click();
      await boton('Quitar 1').click();
      await guardar([...imagenes].reverse());
      assert.equal(rutas().length, 2);
      assert(rutas().every((x) => !originales.includes(x)));
      await editar();
      p.once('dialog', (d) => d.accept());
      await boton('Eliminar').click();
      await p.getByText('Cobertura eliminada.').waitFor();
      assert.equal(rutas().length, 0);
      await salir();
      assert.match(sql(pausa), /^QA_SIN_PERMISO\|1\|0\|0\|0\|0/);
      assert.throws(() => sql(fin), /Quedan datos/);
      const baja = await fetch('http://127.0.0.1:15432/admin/users/' + qa, {
        method: 'DELETE',
        redirect: 'error',
        headers: { Authorization: 'Bearer ' + process.env.ZH_SERVICE },
      });
      assert(baja.ok);
      assert.equal(sql(fin), 'QA_CERRADA');
      assert.equal(sql(verificar), 'SQL_VERIFICADO|1|0|0|f');
      assert.equal(inicial(), huella);
      console.log(
        'MFA doble, borrador, bloqueo de publicación, revocación y baja selectiva correctos.',
      );
      sql(backup);
      assert.equal(detalle(), antes);
      await copiar('original', 'restaurar');
      await copiar('restaurada', 'copiar');
      assert.deepEqual(
        readFileSync(join(dir, 'original/manifest.json')),
        readFileSync(join(dir, 'restaurada/manifest.json')),
      );
      assert.equal(inicial(), huella);
      console.log(
        'Restaurados en la pila local el borrador y sus dos WebP con las mismas huellas SHA-256.',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}
