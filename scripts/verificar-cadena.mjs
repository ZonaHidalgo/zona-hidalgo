// Detecta cambios accidentales del perímetro revisado. Un PR requiere revisión humana.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const leer = (archivo) => readFileSync(archivo, 'utf8');
const pkg = JSON.parse(leer('package.json'));
const { packages } = JSON.parse(leer('package-lock.json'));
const directas = { ...pkg.dependencies, ...pkg.devDependencies };
for (const [nombre, version] of Object.entries(directas)) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(packages['node_modules/' + nombre].version, version);
}
assert(!Object.keys(pkg.scripts).some((k) => /^(preinstall|install|postinstall|prepare|prepublish)$/.test(k)));
const revisados = new Set(['esbuild@0.28.2', 'fsevents@2.3.3']);
let total = 0;
for (const [ruta, entrada] of Object.entries(packages)) {
  if (!ruta) continue;
  if (entrada.inBundle) {
    assert(ruta.startsWith('node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/'));
    assert(!entrada.hasInstallScript && !entrada.resolved);
    continue;
  }
  assert.match(entrada.resolved, /^https:\/\/registry\.npmjs\.org\/[\w@./+-]+\.tgz$/);
  assert.match(entrada.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  if (entrada.hasInstallScript)
    assert(revisados.has(ruta.split('node_modules/').at(-1) + '@' + entrada.version), ruta);
  total++;
}
const dir = '.github/workflows/';
for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
  const flujo = leer(dir + file);
  assert(!/pull_request_target|write-all|secrets\.|self-hosted/.test(flujo));
  for (const [, accion] of flujo.matchAll(/\buses:\s*(\S+)/g))
    assert.match(accion, /^actions\/(checkout|setup-node|deploy-pages|upload-pages-artifact)@[0-9a-f]{40}$/);
  assert(flujo.includes('persist-credentials: false'));
  assert(flujo.includes("node-version: '" + leer('.nvmrc').trim() + "'"));
}
console.log(Object.keys(directas).length, 'directas fijadas.', total, 'entradas con SHA-512. Flujos revisados.');
