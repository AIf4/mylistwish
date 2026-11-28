// Comprueba que Playwright encuentra Chromium y puede abrirlo en este servidor.
// Uso: npm run check:chromium
import { chromium } from 'playwright';

try {
  const browser = await chromium.launch({ timeout: 15_000 });
  const page = await browser.newPage();
  await page.setContent('<title>ok</title>');
  console.log(`✓ Chromium ${browser.version()} funciona (${chromium.executablePath()})`);
  await browser.close();
} catch (e) {
  console.error('✗ Chromium no pudo iniciarse:\n');
  console.error(String(e?.message ?? e).split('\n').slice(0, 12).join('\n'));
  console.error('\nRevisa docs/DESPLIEGUE.md → "Problemas frecuentes".');
  process.exit(1);
}
