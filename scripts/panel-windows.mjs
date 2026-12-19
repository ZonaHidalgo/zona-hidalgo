// Desde la raíz de una copia limpia. No instala Node en el sistema ni cambia la
// política de PowerShell. El paquete portable se verifica antes de descomprimirlo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

const version = '24.24.0';
// https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
const hashes = new Map([
  ['x64', '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'],
  ['arm64', 'e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f'],
]);

export function paquete(arch) {
  if (!hashes.has(arch)) throw Error('Se requiere Windows x64 o ARM64.');
  const nombre = 'node-v' + version + '-win-' + arch;
  return {
    nombre,
    url: 'https://nodejs.org/dist/v' + version + '/' + nombre + '.zip',
    sha: hashes.get(arch),
  };
}

async function preparar() {
  if (process.versions.node === version) return process.execPath;
  const { nombre, url, sha } = paquete(process.arch);
  const dir = mkdtempSync(join(tmpdir(), 'zh-node-'));
  const zip = join(dir, nombre + '.zip');
  console.log('Preparando Node LTS portable en la carpeta temporal de Windows…');
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(180000) });
  if (r.status !== 200 || !r.body) throw Error('Descarga de Node incompleta.');
  await pipeline(r.body, createWriteStream(zip, { flags: 'wx' }));
  if (createHash('sha256').update(readFileSync(zip)).digest('hex') !== sha)
    throw Error('La huella de Node no coincide. No se ejecutará el archivo.');
  execFileSync(
    join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-Command',
      "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath $env:ZH_ARCHIVO -DestinationPath $env:ZH_CARPETA"],
    { env: { ...process.env, ZH_ARCHIVO: zip, ZH_CARPETA: dir } },
  );
  return join(dir, nombre, 'node.exe');
}

if (import.meta.main) {
  if (process.platform !== 'win32') throw Error('Usa npm run panel:local fuera de Windows.');
  if (readFileSync('.nvmrc', 'utf8').trim() !== version) throw Error('Revisar versión de Node.');
  const node = await preparar();
  if (execFileSync(node, ['-v'], { encoding: 'utf8' }).trim() !== 'v' + version)
    throw Error('Versión de Node inesperada.');
  process.env.PATH = dirname(node) + ';' + process.env.PATH;
  process.env.ASTRO_TELEMETRY_DISABLED = '1';
  const npm = (...args) =>
    execFileSync(node, [join(dirname(node), 'node_modules', 'npm', 'bin', 'npm-cli.js'), ...args],
      { stdio: 'inherit' });
  npm('run', 'check:cadena');
  npm('ci', '--ignore-scripts', '--include=dev', '--include=optional', '--no-audit', '--no-fund');
  npm('run', 'panel:local');
}
