import type { APIRoute } from 'astro';
import { COOKIE } from '../../lib/auth';
import { json } from '../../lib/http';

export const POST: APIRoute = ({ cookies }) => {
  cookies.delete(COOKIE, { path: '/' });
  return json({ ok: true });
};
