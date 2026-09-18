## Despliegue (Producción)

### Requisitos
- Node.js 18+
- npm 9+
- PM2 (o systemd)
- Nginx (opcional, recomendado)

### Variables de entorno
Crear `.env` con:
```
PORT=3000
NODE_ENV=production
DB_URL=...
SESSION_SECRET=REEMPLAZAR
```

### Pasos
1. `npm ci`
2. Ejecutar migraciones SQL si aplica (`update-*.sql`)
3. `pm2 start server.js --name sap_v2`
4. Configurar Nginx como proxy inverso (TLS)

### Healthcheck
- Comprobar `/solicitudes/dashboard` y logs de PM2

