export const icon = {
  grip: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
};

export async function salir() {
  try { await fetch('/api/logout', { method: 'POST', headers: { 'content-type': 'application/json' } }); } catch {}
  // Borra las páginas guardadas sin conexión para que nadie más las vea en este dispositivo
  if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k);
  location.replace('/login');
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );
}

/** Solo permite URLs http(s) en atributos href/src. */
export function safeUrl(u: unknown): string {
  const s = String(u ?? '');
  return /^https?:\/\//i.test(s) ? esc(s) : '';
}

export async function api<T = any>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    // Siempre JSON: evita el bloqueo "cross-site form" de Astro detrás de proxies
    // y sigue siendo seguro frente a CSRF (JSON cross-origin requiere preflight CORS).
    headers: { 'content-type': 'application/json' },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) {
    location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
    throw new Error('Sesión expirada');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data as T;
}

let toastTimer: number | undefined;
export function toast(msg: string) {
  const el = document.getElementById('toast')!;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600);
}

export function datosIniciales<T>(id = 'datos'): T {
  return JSON.parse(document.getElementById(id)!.textContent || 'null');
}

/** Cierra un <dialog> al tocar el fondo. */
export function cerrarAlTocarFondo(d: HTMLDialogElement) {
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
}

const COLORES = [
  ['#fbe3e0', '#b3261e'],
  ['#ddf0e3', '#1e6b3a'],
  ['#fdf0d5', '#9a6400'],
  ['#e3ecfb', '#24508f'],
  ['#f1e4fa', '#6d2c91'],
  ['#dff4f4', '#14706f'],
];
export function colorAvatar(nombre: string): [string, string] {
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORES[h % COLORES.length] as [string, string];
}

export function iniciales(nombre: string): string {
  return nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
}

export function formatoPrecio(precio: string, moneda: string): string {
  if (!precio) return '';
  const n = aNumero(precio);
  if (Number.isFinite(n) && moneda && /^[A-Z]{3}$/.test(moneda)) {
    try {
      return new Intl.NumberFormat(navigator.language || 'es', {
        style: 'currency', currency: moneda, currencyDisplay: 'narrowSymbol',
        maximumFractionDigits: n % 1 ? 2 : 0,
      }).format(n);
    } catch { /* moneda desconocida */ }
  }
  return `${moneda ? moneda + ' ' : '$'}${precio}`;
}

/** Interpreta "1,299.00", "1.299,00", "1,299", "19,99" o "19.99". */
export function aNumero(s: string): number {
  const t = s.replace(/[^\d.,]/g, '');
  const coma = t.lastIndexOf(','), punto = t.lastIndexOf('.');
  if (coma >= 0 && punto >= 0) {
    const dec = coma > punto ? ',' : '.';
    return Number(t.replace(dec === ',' ? /\./g : /,/g, '').replace(',', '.'));
  }
  const sep = coma >= 0 ? ',' : punto >= 0 ? '.' : '';
  if (!sep) return Number(t);
  const miles = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`);
  return miles.test(t) ? Number(t.split(sep).join('')) : Number(t.replace(',', '.'));
}
