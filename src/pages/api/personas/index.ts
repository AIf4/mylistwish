import { avatarValido } from '../../../lib/avatares';
import type { APIRoute } from 'astro';
import { crearPersona, listarPersonas } from '../../../lib/db';
import { error, json, leerJson } from '../../../lib/http';

export const GET: APIRoute = () => json(listarPersonas());

export const POST: APIRoute = async ({ request }) => {
  const body = await leerJson(request);
  const nombre = typeof body?.nombre === 'string' ? body.nombre.trim().slice(0, 80) : '';
  if (!nombre) return error('El nombre es obligatorio');
  if (body.avatar !== undefined && !avatarValido(body.avatar)) return error('Avatar no válido');
  return json(crearPersona(nombre, body.avatar), 201);
};
