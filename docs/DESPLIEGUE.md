# Guía de despliegue (con Chromium)

Esta guía explica cómo publicar **Amigo Secreto** en internet: un servidor propio, HTTPS y la contraseña de acceso.
También cubre **Chromium**, que la app usa para leer los datos de los productos.

---

## 1. Por qué la app necesita Chromium

Cuando alguien pega un enlace y toca **Leer**, el servidor intenta sacar el título, la foto y el precio de dos formas:

1. **Lectura rápida (sin navegador):** descarga el HTML y busca las etiquetas Open Graph y JSON-LD. Funciona con la mayoría de tiendas.
2. **Respaldo con Chromium:** si faltan datos, abre la página en un Chromium *headless* (sin ventana) mediante
   [Playwright](https://playwright.dev). Hace falta para tiendas que construyen la página con JavaScript, como Mercado Libre o Amazon.

Si Chromium no está instalado, **la app funciona igual**. Solo se pierde el respaldo: en esas tiendas aparecerá
*“No pudimos leer el producto. Completa los datos manualmente”*.

> ⚠️ **La versión importa.** Cada versión del paquete `playwright` (ver `package-lock.json`) espera **una build concreta
> de Chromium**. Por eso Chromium se instala siempre con `npx playwright install chromium` desde la carpeta del proyecto.
> No sirve el Chromium o Chrome del sistema (`apt install chromium`).
> Cuando actualices dependencias, vuelve a ejecutar ese comando.

---

## 2. Dónde se puede desplegar

| Opción | ¿Sirve? | Motivo |
|---|---|---|
| VPS (DigitalOcean, Hetzner, Contabo, Lightsail, Oracle Free…) | ✅ Recomendado | Disco persistente para SQLite y control total para instalar Chromium |
| Docker (en un VPS, Railway, Fly.io, Render con disco) | ✅ | Usa la imagen oficial de Playwright, que ya trae Chromium |
| Vercel, Netlify, Cloudflare Pages | ❌ | Son *serverless*: no guardan el archivo SQLite y no permiten Chromium completo |

**Requisitos mínimos:** 1 vCPU y **1 GB de RAM** (Chromium usa entre 200 y 400 MB mientras lee un enlace). Node.js **22** o superior.

---

## 3. Opción A: VPS con Ubuntu 24.04 (paso a paso)

Los comandos se ejecutan en el servidor por SSH.

### 3.1 Instalar Node.js 22 y herramientas

```bash
sudo apt update && sudo apt install -y git curl build-essential python3
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # debe mostrar v22.x o superior
```

`build-essential` y `python3` solo se usan si `better-sqlite3` tiene que compilarse. Normalmente descarga un binario ya hecho.

### 3.2 Crear un usuario para la app y descargar el código

```bash
sudo useradd --system --create-home --shell /bin/bash amigo
sudo mkdir -p /opt/amigo-secreto /var/lib/amigo-secreto
sudo chown amigo:amigo /opt/amigo-secreto /var/lib/amigo-secreto
sudo -u amigo git clone https://github.com/AIf4/mylistwish.git /opt/amigo-secreto
```

### 3.3 Configurar variables (`.env`)

```bash
sudo -u amigo cp /opt/amigo-secreto/.env.example /opt/amigo-secreto/.env
sudo -u amigo nano /opt/amigo-secreto/.env
```

| Variable | Para qué sirve | Valor por defecto |
|---|---|---|
| `APP_PASSWORD` | Contraseña de la pantalla de inicio | `Navidad` |
| `APP_SECRET` | (Opcional) firma de la cookie de sesión | derivado de la contraseña |
| `HOST` / `PORT` | Dónde escucha el servidor | `127.0.0.1` / `4321` |
| `DB_PATH` | Archivo de la base de datos SQLite | `/var/lib/amigo-secreto/amigo-secreto.db` |
| `PLAYWRIGHT_BROWSERS_PATH` | Carpeta de Chromium | `/opt/amigo-secreto/.playwright` |

### 3.4 Instalar dependencias y **Chromium**

```bash
cd /opt/amigo-secreto
sudo -u amigo npm ci
```

Primero instala las **librerías del sistema** que Chromium necesita (libnss3, libatk, fuentes…). Requiere `sudo`:

```bash
sudo npx playwright install-deps chromium
```

Después descarga **Chromium** como el usuario `amigo`, en la carpeta definida en `.env`:

```bash
sudo -u amigo env PLAYWRIGHT_BROWSERS_PATH=/opt/amigo-secreto/.playwright npx playwright install chromium
```

Y comprueba que funciona:

```bash
sudo -u amigo env PLAYWRIGHT_BROWSERS_PATH=/opt/amigo-secreto/.playwright npm run check:chromium
# ✓ Chromium 1xx.x funciona (/opt/amigo-secreto/.playwright/…)
```

### 3.5 Compilar

```bash
sudo -u amigo npm run build
```

### 3.6 Dejarla funcionando siempre (systemd)

```bash
sudo cp /opt/amigo-secreto/deploy/amigo-secreto.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now amigo-secreto
sudo systemctl status amigo-secreto      # debe decir "active (running)"
curl -I http://127.0.0.1:4321/login       # debe responder 200
```

Para ver los registros: `journalctl -u amigo-secreto -f`

### 3.7 Dominio y HTTPS (Nginx + Let's Encrypt)

HTTPS es **obligatorio** para que la PWA se pueda instalar en el móvil y para proteger la contraseña.

1. Apunta tu dominio (registro **A**) a la IP del servidor.
2. Instala Nginx y Certbot:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp /opt/amigo-secreto/deploy/nginx.conf /etc/nginx/sites-available/amigo-secreto
sudo nano /etc/nginx/sites-available/amigo-secreto     # cambia server_name por tu dominio
sudo ln -s /etc/nginx/sites-available/amigo-secreto /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d regalos.tudominio.com
```

3. Abre el firewall (si usas `ufw`):

```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Entra a `https://regalos.tudominio.com`. Te pedirá la contraseña (**Navidad**, o la que pusiste en `.env`).

---

## 4. Opción B: Docker

El `Dockerfile` usa la imagen oficial `mcr.microsoft.com/playwright`, que **ya trae Chromium y sus librerías**.
No hace falta instalar nada más.

```bash
docker build -t amigo-secreto .
docker run -d --name amigo-secreto --restart unless-stopped \
  -p 4321:4321 \
  -e APP_PASSWORD='Navidad' \
  -v amigo-datos:/data \
  --shm-size=256m \
  amigo-secreto
```

- `-v amigo-datos:/data` guarda la base de datos fuera del contenedor. **No lo omitas**, o perderás los datos al actualizar.
- `--shm-size=256m` evita que Chromium falle por falta de memoria compartida.
- Si actualizas `playwright` en `package.json`, cambia también la etiqueta `v1.xx.x-noble` del `Dockerfile` a la misma versión.
- Pon delante un proxy con HTTPS (Nginx de la sección 3.7, Caddy o el que te dé tu proveedor).

En **Railway / Render / Fly.io**: despliega desde el repositorio con el `Dockerfile`, añade un **volumen persistente montado en `/data`**
y define la variable `APP_PASSWORD`.

---

## 5. Cambiar la contraseña

1. Edita `APP_PASSWORD` en `/opt/amigo-secreto/.env` (o la variable en Docker o tu proveedor).
2. Reinicia: `sudo systemctl restart amigo-secreto`.

Al cambiarla, **todas las sesiones se cierran** y todos deberán escribir la nueva.
La sesión dura 60 días en cada dispositivo. Tras 10 intentos fallidos, una IP queda bloqueada 15 minutos.

---

## 6. Actualizar la app

```bash
cd /opt/amigo-secreto
sudo -u amigo git pull
sudo -u amigo npm ci
sudo -u amigo env PLAYWRIGHT_BROWSERS_PATH=/opt/amigo-secreto/.playwright npx playwright install chromium   # por si cambió la versión
sudo -u amigo npm run build
sudo systemctl restart amigo-secreto
```

---

## 7. Copias de seguridad

Todo está en un solo archivo SQLite. Para copiarlo en caliente:

```bash
sudo apt install -y sqlite3
sudo -u amigo sqlite3 /var/lib/amigo-secreto/amigo-secreto.db ".backup '/var/lib/amigo-secreto/respaldo-$(date +%F).db'"
```

---

## 8. Problemas frecuentes con Chromium

| Mensaje | Causa | Solución |
|---|---|---|
| `Executable doesn't exist at …/chromium_headless_shell-XXXX/…` | Chromium no está instalado, o es de otra versión de Playwright, o la carpeta no coincide | Ejecuta `npx playwright install chromium` **con el mismo `PLAYWRIGHT_BROWSERS_PATH`** que usa el servicio |
| `error while loading shared libraries: libnss3.so` (u otra `.so`) | Faltan librerías del sistema | `sudo npx playwright install-deps chromium` |
| `Target page, context or browser has been closed` / el proceso muere | Poca RAM o poca memoria compartida | Usa al menos 1 GB de RAM o añade swap. En Docker, `--shm-size=256m` |
| `Running as root without --no-sandbox is not supported` | La app corre como `root` | Ejecútala con un usuario normal (`amigo` en esta guía, `pwuser` en Docker) |
| La lectura siempre dice *“Completa los datos manualmente”* | La tienda bloquea bots (captcha o inicio de sesión) | Es normal en algunas tiendas: rellena los campos a mano |
| La lectura tarda ~25 s y Nginx da `504` | Timeout del proxy | Usa `proxy_read_timeout 60s;` (ya está en `deploy/nginx.conf`) |

Diagnóstico rápido:

```bash
cd /opt/amigo-secreto
sudo -u amigo env PLAYWRIGHT_BROWSERS_PATH=/opt/amigo-secreto/.playwright npm run check:chromium
```

---

## 9. Seguridad

- La contraseña es **compartida y sencilla**: sirve para que no entre cualquiera, pero no identifica a cada persona.
  No guardes datos sensibles en la app.
- Usa siempre **HTTPS**. Así la cookie de sesión viaja cifrada y se marca como `Secure`.
- El servidor rechaza enlaces a redes internas. Aun así, como Chromium visita páginas externas, conviene que el servidor
  no tenga otros servicios privados expuestos en la misma red.
