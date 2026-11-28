# Imagen oficial de Playwright: ya trae Node.js, Chromium y sus librerías del sistema.
# IMPORTANTE: la versión de la etiqueta debe coincidir con la de "playwright" en package-lock.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev \
 && mkdir -p /data && chown -R pwuser:pwuser /data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321 \
    DB_PATH=/data/amigo-secreto.db \
    APP_PASSWORD=Navidad

USER pwuser
VOLUME /data
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
