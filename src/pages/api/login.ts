import type { APIRoute } from 'astro';
import { COOKIE, DURACION_SEG, bloqueado, limpiarFallos, passwordCorrecta, registrarFallo, tokenValido } from '../../lib/auth';
import { error, json, leerJson } from '../../lib/http';

export const POST: APIRoute = async ({ request, cookies, clientAddress, url }) => {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || clientAddress;
  if (bloqueado(ip)) return error('Demasiados intentos. Espera unos minutos', 429);

  const body = await leerJson<{ password?: string }>(request);
  if (!passwordCorrecta(body?.password)) {
    registrarFallo(ip);
    await new Promise((r) => setTimeout(r, 600)); // frena los intentos automáticos
    return error('Contraseña incorrecta', 401);
  }
  limpiarFallos(ip);
  const https = url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  cookies.set(COOKIE, tokenValido(), {
    path: '/', httpOnly: true, sameSite: 'lax', secure: https, maxAge: DURACION_SEG,
  });
  return json({ ok: true });
};
