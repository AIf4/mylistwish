import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extraerDatos, validarUrl } from '../src/lib/scrape.ts';

test('extrae datos de producto y resuelve imágenes relativas', () => {
  const result = extraerDatos('<meta property="og:title" content="Regalo"><meta property="og:image" content="/foto.jpg"><script type="application/ld+json">{"@type":"Product","offers":{"price":"25","priceCurrency":"COP"}}</script>', new URL('https://example.com/producto'));
  assert.equal(result.titulo, 'Regalo');
  assert.equal(result.imagen, 'https://example.com/foto.jpg');
  assert.equal(result.precio, '25');
  assert.equal(result.moneda, 'COP');
});

test('rechaza direcciones internas y protocolos no permitidos', async () => {
  for (const url of ['http://127.0.0.1', 'http://192.168.1.1', 'file:///etc/passwd']) {
    await assert.rejects(validarUrl(url));
  }
});
