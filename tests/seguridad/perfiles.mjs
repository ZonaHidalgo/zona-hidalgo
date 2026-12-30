import { request, token, otro, sql, pruebas } from './cuentas.mjs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
export async function permisos() {
  const inicio = pruebas;
  let cuenta = 0;
  const programa = {
    clase: 'programa',
    nombre: 'Prueba local',
    descripcion: 'Horario de prueba',
    dias: [6],
    inicio: '23:00',
    fin: '01:00',
    publicado: true,
    enlace: null,
    foto1: null,
  };
  async function medios(auth, ficha, codigos, prev, query = '') {
    const res = await fetch('http://127.0.0.1:15435/' + query, {
      method: query ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: 'Bearer ' + auth } : {}),
      },
      body: query
        ? undefined
        : JSON.stringify({
            tabla: 'directorio',
            accion: ficha ? 'guardar' : 'eliminar',
            ficha,
            id: prev?.id,
            version: prev?.version,
          }),
    });
    cuenta++;
    assert.ok(
      codigos.includes(res.status),
      'Respuesta de medios ' + res.status + ' esperada ' + codigos + ' en caso ' + cuenta,
    );
    if (res.ok && !query) return (await res.json()).registro;
    await res.body?.cancel();
  }
  assert.equal((await request('/directorio', 200)).length, 3);
  await request('/contacto?id=eq.true', 401, 'PATCH', null, { correo: 'test@example.org' });
  assert.deepEqual(
    await request('/contacto?id=eq.true', 200, 'PATCH', otro, { telefono: '521111111111' }),
    [],
  );
  await request('/contacto?id=eq.true', 403, 'PATCH', token, { version: 6 });
  await request('/contacto?id=eq.true', 403, 'DELETE', token);
  for (const invalido of [
    { correo: 'x@.' },
    { telefono: '123' },
    { whatsapp: 'texto' },
    { instagram: 'https://instagram.com.ejemplo.invalid/a' },
    { youtube: 'javascript:prueba' },
    { tiktok: 'http://tiktok.com/@prueba' },
    { facebook: 'https://facebook.com/a?x=<texto>' },
    { twitch: 'https://usuario@twitch.tv/test' },
  ])
    await request('/contacto?id=eq.true', 400, 'PATCH', token, invalido);
  for (const rol of [null, otro, token]) {
    await request('/directorio', rol ? 403 : 401, 'POST', rol, programa);
    await request('/directorio?clase=eq.persona', rol ? 403 : 401, 'DELETE', rol);
    await request('/directorio?clase=eq.persona', rol ? 403 : 401, 'PATCH', rol, {
      publicado: false,
    });
  }
  await medios(null, programa, [401]);
  await medios(otro, programa, [403]);
  for (const campos of [
    { dias: [] },
    { dias: [1, 1] },
    { dias: [7] },
    { inicio: '25:00' },
    { fin: '23:00' },
    { nombre: ' ' },
    { nombre: 'x'.repeat(101) },
    { descripcion: '<b>x</b>' },
    { enlace: 'https://example.org' },
    { foto2: null },
    { clase: 'otro' },
    { origen: 'argel' },
  ])
    await medios(token, { ...programa, ...campos }, [400]);
  await medios(token, { ...programa, foto1: Buffer.from('video.mp4').toString('base64') }, [422]);
  const imagen = await sharp('src/assets/portada.jpeg').resize(320).webp().toBuffer();
  const mal = Buffer.from(imagen);
  mal.writeUInt16LE(2000, 26);
  for (const b of [mal, Buffer.alloc(184321)])
    await medios(token, { ...programa, foto1: b.toString('base64') }, [422]);
  const p = await medios(token, programa, [200]);
  await medios(token, { ...programa, nombre: 'Madrugada', dias: [0], inicio: '00:20' }, [400, 409]);
  await medios(token, { ...programa, nombre: 'Prueba   LOCAL', dias: [2] }, [409]);
  const persona = {
    ...programa,
    clase: 'persona',
    nombre: 'Test',
    dias: [],
    inicio: null,
    fin: null,
    foto1: imagen.toString('base64'),
    publicado: false,
  };
  const r = await medios(token, persona, [200]);
  assert.deepEqual(await request('/directorio?id=eq.' + r.id, 200, 'GET', otro), []);
  const q = '?tabla=directorio&id=' + r.id + '&v=1&foto=1';
  for (const rol of [null, otro]) await medios(rol, null, [404], null, q);
  await medios(token, null, [200], null, q);
  sql("update storage.objects set created_at=now()-interval '26 hours'");
  assert.equal(sql('select count(*) from public.fotos_huerfanas()'), '0');
  const actual = await medios(token, { ...persona, publicado: true }, [200], r);
  await medios(token, null, [409], r);
  await medios(null, null, [200], null, q.replace('v=1', 'v=2'));
  await medios(token, null, [200], actual);
  const actualizado = await medios(token, { ...programa, nombre: 'Otro programa' }, [200], p);
  assert.equal(actualizado.version, 2);
  await medios(token, null, [200], actualizado);
  const sponsor = { ...persona, clase: 'patrocinador', foto1: null, enlace: null };
  const inicioSponsor = await medios(token, sponsor, [200]);
  assert.deepEqual(await request('/directorio?id=eq.' + inicioSponsor.id, 200), []);
  const anuncio = await medios(
    token,
    { ...sponsor, publicado: true, enlace: 'https://example.org/' },
    [200],
    inicioSponsor,
  );
  assert.equal(
    (await request('/directorio?id=eq.' + anuncio.id, 200))[0].enlace,
    'https://example.org/',
  );
  await medios(token, null, [200], anuncio);
  assert.equal(sql('select count(*) from storage.objects'), '0');
  await medios(
    token,
    { ...persona, clase: 'patrocinador', enlace: 'https://sitio.example@otro.example' },
    [400],
  );
  assert.equal(await request('/rpc/exigir_segundo_factor', 200, 'POST', token, {}), false);
  console.log('Directorio y contacto, solicitudes verificadas', pruebas - inicio + cuenta);
}
