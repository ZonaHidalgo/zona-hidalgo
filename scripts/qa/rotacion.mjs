// Node 24. Solo sirve una página en loopback. El navegador habla directamente con Auth.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
const nonce = randomBytes(24).toString('hex');
const ruta = '/' + randomBytes(24).toString('hex');
const origen = 'https://xqakbslqwrujbiezzvqm.supabase.co';
const sql = `select jsonb_build_object(
 'qa', q.prueba, 'correo', u.email,
 'principio', (select id from auth.mfa_factors
   where user_id=q.prueba and friendly_name='Principal' and status='verified'),
 'reserva', (select id from auth.mfa_factors
   where user_id=q.prueba and friendly_name='Respaldo' and status='verified')
)::text as control_local
from zh_privado.prueba_f6 q join auth.users u on u.id=q.prueba
where q.pausada and not q.limpieza and q.hasta<=now()
and q.prueba<>q.titular and q.ficha is null
and u.deleted_at is null and u.banned_until is null
and u.email_confirmed_at is not null
and (u.created_at at time zone 'America/Mexico_City')::date=date '2026-12-20'
and (select count(*) from zh_privado.administradores)=1
and exists(select from zh_privado.administradores where usuario=q.titular and exigir_mfa)
and not exists(select from auth.mfa_factors where user_id=q.titular)
and not exists(select from public.coberturas)
and not exists(select from storage.objects where bucket_id='zh-coberturas')
and exists(select from storage.buckets where id='zh-coberturas' and not public)
and (select count(*) from pg_trigger where tgname='zh_valida_f6' and tgenabled='O')=4;`;

