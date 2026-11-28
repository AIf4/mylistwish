import type { APIRoute } from 'astro';
import { actualizarRegalo, eliminarRegalo, obtenerRegalo } from '../../../lib/db';
import { error, json, leerJson, regaloDesde } from '../../../lib/http';

export const GET: APIRoute = ({ params }) => {
  const r = obtenerRegalo(Number(params.id));
  return r ? json(r) : error('Regalo no encontrado', 404);
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = Number(params.id);
  if (!obtenerRegalo(id)) return error('Regalo no encontrado', 404);
  const datos = regaloDesde(await leerJson(request));
  if (!datos) return error('El enlace debe empezar por http:// o https://');
  if (!datos.url && !datos.titulo) return error('Agrega un enlace o un nombre para el regalo');
  return json(actualizarRegalo(id, datos));
};

export const DELETE: APIRoute = ({ params }) =>
  eliminarRegalo(Number(params.id)) ? json({ ok: true }) : error('Regalo no encontrado', 404);
