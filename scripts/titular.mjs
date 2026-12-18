// Asistente offline. No invoca Supabase, no crea cuentas y no ejecuta SQL.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { join } from 'node:path';

// Huellas de integridad del respaldo y de las plantillas ya revisadas.
// Ninguna contiene datos del titular ni concede acceso al proyecto.
const ajustes = '7b5e859a49a6bb994f56fb5aa4ab1fdc38910e4d9741de6a29f505b74bb7e1a7';
const plantillas = {
  alta: [
    '04-vincular-titular.sql',
    'a6fc664d19ad32a211d57b9dc20a9c9467b19c26fbcd0509c47c248d7d889700',
  ],
  verificar: [
    '03-verificar.sql',
    'ee5914377f5341ad17ae80bbcc5a66f6e7b6a66a9d5f6c9ef29f16bb0a84cbc2',
  ],
};

export function completarAlta(sql, uid) {
  if (
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(uid) ||
    /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(uid) ||
    uid.length !== 36
  )
    throw Error('UID inválido. Copia solo el identificador de Authentication → Users.');
  if (sql.split('PEGAR_UID_AQUI').length !== 2) throw Error('Plantilla de alta inesperada.');
  return sql.replace('PEGAR_UID_AQUI', uid.toLowerCase());
}

export function plantilla(accion) {
  if (!Object.hasOwn(plantillas, accion)) throw Error('Selecciona alta o verificar.');
  const [nombre, huella] = plantillas[accion];
  const sql = execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL('../supabase/operaciones/panel/generar.mjs', import.meta.url)),
      '--imprimir',
      nombre,
    ],
    {
      env: { ...process.env, ZH_HUELLA_AJUSTES: ajustes },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  );
  if (createHash('sha256').update(sql).digest('hex') !== huella)
    throw Error('Huella distinta. Detente y revisa la copia de Git y sus finales de línea.');
  return sql;
}

async function principal(accion) {
  let sql = plantilla(accion);
  if (accion === 'alta') {
    const interfaz = createInterface({ input: process.stdin, output: process.stderr });
    try {
      const uid = (
        await interfaz.question(
          'Comprueba el correo en Supabase. Pega solo el UID del titular nuevo y confirmado, sin sesiones previas: ',
        )
      ).trim();
      sql = completarAlta(sql, uid);
    } finally {
      interfaz.close();
    }
  }
  if (process.platform === 'win32') {
    // El contenido se pasa como datos por stdin, nunca dentro del comando.
    const shell = join(
      process.env.SystemRoot,
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe',
    );
    execFileSync(
      shell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$ErrorActionPreference='Stop'; [Console]::InputEncoding = [System.Text.Encoding]::UTF8; $s=[Console]::In.ReadToEnd(); Set-Clipboard -Value $s",
      ],
      { input: sql, stdio: ['pipe', 'ignore', 'ignore'] },
    );
    console.log('SQL copiado. Comprueba proyecto y contenido antes de ejecutar en SQL Editor.');
  } else process.stdout.write(sql);
}
if (import.meta.main)
  principal(process.argv[2]).catch((e) => {
    console.error(
      e.code || e.cmd
        ? 'No se pudo preparar el SQL. No pegues contenido anterior del portapapeles.'
        : e.message,
    );
    process.exitCode = 1;
  });
