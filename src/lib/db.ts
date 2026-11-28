import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface Persona {
  id: number;
  nombre: string;
  avatar: string;
  posicion: number;
  creado_en: string;
  total_regalos?: number;
  imagenes?: string | null;
}

export interface Regalo {
  id: number;
  persona_id: number;
  url: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  precio: string;
  moneda: string;
  notas: string;
  posicion: number;
  creado_en: string;
}

const DB_PATH = process.env.DB_PATH ?? path.resolve('data', 'amigo-secreto.db');

declare global {
  // eslint-disable-next-line no-var
  var __amigoDb: Database.Database | undefined;
}

function open(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS personas (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre    TEXT    NOT NULL,
      posicion  INTEGER NOT NULL DEFAULT 0,
      creado_en TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS regalos (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      persona_id  INTEGER NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
      url         TEXT    NOT NULL DEFAULT '',
      titulo      TEXT    NOT NULL DEFAULT '',
      descripcion TEXT    NOT NULL DEFAULT '',
      imagen      TEXT    NOT NULL DEFAULT '',
      precio      TEXT    NOT NULL DEFAULT '',
      moneda      TEXT    NOT NULL DEFAULT '',
      notas       TEXT    NOT NULL DEFAULT '',
      posicion    INTEGER NOT NULL DEFAULT 0,
      creado_en   TEXT    NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_regalos_persona ON regalos(persona_id, posicion);
  `);
  return db;
}

export const db = (globalThis.__amigoDb ??= open());

if (!(db.prepare("PRAGMA table_info(personas)").all() as { name: string }[]).some(c => c.name === "avatar")) {
  db.exec("ALTER TABLE personas ADD COLUMN avatar TEXT NOT NULL DEFAULT ''");
}

/* ---------- Personas ---------- */

export function listarPersonas(): Persona[] {
  return db
    .prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM regalos r WHERE r.persona_id = p.id) AS total_regalos,
              (SELECT group_concat(imagen, '\n') FROM
                 (SELECT imagen FROM regalos r WHERE r.persona_id = p.id AND imagen <> ''
                  ORDER BY posicion LIMIT 3)) AS imagenes
       FROM personas p
       ORDER BY p.posicion, p.id`
    )
    .all() as Persona[];
}

export function obtenerPersona(id: number): Persona | undefined {
  return db.prepare('SELECT * FROM personas WHERE id = ?').get(id) as Persona | undefined;
}

export function crearPersona(nombre: string, avatar = ''): Persona {
  const { m } = db.prepare('SELECT COALESCE(MAX(posicion), -1) + 1 AS m FROM personas').get() as {
    m: number;
  };
  const info = db.prepare('INSERT INTO personas (nombre, posicion, avatar) VALUES (?, ?, ?)').run(nombre, m, avatar);
  return obtenerPersona(Number(info.lastInsertRowid))!;
}

export function actualizarPersona(id: number, nombre: string, avatar?: string): Persona | undefined {
  db.prepare('UPDATE personas SET nombre = ?, avatar = COALESCE(?, avatar) WHERE id = ?').run(nombre, avatar ?? null, id);
  return obtenerPersona(id);
}

export function eliminarPersona(id: number): boolean {
  return db.prepare('DELETE FROM personas WHERE id = ?').run(id).changes > 0;
}

export const ordenarPersonas = db.transaction((ids: number[]) => {
  const stmt = db.prepare('UPDATE personas SET posicion = ? WHERE id = ?');
  ids.forEach((id, i) => stmt.run(i, id));
});

/* ---------- Regalos ---------- */

export type RegaloInput = Pick<
  Regalo,
  'url' | 'titulo' | 'descripcion' | 'imagen' | 'precio' | 'moneda' | 'notas'
>;

export function listarRegalos(personaId: number): Regalo[] {
  return db
    .prepare('SELECT * FROM regalos WHERE persona_id = ? ORDER BY posicion, id')
    .all(personaId) as Regalo[];
}

export function obtenerRegalo(id: number): Regalo | undefined {
  return db.prepare('SELECT * FROM regalos WHERE id = ?').get(id) as Regalo | undefined;
}

export function crearRegalo(personaId: number, r: RegaloInput): Regalo {
  const { m } = db
    .prepare('SELECT COALESCE(MAX(posicion), -1) + 1 AS m FROM regalos WHERE persona_id = ?')
    .get(personaId) as { m: number };
  const info = db
    .prepare(
      `INSERT INTO regalos (persona_id, url, titulo, descripcion, imagen, precio, moneda, notas, posicion)
       VALUES (@persona_id, @url, @titulo, @descripcion, @imagen, @precio, @moneda, @notas, @posicion)`
    )
    .run({ ...r, persona_id: personaId, posicion: m });
  return obtenerRegalo(Number(info.lastInsertRowid))!;
}

export function actualizarRegalo(id: number, r: RegaloInput): Regalo | undefined {
  db.prepare(
    `UPDATE regalos SET url=@url, titulo=@titulo, descripcion=@descripcion, imagen=@imagen,
            precio=@precio, moneda=@moneda, notas=@notas WHERE id=@id`
  ).run({ ...r, id });
  return obtenerRegalo(id);
}

export function eliminarRegalo(id: number): boolean {
  return db.prepare('DELETE FROM regalos WHERE id = ?').run(id).changes > 0;
}

export const ordenarRegalos = db.transaction((personaId: number, ids: number[]) => {
  const stmt = db.prepare('UPDATE regalos SET posicion = ? WHERE id = ? AND persona_id = ?');
  ids.forEach((id, i) => stmt.run(i, id, personaId));
});
