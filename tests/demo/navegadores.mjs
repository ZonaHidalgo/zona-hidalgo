// Ejecutar después de npm run demo. También se puede reutilizar flujo con WebDriver.
import { chromium, firefox, webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { flujo } from './motores.mjs';
for (const tipo of process.env.TODOS_LOS_NAVEGADORES ? [chromium, firefox, webkit] : [chromium]) {
  const browser = await tipo.launch(
    tipo === chromium ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const url = 'http://127.0.0.1:4799/demo/';
    await page.route('**/*', (r) =>
      r.request().url() === url
        ? r.fulfill({
            contentType: 'text/html',
            body: readFileSync('/tmp/Zona-Hidalgo-Panel.html'),
          })
        : r.abort(),
    );
    await page.goto(url);
    await flujo(tipo.name(), (s) => page.evaluate('(()=>{' + s + '})()'));
  } finally {
    await browser.close();
  }
}
