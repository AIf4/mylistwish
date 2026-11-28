import type { APIRoute } from 'astro';
import { obtenerPreview } from '../../lib/scrape';
import { error, json } from '../../lib/http';

export const GET: APIRoute = async ({ url }) => {
  const destino = url.searchParams.get('url')?.trim();
  if (!destino) return error('Falta el parámetro url');
  try {
    return json(await obtenerPreview(destino));
  } catch (e: any) {
    const msg = e?.name === 'TimeoutError' ? 'La página tardó demasiado' : e?.message || 'No se pudo leer el enlace';
    return error(msg, 422);
  }
};
