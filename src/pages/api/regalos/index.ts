import type { APIRoute } from 'astro';
import { crearRegalo, obtenerPersona } from '../../../lib/db';
import { error, json, leerJson, regaloDesde } from '../../../lib/http';

export const POST: APIRoute = async ({ request }) => {
  const body = await leerJson(request);
  const personaId = Number(body?.persona_id);
  if (!obtenerPersona(personaId)) return error('Persona no encontrada', 404);
  const datos = regaloDesde(body);
  if (!datos) return error('El enlace debe empezar por http:// o https://');
  if (!datos.url && !datos.titulo) return error('Agrega un enlace o un nombre para el regalo');
  return json(crearRegalo(personaId, datos), 201);
};
