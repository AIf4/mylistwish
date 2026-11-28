import { defineMiddleware } from 'astro:middleware';
import { COOKIE, esTokenValido } from './lib/auth';

const PUBLICAS = ['/login', '/api/login'];

export const onRequest = defineMiddleware((ctx, next) => {
  const { pathname } = ctx.url;
  if (ctx.isPrerendered || PUBLICAS.includes(pathname)) return next();
  if (esTokenValido(ctx.cookies.get(COOKIE)?.value)) return next();

  if (pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: 'Sesión expirada, vuelve a entrar' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
  const destino = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname)}`;
  return ctx.redirect(`/login${destino}`);
});
