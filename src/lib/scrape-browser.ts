import { chromium } from 'playwright';
import { extraerDatos, validarUrl, type Preview } from './scrape';

export async function leerConNavegador(raw: string): Promise<Preview> {
  await validarUrl(raw);
  const browser = await chromium.launch({ timeout: 10_000 });
  const timer = setTimeout(() => { void browser.close(); }, 25_000);
  try {
    const context = await browser.newContext({ locale: 'es-CO', serviceWorkers: 'block' });
    let requests = 0;
    await context.route('**/*', async (route) => {
      const request = route.request();
      if (++requests > 150 || ['image', 'media', 'font'].includes(request.resourceType())) {
        await route.abort();
        return;
      }
      try {
        await validarUrl(request.url());
        await route.continue();
      } catch { await route.abort(); }
    });
    const page = await context.newPage();
    const response = await page.goto(raw, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    if (!response?.ok() || /account-verification|captcha|\/ap\/signin/i.test(page.url())) {
      throw new Error('La tienda requiere verificación');
    }
    await page.locator('#productTitle, h1.ui-pdp-title, [itemtype*="Product"], meta[property="og:image"]').first()
      .waitFor({ state: 'attached', timeout: 3000 }).catch(() => {});
    const result = extraerDatos(await page.content(), new URL(page.url()));
    const visible = await page.evaluate(() => {
      const text = (selector: string) => document.querySelector(selector)?.textContent?.trim() || '';
      const img = document.querySelector<HTMLImageElement>('#landingImage, img.ui-pdp-image');
      return {
        titulo: text('#productTitle, h1.ui-pdp-title'),
        imagen: img?.getAttribute('data-old-hires') || img?.src || '',
        precio: text('#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen, #corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen, .ui-pdp-price__second-line .andes-money-amount__fraction'),
        descripcion: text('#feature-bullets, .ui-pdp-description__content').slice(0, 600),
      };
    });
    result.titulo = visible.titulo || result.titulo;
    result.imagen ||= visible.imagen;
    result.moneda ||= visible.precio.match(/\b(USD|COP|EUR|MXN)\b/)?.[1] || '';
    result.precio ||= visible.precio.replace(/[^\d.,]/g, '');
    // No asociar un precio sin moneda al valor por defecto del formulario.
    if (!result.moneda) result.precio = '';
    result.descripcion ||= visible.descripcion;
    if (!result.titulo || !result.imagen) throw new Error('Datos insuficientes');
    return result;
  } finally {
    clearTimeout(timer);
    await browser.close();
  }
}
