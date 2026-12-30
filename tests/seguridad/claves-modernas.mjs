// Ensayo sin tocar el dist de publicación, sin credenciales y con la red interceptada.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { comprobarGateway, verificar } from '../../scripts/verificar-entrega.mjs';

// Astro mueve archivos desde .astro mediante rename en el mismo volumen.
mkdirSync('dist-privada', { recursive: true });
const dir = mkdtempSync(join(process.cwd(), 'dist-privada', 'zh-publicable-'));
const env = {
  ...process.env,
  PUBLIC_VISTA_PRIVADA: '',
  PUBLIC_SUPABASE_ANON_KEY: '',
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 'x'.repeat(30),
  ASTRO_TELEMETRY_DISABLED: '1',
};
const ejecutar = (...args) => execFileSync(process.execPath, args, { env, stdio: 'inherit' });
try {
  assert.throws(() => comprobarGateway('', ''));
  assert.throws(() => comprobarGateway('', 'otro'));
  assert.throws(() => comprobarGateway('mezcla', 'xqakbslqwrujbiezzvqm'));
  comprobarGateway('', 'xqakbslqwrujbiezzvqm');
  ejecutar('node_modules/astro/bin/astro.mjs', 'build', '--outDir', dir);
  verificar(dir, env.PUBLIC_SUPABASE_PUBLISHABLE_KEY, '');
  ejecutar('tests/seguridad/fotos-publicas.mjs', '--moderno', dir);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
