import type { APIRoute } from 'astro';
import { ordenarPersonas } from '../../../lib/db';
import { error, json, leerJson } from '../../../lib/http';

export const PUT: APIRoute = async ({ request }) => {
  const body = await leerJson<{ ids: unknown }>(request);
  if (!Array.isArray(body?.ids) || !body.ids.every(Number.isInteger)) return error('ids inválidos');
  ordenarPersonas(body.ids as number[]);
  return json({ ok: true });
};
