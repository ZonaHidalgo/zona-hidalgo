import { verificar } from '../../scripts/verificar-entrega.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'zh-entrega-'));
try {
  cpSync(process.env.ZH_FOTOS === '1' ? process.env.ZH_DIRECTORIO_ENSAYO : 'dist', dir, {
    recursive: true,
  });
  const clave = 'sb_publishable_' + 'x'.repeat(30);
  assert.throws(() => verificar(dir, undefined));
  assert.throws(() => verificar(dir, 'sb_publishable_local'));
  assert.throws(() => verificar(dir, clave));
  for (const f of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const ruta = join(dir, f);
    writeFileSync(ruta, readFileSync(ruta, 'utf8').replaceAll('sb_publishable_local', clave));
  }
  verificar(dir, clave);
  const css = join(dir, '_astro', 'ejemplo.css');
  writeFileSync(css, '/* sb_secret_' + 'x'.repeat(24) + ' */');
  assert.throws(() => verificar(dir, clave), /credenciales/);
  rmSync(css);
  writeFileSync(join(dir, '.env'), 'prueba');
  assert.throws(() => verificar(dir, clave));
  console.log(
    'Entrega sintética válida. Ausencia de clave, valor local, clave distinta y archivo oculto rechazados.',
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
