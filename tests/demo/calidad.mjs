import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const js = await build({
    entryPoints: ['src/admin/fotos.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'Fotos',
    write: false,
  });
  await page.addScriptTag({ content: js.outputFiles[0].text });
  for (const nombre of ['portada.jpeg', 'Argel.jpg']) {
    const data = readFileSync('src/assets/' + nombre);
    const r = await page.evaluate(async (encoded) => {
      const raw = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      const file = new File([raw], 'original.jpg', { type: 'image/jpeg' });
      const jpeg = await createImageBitmap(file);
      const bytes = Uint8Array.from(atob(await Fotos.optimizar(file)), (c) => c.charCodeAt(0));
      const webp = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
      const { width, height } = webp;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      function pix(img) {
        ctx.drawImage(img, 0, 0, width, height);
        return ctx.getImageData(0, 0, width, height).data;
      }
      const a = pix(jpeg),
        b = pix(webp);
      let sum = 0;
      for (let i = 0; i < a.length; i++) if (i % 4 !== 3) sum += (a[i] - b[i]) ** 2;
      return {
        width,
        height,
        bytes: bytes.length,
        psnrRGB: Math.round(100 * Math.log10((255 ** 2 * width * height * 3) / sum)) / 10,
      };
    }, data.toString('base64'));
    console.log(nombre, data.length, JSON.stringify(r));
    assert(r.bytes <= 184320 && Math.max(r.width, r.height) <= 1440);
  }
} finally {
  await browser.close();
}
