import dns from 'node:dns/promises';
import net from 'node:net';

export interface Preview {
  url: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  precio: string;
  moneda: string;
  sitio: string;
}

const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const MAX_BYTES = 3_000_000;

/** Evita que el servidor consulte direcciones internas (SSRF). */
function ipPrivada(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l.startsWith('::ffff:')) return ipPrivada(l.slice(7));
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function validarUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('El enlace no es válido');
  }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Solo se permiten enlaces http(s)');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  let ips: string[];
  try {
    ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((r) => r.address);
  } catch {
    throw new Error('No se encontró el sitio');
  }
  if (ips.some(ipPrivada)) throw new Error('Dirección no permitida');
  return u;
}

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü',
};

function decodificar(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function atributos(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return out;
}

function metas(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = atributos(tag);
    const key = (a.property ?? a.name ?? a.itemprop ?? '').toLowerCase();
    if (key && a.content != null && !map.has(key)) map.set(key, decodificar(a.content));
  }
  return map;
}

/** Busca un objeto Product dentro de los bloques JSON-LD. */
function productoJsonLd(html: string): any | null {
  for (const m of html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  )) {
    try {
      const data = JSON.parse(m[1].trim());
      const pila: any[] = [data];
      while (pila.length) {
        const n = pila.pop();
        if (!n || typeof n !== 'object') continue;
        if (Array.isArray(n)) { pila.push(...n); continue; }
        const t = n['@type'];
        if (t === 'Product' || (Array.isArray(t) && t.includes('Product'))) return n;
        if (n['@graph']) pila.push(n['@graph']);
      }
    } catch { /* JSON-LD mal formado: se ignora */ }
  }
  return null;
}

function primero(...vals: unknown[]): string {
  for (const v of vals) {
    if (v == null) continue;
    if (Array.isArray(v)) { const r = primero(...v); if (r) return r; continue; }
    if (typeof v === 'object') { const r = primero((v as any).url, (v as any).contentUrl); if (r) return r; continue; }
    const s = String(v).trim();
    if (s) return s;
  }
  return '';
}

function absoluta(src: string, base: URL): string {
  if (!src) return '';
  try { return new URL(src, base).href; } catch { return ''; }
}

async function obtenerHtmlPreview(raw: string): Promise<Preview> {
  let url = await validarUrl(raw);
  let res: Response | undefined;

  // Seguimos redirecciones manualmente para validar cada salto.
  for (let saltos = 0; saltos < 5; saltos++) {
    res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'es-ES,es;q=0.9,en;q=0.7',
      },
    });
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      url = await validarUrl(new URL(loc, url).href);
      continue;
    }
    break;
  }
  if (!res || !res.ok) throw new Error(`La página respondió ${res?.status ?? 'sin respuesta'}`);

  // Leemos como máximo MAX_BYTES
  const reader = res.body!.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  reader.cancel().catch(() => {});
  const html = new TextDecoder('utf-8').decode(Buffer.concat(chunks));
  return extraerDatos(html, url);
}

/** Extrae título, descripción, imagen y precio de un HTML (Open Graph, meta tags y JSON-LD). */
export function extraerDatos(html: string, url: URL): Preview {
  const m = metas(html);
  const p = productoJsonLd(html);
  const oferta = Array.isArray(p?.offers) ? p.offers[0] : p?.offers;
  const tituloTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];

  const precioRaw = primero(
    m.get('product:price:amount'), m.get('og:price:amount'), m.get('price'),
    oferta?.price, oferta?.lowPrice, oferta?.priceSpecification?.price
  );
  const moneda = primero(
    m.get('product:price:currency'), m.get('og:price:currency'), m.get('pricecurrency'),
    oferta?.priceCurrency, oferta?.priceSpecification?.priceCurrency
  );

  return {
    url: url.href,
    titulo: decodificar(primero(m.get('og:title'), m.get('twitter:title'), p?.name, tituloTag)),
    descripcion: decodificar(
      primero(m.get('og:description'), m.get('twitter:description'), m.get('description'), p?.description)
    ).slice(0, 600),
    imagen: absoluta(
      primero(m.get('og:image:secure_url'), m.get('og:image'), m.get('twitter:image'), m.get('image'), p?.image),
      url
    ),
    precio: precioRaw.replace(/[^\d.,]/g, ''),
    moneda: moneda.toUpperCase(),
    sitio: m.get('og:site_name') || url.hostname.replace(/^www\./, ''),
  };
}

export async function obtenerPreview(raw: string): Promise<Preview> {
  await validarUrl(raw);
  let parcial: Preview | undefined;
  try {
    parcial = await obtenerHtmlPreview(raw);
    if (parcial.titulo && parcial.imagen && parcial.precio) return parcial;
  } catch { /* Intentamos con el navegador antes de ofrecer la entrada manual. */ }
  try {
    const { leerConNavegador } = await import('./scrape-browser');
    const resultado = await leerConNavegador(raw);
    return resultado;
  } catch {
    if (parcial?.titulo && parcial.imagen) return parcial;
    throw new Error('No pudimos leer el producto. Completa los datos manualmente');
  }
}
