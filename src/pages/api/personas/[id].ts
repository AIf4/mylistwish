import { avatarValido } from '../../../lib/avatares';
import type { APIRoute } from 'astro';
import { actualizarPersona, eliminarPersona, listarRegalos, obtenerPersona } from '../../../lib/db';
import { error, json, leerJson } from '../../../lib/http';

export const GET: APIRoute = ({ params }) => {
  const id = Number(params.id);
  const persona = obtenerPersona(id);
  if (!persona) return error('Persona no encontrada', 404);
  return json({ ...persona, regalos: listarRegalos(id) });
};

export const PUT: APIRoute = async ({ params, request }) => {
  const body = await leerJson(request);
  const nombre = typeof body?.nombre === 'string' ? body.nombre.trim().slice(0, 80) : '';
  if (!nombre) return error('El nombre es obligatorio');
  if (body.avatar !== undefined && !avatarValido(body.avatar)) return error('Avatar no válido');
  const persona = actualizarPersona(Number(params.id), nombre, body.avatar);
  return persona ? json(persona) : error('Persona no encontrada', 404);
};

export const DELETE: APIRoute = ({ params }) =>
  eliminarPersona(Number(params.id)) ? json({ ok: true }) : error('Persona no encontrada', 404);
