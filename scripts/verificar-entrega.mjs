import { validarAnon } from './anon-publica.mjs';
// Control adicional para la futura entrega. Las revisiones locales sin Supabase
// siguen pudiendo usar npm run build.
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, sep } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

export function verificar(dir, clave, anon = process.env.PUBLIC_SUPABASE_ANON_KEY) {
  validarAnon(anon);
  assert(
    /^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(clave),
    'Falta una clave publicable de entrega',
  );
  const archivos = readdirSync(dir, { recursive: true }).map((ruta) => ruta.split(sep).join('/'));
  let configurado = false;
  let conGateway = !anon;
  for (const ruta of archivos) {
    const destino = join(dir, ruta),
      stat = lstatSync(destino);
    assert(!stat.isSymbolicLink() && !ruta.split('/').some((n) => n.startsWith('.')));
    if (stat.isDirectory()) continue;
    assert(
      /^(?:index\.html|admin\/index\.html|archivo-OFL\.txt|_astro\/[\w.-]+\.(?:js|css|woff2|webp|avif|png|svg|jpe?g))$/.test(
        ruta,
      ),
      'Archivo inesperado en dist',
    );
    if (!/\.(?:js|css|html|svg|txt)$/.test(ruta)) continue;
    const texto = readFileSync(destino, 'utf8');
    assert(
      !/sb_secret_[a-zA-Z0-9_-]{16,}|sbp_[a-z0-9]{30,}|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{40,}|postgres(?:ql)?:\/\/[^\s/]+@|sb_publishable_local|BEGIN (?:RSA |EC )?PRIVATE KEY|zh-publica/.test(
        texto,
      ) && (texto.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []).every((token) => token === anon),
      'Revisar credenciales de la entrega',
    );
    if (texto.includes(clave)) configurado = true;
    if (anon && texto.includes(anon)) conGateway = true;
    if (!ruta.endsWith('html')) continue;
    assert(texto.includes('Content-Security-Policy') && texto.includes('no-referrer'));
    for (const [, attrs, body] of texto.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/\bsrc=/.test(attrs)) continue;
      assert(
        texto.includes(
          'sha256-' + createHash('sha256').update(body.replaceAll('\r\n', '\n')).digest('base64'),
        ),
        'Script sin huella CSP',
      );
    }
    if (ruta === 'admin/index.html') {
      assert(texto.includes('noindex,nofollow') && texto.includes("form-action 'none'"));
      assert(/script-src 'self';/.test(texto), 'Política de scripts del panel inesperada');
    }
    if (ruta === 'index.html')
      assert(
        texto.includes('data-espera') &&
          texto.includes('data-horarios="[]"') &&
          !/Cotorreando y Anime|527751641031|zonahidalgo38@gmail\.com/i.test(texto),
        'La portada contiene datos originales',
      );
  }
  assert(
    configurado &&
      conGateway &&
      archivos.includes('index.html') &&
      archivos.includes('admin/index.html'),
    'Entrega incompleta',
  );
}
// La variable de aprobación registra que se verificó la lectura pública en
// este proyecto con el gateway JWT activo. La existencia de un login no basta.
export function comprobarGateway(anon, confirmado) {
  if (confirmado) {
    assert(
      confirmado === 'xqakbslqwrujbiezzvqm' && !anon,
      'Revisar la confirmación del proyecto y retirar la clave anon de esta compilación.',
    );
  } else {
    assert(anon, 'Se requiere anon hasta validar las fotografías públicas con apikey.');
    validarAnon(anon);
  }
}

if (import.meta.main) {
  comprobarGateway(
    process.env.PUBLIC_SUPABASE_ANON_KEY,
    process.env.ZH_MEDIOS_PUBLICABLE_VERIFICADA,
  );
  verificar('dist', process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