function asistente(base) {
  const $ = (id) => document.getElementById(id);
  const P = 'Principal',
    R = 'Respaldo',
    A = 'Principal QA 2',
    B = 'Respaldo QA 2';
  const estados = [
    [[P, R], R, A, null],
    [[P, R, A], A, null, P],
    [[R, A], A, B, null],
    [[R, A, B], B, null, R],
    [[A, B], A, null, null],
  ];
  let token,
    control,
    publica,
    paso,
    ocupado = false;
  function exigir(ok) {
    if (!ok) throw Error('estado');
  }
  async function api(path, body, method = body ? 'POST' : 'GET') {
    const headers = { apikey: publica, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(base + '/auth/v1/' + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(16000),
    });
    if (!res.ok) throw Error(String(res.status));
    return res.status === 204 ? {} : res.json();
  }
  async function leer() {
    const u = await api('user');
    exigir(u.id === control.qa && u.email === control.correo && !u.is_anonymous);
    const todos = u.factors || [];
    exigir(todos.every((f) => f.factor_type === 'totp' && /^[a-f0-9-]{36}$/.test(f.id)));
    const activos = todos.filter((f) => f.status === 'verified');
    const pendientes = todos.filter((f) => f.status !== 'verified');
    const n = estados.findIndex(
      ([lista]) =>
        lista.length === activos.length &&
        lista.every((nombre) => activos.some((f) => f.friendly_name === nombre)),
    );
    exigir(n >= 0);
    const [, usar, alta, baja] = estados[n];
    const id = (nombre) => activos.find((f) => f.friendly_name === nombre)?.id;
    exigir((id(P) ?? null) === control.principio && (id(R) ?? null) === control.reserva);
    exigir(
      !pendientes.length ||
        (alta &&
          pendientes.length === 1 &&
          pendientes[0].status === 'unverified' &&
          pendientes[0].friendly_name === alta),
    );
    return {
      n,
      usar,
      alta,
      baja,
      verificar: id(usar),
      retirar: id(baja),
      pendiente: pendientes[0]?.id,
    };
  }
  async function cerrar() {
    if (token) {
      await api('logout?scope=global', null, 'POST');
      token = null;
    }
  }
  function mostrar(titulo, texto, accion, tipo, fn) {
    $('titulo').textContent = titulo;
    $('info').textContent = texto;
    $('qr').hidden = true;
    $('qr').removeAttribute('src');
    const campo = $('dato');
    campo.value = '';
    campo.hidden = !tipo;
    campo.required = !!tipo;
    campo.type = tipo || 'text';
    campo.inputMode = tipo === 'text' ? 'numeric' : 'text';
    campo.pattern = tipo === 'text' ? '[0-9]{6}' : '.*';
    campo.autocomplete = tipo === 'text' ? 'one-time-code' : 'off';
    $('continuar').textContent = accion;
    $('continuar').hidden = !accion;
    $('cerrar').hidden = !token;
    paso = fn;
    if (tipo) campo.focus();
  }
  function entrada(mensaje) {
    mostrar(
      'Acceso exclusivo de QA',
      mensaje + ' Escribe la contraseña de tu cuenta de pruebas.',
      'Entrar',
      'password',
      async (password) => {
        const sesion = await api('token?grant_type=password', { email: control.correo, password });
        exigir(
          sesion.user?.id === control.qa &&
            sesion.user?.email === control.correo &&
            sesion.access_token,
        );
        token = sesion.access_token;
        const estado = await leer();
        mostrar(
          'Paso ' + (estado.n + 1) + ' de 5 · ' + estado.usar,
          'Introduce un código nuevo de ' +
            estado.usar +
            '. Espera al siguiente si ya usaste el actual.',
          'Verificar acceso',
          'text',
          async (codigo) => {
            await verificar(estado.verificar, codigo);
            exigir(JSON.stringify(await leer()) === JSON.stringify(estado));
            await api('logout?scope=others', null, 'POST');
            if (estado.pendiente) {
              mostrar(
                'Vinculación interrumpida',
                'Solo se descartará el alta sin verificar de ' +
                  estado.alta +
                  '. Se conservarán los dos factores activos.',
                'Descartar alta incompleta',
                null,
                async () => {
                  exigir((await leer()).pendiente === estado.pendiente);
                  await api('factors/' + estado.pendiente, null, 'DELETE');
                  await cerrar();
                  entrada('Alta incompleta descartada. Ejecuta de nuevo la vinculación.');
                },
              );
            } else if (estado.alta) {
              mostrar(
                'Registrar ' + estado.alta,
                'Conserva las entradas anteriores. Prepara Google Authenticator.',
                'Generar QR nuevo',
                null,
                async () => {
                  const alta = await api('factors', {
                    factor_type: 'totp',
                    friendly_name: estado.alta,
                    issuer: 'Zona Hidalgo QA ' + estado.alta,
                  });
                  exigir(/^[a-f0-9-]{36}$/.test(alta.id) && alta.totp?.qr_code?.includes('<svg'));
                  mostrar(
                    estado.alta,
                    'Escanea en privado. Identifica la nueva entrada como ' +
                      estado.alta +
                      ' y escribe sus seis dígitos. No copies ni compartas el QR.',
                    'Confirmar vinculación',
                    'text',
                    async (pin) => {
                      await verificar(alta.id, pin);
                      const sig = await leer();
                      exigir(sig.n === estado.n + 1 && sig.verificar === alta.id);
                      await cerrar();
                      entrada(
                        'Nuevo factor vinculado. Comprueba su acceso antes de retirar el anterior.',
                      );
                    },
                  );
                  $('qr').src =
                    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(alta.totp.qr_code);
                  $('qr').hidden = false;
                },
              );
            } else if (estado.baja) {
              mostrar(
                'Retirar ' + estado.baja + ' anterior',
                'Acceso probado con ' + estado.usar + '. Se conservarán dos factores verificados.',
                'Retirar solo ' + estado.baja + ' anterior',
                null,
                async () => {
                  const actual = await leer();
                  exigir(
                    JSON.stringify(actual) === JSON.stringify(estado) &&
                      actual.retirar !== actual.verificar,
                  );
                  if (!confirm('¿Retirar únicamente ' + estado.baja + ' anterior de la cuenta QA?'))
                    return;
                  await api('factors/' + actual.retirar, null, 'DELETE');
                  control[estado.baja === P ? 'principio' : 'reserva'] = null;
                  await cerrar();
                  entrada('Retirada solicitada. El siguiente acceso vuelve a comprobar el estado.');
                },
              );
            } else {
              await cerrar();
              mostrar(
                'Rotación comprobada',
                'Solo quedan Principal QA 2 y Respaldo QA 2. Sesiones cerradas. Ejecuta la consulta final antes de limpiar Google Authenticator. QA sigue pausada.',
                '',
                null,
                null,
              );
            }
          },
        );
      },
    );
  }
  async function verificar(id, code) {
    const reto = await api('factors/' + id + '/challenge', null, 'POST');
    const s = await api('factors/' + id + '/verify', { challenge_id: reto.id, code });
    exigir(s.access_token && s.user?.id === control.qa);
    token = s.access_token;
  }
  async function ejecutar(fn) {
    if (ocupado) return;
    ocupado = true;
    $('continuar').disabled = $('cerrar').disabled = true;
    try {
      await fn();
    } catch (err) {
      let aviso = 'Sesión cerrada o sin iniciar.';
      try {
        await cerrar();
      } catch {
        aviso = 'No se confirmó el cierre. Revisa las sesiones de QA antes de continuar.';
      }
      mostrar(
        'Operación detenida',
        (err.message === '429'
          ? 'Límite de intentos. Espera. '
          : err.message === 'estado'
            ? 'Identidad, factores o respuesta inesperados. '
            : 'No se confirmó la operación. ') +
          aviso +
          ' Conserva todas las entradas. Revisa el estado y reinicia con la consulta actualizada.',
        '',
        null,
        null,
      );
    } finally {
      ocupado = false;
      $('continuar').disabled = $('cerrar').disabled = false;
    }
  }
  $('cerrar').onclick = () =>
    ejecutar(async () => {
      await cerrar();
      mostrar(
        'Pausa',
        'Sesión cerrada. Conserva las entradas. Para continuar vuelve a consultar el estado.',
        '',
        null,
        null,
      );
    });
  $('form').onsubmit = (e) => {
    e.preventDefault();
    if (!paso || ocupado) return;
    const valor = $('dato').value;
    $('dato').value = '';
    ejecutar(() => paso(valor));
  };
  mostrar(
    'Rotar autenticadores de QA',
    'Ejecuta el SQL de solo lectura. Pega únicamente el contenido de la celda control_local y la clave pública del proyecto.',
    'Validar datos',
    null,
    async () => {
      control = JSON.parse($('control').value);
      publica = $('publica').value.trim();
      exigir(
        /^sb_publishable_[\w-]{20,150}$/.test(publica) &&
          /^[a-f0-9-]{36}$/.test(control.qa) &&
          control.correo.includes('@'),
      );
      exigir(
        confirm(
          '¿Este es tu correo personal de QA? ' +
            control.correo +
            ' · Cancela si pertenece al propietario.',
        ),
      );
      $('inicio').remove();
      entrada('Cuenta de pruebas confirmada.');
    },
  );
}
const html = `<!doctype html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>Zona Hidalgo · Rotación QA</title>
<style nonce="${nonce}">body{background:#f7f5f2;color:#251e1a;font:17px/1.5 system-ui;margin:6vh auto;padding:16px;max-width:620px}main{background:white;padding:24px;border-top:5px solid #b22210;border-radius:12px}h1{font-size:24px}input,button,textarea{font:inherit;box-sizing:border-box;width:100%;padding:11px;border-radius:8px;border:1px solid #866}button{background:#a92310;color:white;margin-top:14px;font-weight:600;cursor:pointer}button:disabled{opacity:.6}#cerrar{background:white;color:#802010}pre{white-space:pre-wrap;font-size:13px}img{max-width:100%;width:300px}</style>
<main><b>ZONA HIDALGO RADIO · QA</b><h1 id=titulo></h1><p id=info></p>
<form id=form autocomplete=off><div id=inicio><details><summary>Ver consulta de solo lectura</summary><pre>${sql.replaceAll('<', '&lt;')}</pre></details>
<label>Control local<textarea required id=control rows=3></textarea></label>
<label>Clave pública sb_publishable_…<input id=publica required></label></div>
<img hidden id=qr alt="QR privado de vinculación"><input hidden id=dato aria-labelledby=info>
<button id=continuar></button><button type=button id=cerrar hidden>Cerrar sesión de QA y pausar</button></form></main>
<script nonce="${nonce}">(${asistente.toString()})(${JSON.stringify(origen)})</script></html>`;
const server = createServer((req, res) => {
  if (req.method !== 'GET' || req.url !== ruta || req.headers.host !== host) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; connect-src ${origen}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  });
  res.end(html);
});
let host;
server.listen(0, '127.0.0.1', () => {
  host = '127.0.0.1:' + server.address().port;
  console.log('http://' + host + ruta);
});
