// Simulación local. Ninguna acción de despliegue ni acceso a GitHub.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'zh-reversion-'));
const huella = (b) => createHash('sha256').update(b).digest('hex');
const rutas = new Set();
const server = createServer((req, res) => {
  const ruta = req.url.slice(1);
  if (!rutas.has(ruta)) {
    res.writeHead(404).end();
    return;
  }
  try {
    res.end(readFileSync(join(dir, 'actual', ruta)));
  } catch {
    res.writeHead(404).end();
  }
});
try {
  const tar = execFileSync(
    'git',
    ['archive', '--format=tar', 'd1e5b50', 'index.html', 'logo-radio.webp', 'mantenimiento'],
    { maxBuffer: 8e6 },
  );
  execFileSync('tar', ['-xf', '-', '--one-top-level=estable', '-C', dir], { input: tar });
  cpSync(process.argv[2] ?? 'dist', join(dir, 'candidato'), { recursive: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  async function servir(nombre) {
    symlinkSync(nombre, join(dir, 'proximo'));
    renameSync(join(dir, 'proximo'), join(dir, 'actual'));
    rutas.clear();
    const base = join(dir, nombre);
    const inventario = [];
    for (const item of readdirSync(base, { recursive: true, withFileTypes: true }).filter((d) =>
      d.isFile(),
    )) {
      const ruta = join(item.parentPath, item.name).slice(base.length + 1);
      rutas.add(ruta);
      const r = await fetch(url + ruta);
      assert.equal(r.status, 200);
      const sha = huella(await r.bytes());
      assert.equal(sha, huella(readFileSync(join(base, ruta))));
      inventario.push(ruta + ':' + sha);
    }
    const resumen = huella(inventario.sort().join('\n'));
    console.log(nombre, rutas.size, resumen);
    return resumen;
  }
  const inicial = await servir('estable');
  assert.notEqual(await servir('candidato'), inicial);
  assert.equal(await servir('estable'), inicial);
  assert.equal((await fetch(url + 'admin/index.html')).status, 404);
  console.log('Mantenimiento recuperado íntegramente. Panel ausente.');
} finally {
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
