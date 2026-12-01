# Imagen de producción / local Docker para SAP V2
FROM node:20-bookworm-slim

WORKDIR /app

# Dependencias del sistema (curl para healthcheck)
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Instalar dependencias primero para aprovechar la caché de capas
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Código de la aplicación
COPY . .

# config/db.js y config/security.js no van al repo: se generan desde los ejemplos
RUN cp config/db.example.js config/db.js \
  && cp config/security.example.js config/security.js \
  && mkdir -p uploads/evidencias uploads/solicitudes \
  && chown -R node:node /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=5 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/auth/login" > /dev/null || exit 1

CMD ["node", "server.js"]
