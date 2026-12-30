// Los dos parámetros son marcadores de compilación. La revisión no se genera en dist/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, cpSync } from 'node:fs';
import { resolve, join } from 'node:path';
const local = process.argv[2] === '--local';
const salida = local ? 'dist-privada' : resolve(process.argv[2] || 'dist-privada');
const env = {
  ...process.env,
  PUBLIC_VISTA_PRIVADA: '1',
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local',
  PUBLIC_SUPABASE_ANON_KEY: '',
  ASTRO_TELEMETRY_DISABLED: '1',
};
mkdirSync(salida, { recursive: true });
execFileSync(
  process.execPath,
  ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', join(salida, 'dist')],
  { env, stdio: 'inherit' },
);
execFileSync(process.execPath, ['scripts/demo.mjs', join(salida, 'dist/demo.html')], {
  env,
  stdio: 'inherit',
});
for (const ruta of [
  'previa/inicio.js',
  'previa/inicio.html',
  'previa/servidor.mjs',
  'previa/local.mjs',
  'anon-publica.mjs',
])
  cpSync('scripts/' + ruta, join(salida, 'scripts', ruta));
if (!local) {
  const { empaquetar } = await import('./portatil.mjs');
  await empaquetar(salida);
}
