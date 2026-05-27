#!/bin/bash
# Script de inicio para producción

echo "🚀 Iniciando SAP en modo producción..."

# Verificar variables de entorno
if [ -z "$DB_PASSWORD" ]; then
    echo "❌ ERROR: DB_PASSWORD no está configurado"
    exit 1
fi

if [ -z "$SESSION_SECRET" ]; then
    echo "❌ ERROR: SESSION_SECRET no está configurado"
    exit 1
fi

# Crear directorios necesarios
mkdir -p logs
mkdir -p uploads/evidencias
mkdir -p uploads/solicitudes
mkdir -p backups

# Establecer permisos
chmod 600 .env
chmod 755 uploads/
chmod 755 logs/

# Iniciar con PM2
pm2 start ecosystem.config.js --env production

echo "✅ SAP iniciado correctamente"
echo "📊 Ver estado: pm2 status"
echo "📝 Ver logs: pm2 logs sap"
