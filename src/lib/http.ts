export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

export const error = (mensaje: string, status = 400) => json({ error: mensaje }, status);

export async function leerJson<T = any>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}

const txt = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Normaliza el cuerpo recibido para un regalo. */
export function regaloDesde(body: any) {
  const url = txt(body?.url, 2000);
  if (url && !/^https?:\/\//i.test(url)) return null;
  const imagen = txt(body?.imagen, 2000);
  return {
    url,
    titulo: txt(body?.titulo, 300),
    descripcion: txt(body?.descripcion, 1000),
    imagen: /^https?:\/\//i.test(imagen) ? imagen : '',
    precio: txt(body?.precio, 40),
    moneda: txt(body?.moneda, 10).toUpperCase(),
    notas: txt(body?.notas, 1000),
  };
}
