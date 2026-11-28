# 🎁 Amigo Secreto — PWA de listas de regalos

App **mobile-first** e instalable (PWA) hecha con **Astro 5 + SQLite** para organizar el amigo secreto de diciembre.

## Funciones
- **Pantalla de inicio con contraseña** (por defecto **`Navidad`**, configurable con `APP_PASSWORD`) para que no entre cualquiera.
- **Participantes (CRUD):** crear, renombrar y eliminar personas. Al eliminar a alguien también se borra su lista.
- **Lista de regalos por persona (CRUD):** enlace, nombre, precio, moneda, notas (talla/color), descripción e imagen.
- **Lectura automática del enlace:** al pegar la URL y pulsar Leer, el servidor lee la página y extrae **título, descripción, imagen y precio**
  (Open Graph, `product:price`, meta tags y JSON-LD `Product`). Todo se puede corregir a mano.
- **Foto del regalo** y botón **“Ir al producto”** que abre la tienda en una pestaña nueva.
- **Listas arrastrables** (SortableJS, funciona con el dedo): el orden se guarda en la base de datos.
- **PWA:** manifest, iconos, service worker (funciona sin conexión en modo lectura) y página offline.
- Paleta navideña (verde pino, rojo y dorado), modo oscuro automático, avatares navideños y cuenta regresiva para Nochebuena.

## Requisitos
Node.js 22+ y, para leer tiendas con JavaScript, Chromium vía Playwright.

## Uso
```bash
npm install
npx playwright install chromium # necesario también en el servidor
npm run dev        # desarrollo en http://localhost:4321 (accesible desde tu red con --host)
npm run build      # compila
npm start          # producción (lee .env si existe)
npm run check:chromium   # comprueba que Chromium funciona
npm test
```
Copia `.env.example` a `.env` para cambiar la contraseña, el puerto o la ruta de la base de datos.

### Despliegue en internet
📖 **Guía completa paso a paso (VPS, Docker, HTTPS e instalación de Chromium): [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)**
La base de datos se crea sola en `data/amigo-secreto.db`. Para usar otra ruta: `DB_PATH=/ruta/app.db npm start`.
Puerto: variable `PORT` (por defecto 4321).

> Para instalarla en el móvil como app, la PWA debe servirse por **HTTPS** (o `localhost`).
> El service worker solo se registra en el build de producción.

## Estructura
```
src/middleware.ts      exige la sesión en páginas y API
src/lib/auth.ts        contraseña, cookie de sesión y límite de intentos
src/pages/login.astro  pantalla de inicio
src/lib/db.ts          esquema SQLite y consultas (better-sqlite3)
src/lib/scrape.ts      lectura de enlaces (con protección SSRF)
src/pages/api/...      API REST: personas, regalos, orden y /api/preview
src/pages/index.astro  participantes
src/pages/persona/[id].astro  lista de regalos
public/sw.js, public/manifest.webmanifest, public/icons/, public/img/
deploy/                systemd y Nginx de ejemplo · Dockerfile
```

## API
Todas las rutas (salvo `/api/login`) requieren la cookie de sesión; sin ella responden `401`.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/login` / `/api/logout` | iniciar `{password}` / cerrar sesión |
| GET/POST | `/api/personas` | listar / crear `{nombre}` |
| GET/PUT/DELETE | `/api/personas/:id` | ver (con regalos) / renombrar / eliminar |
| PUT | `/api/personas/orden` | `{ids:[...]}` |
| POST | `/api/regalos` | crear `{persona_id, url, titulo, descripcion, imagen, precio, moneda, notas}` |
| GET/PUT/DELETE | `/api/regalos/:id` | ver / editar / eliminar |
| PUT | `/api/regalos/orden` | `{persona_id, ids:[...]}` |
| GET | `/api/preview?url=` | extrae datos del producto |

Algunas tiendas (p. ej. Amazon) bloquean a los lectores automáticos; en ese caso se rellenan los datos a mano.

La lectura usa Playwright como respaldo cuando faltan datos. Si la tienda bloquea el acceso, permite completar los campos manualmente. Las imágenes se conservan como URL. En producción, ejecuta el navegador en un entorno aislado con salida a redes privadas bloqueada; la validación DNS de la aplicación no evita por sí sola DNS rebinding.
