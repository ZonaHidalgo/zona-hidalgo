// Prepara un repositorio local separado. No configura remotos ni ejecuta push.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { candidato } from './panel.mjs';

const dir = resolve('dist-privada', 'zh-validacion');
const flujo = readFileSync(new URL('temporal.yml', import.meta.url), 'utf8');
if (
  !flujo.includes('ref: ' + candidato) ||
  !flujo.includes("github.repository == 'ZonaHidalgo/zh-validacion'")
)
  throw Error('Revisar el SHA y el repositorio temporal');
mkdirSync('dist-privada', { recursive: true });
mkdirSync(dir); // Nunca sobrescribir una preparación existente.
mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
git('init', '--initial-branch=validacion');
writeFileSync(join(dir, '.github/workflows/temporal.yml'), flujo);
writeFileSync(join(dir, 'panel.mjs'), readFileSync(new URL('panel.mjs', import.meta.url)));
git('add', '--', 'panel.mjs', '.github/workflows/temporal.yml');
git('diff', '--cached', '--check');
git(
  '-c',
  'user.name=Zona Hidalgo',
  '-c',
  'user.email=zona-hidalgo@users.noreply.github.com',
  'commit',
  '-m',
  'chore(pages): aislar el panel de activación y su retirada',
);
console.log('Preparación local sin remotos', dir, git('rev-parse', 'HEAD'));
