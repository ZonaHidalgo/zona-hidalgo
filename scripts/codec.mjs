import { build } from 'esbuild';
// El archivo se genera antes de empaquetar la función. No hay descargas al procesar fotos.
await build({
  stdin: {
    resolveDir: process.cwd(),
    // El loader binary de esbuild puede exigir Uint8Array.fromBase64 en Edge Runtime.
    contents: `
      import decode, { init } from '@jsquash/webp/decode.js';
      import base64 from '@jsquash/webp/codec/dec/webp_dec.wasm';
      const raw = atob(base64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      await init(await WebAssembly.compile(bytes));
      export default decode;
    `,
  },
  format: 'esm',
  bundle: true,
  minify: true,
  loader: { '.wasm': 'base64' },
  outfile: 'supabase/functions/medios/codec.js',
});
