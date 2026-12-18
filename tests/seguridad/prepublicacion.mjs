// No dejar claves sintéticas ni artefactos de prueba en la carpeta de publicación.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
assert.equal(process.env.ZH_FOTOS, '1');
assert.equal(process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY, 'sb_publishable_local');
assert(process.env.ZH_ANON && process.env.PUBLIC_SUPABASE_ANON_KEY === process.env.ZH_ANON);
// Astro mueve los recursos de .astro mediante rename y necesita el mismo volumen.
mkdirSync('dist-privada', { recursive: true });
const salida = mkdtempSync(join(process.cwd(), 'dist-privada', 'ensayo-'));
try {
  process.env.ZH_DIRECTORIO_ENSAYO = salida;
  execFileSync(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', salida],
    { stdio: 'inherit' },
  );
  // Verifica también una copia con clave publicable sintética y la presencia de la anon efímera.
  await import('./entrega.mjs');
  await import('./fotos-locales.mjs');
} finally {
  rmSync(salida, { recursive: true, force: true });
}
