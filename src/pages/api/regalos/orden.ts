import type { APIRoute } from 'astro';
import { ordenarRegalos } from '../../../lib/db';
import { error, json, leerJson } from '../../../lib/http';

export const PUT: APIRoute = async ({ request }) => {
  const body = await leerJson<{ persona_id: unknown; ids: unknown }>(request);
  const personaId = Number(body?.persona_id);
  if (!Number.isInteger(personaId) || !Array.isArray(body?.ids) || !body.ids.every(Number.isInteger))
    return error('Datos inválidos');
  ordenarRegalos(personaId, body.ids as number[]);
  return json({ ok: true });
};
