import crypto from 'node:crypto';

/** Contraseña de acceso. Cámbiala con la variable de entorno APP_PASSWORD. */
export const PASSWORD = process.env.APP_PASSWORD?.trim() || 'Navidad';
const SECRET = process.env.APP_SECRET || `amigo-secreto:${PASSWORD}`;

export const COOKIE = 'acceso';
export const DURACION_SEG = 60 * 60 * 24 * 60; // 60 días

/** Token derivado de la contraseña: al cambiarla, todas las sesiones caducan. */
export const tokenValido = () => crypto.createHmac('sha256', SECRET).update('ok').digest('hex');

export function esTokenValido(token: string | undefined): boolean {
  if (!token) return false;
  const a = Buffer.from(token), b = Buffer.from(tokenValido());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function passwordCorrecta(intento: unknown): boolean {
  if (typeof intento !== 'string') return false;
  const a = crypto.createHash('sha256').update(intento.trim()).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

/* Límite sencillo de intentos fallidos por IP (en memoria). */
const intentos = new Map<string, { n: number; hasta: number }>();
const MAX = 10, VENTANA = 15 * 60_000;

export function bloqueado(ip: string): boolean {
  const r = intentos.get(ip);
  if (!r || r.hasta < Date.now()) return false;
  return r.n >= MAX;
}
export function registrarFallo(ip: string) {
  const r = intentos.get(ip);
  if (!r || r.hasta < Date.now()) intentos.set(ip, { n: 1, hasta: Date.now() + VENTANA });
  else r.n++;
}
export const limpiarFallos = (ip: string) => intentos.delete(ip);
