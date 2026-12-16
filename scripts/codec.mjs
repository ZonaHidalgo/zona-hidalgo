import { build } from 'esbuild';
// El archivo se genera antes de empaquetar la función. No hay descargas al procesar fotos.
await build({
  stdin: {
    resolveDir: process.cwd(),
    contents:
      "import decode,{init} from '@jsquash/webp/decode.js';import bytes from '@jsquash/webp/codec/dec/webp_dec.wasm';await init(await WebAssembly.compile(bytes));export default decode;",
  },
  format: 'esm',
  bundle: true,
  minify: true,
  loader: { '.wasm': 'binary' },
  outfile: 'supabase/functions/medios/codec.js',
});
