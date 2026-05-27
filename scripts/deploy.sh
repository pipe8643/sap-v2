#!/usr/bin/env bash
set -euo pipefail

# Despliegue automatizado para entorno Linux (Ubuntu/Debian)
# Uso: bash scripts/deploy.sh
# 
# IMPORTANTE: Este script automatiza los pasos básicos.
# Aún necesitas configurar manualmente:
# - Archivo .env con valores reales (especialmente DB_URL y SESSION_SECRET)
# - Base de datos y migraciones SQL
# - Nginx y SSL/TLS

echo "=========================================="
echo "    DESPLIEGUE AUTOMATIZADO SAP V2"
echo "=========================================="
echo ""

# Verificar que estamos en el directorio correcto
if [ ! -f "server.js" ]; then
    echo "❌ Error: No se encontró server.js"
    echo "   Asegúrate de ejecutar este script desde la raíz del proyecto"
    exit 1
fi

# Verificar permisos de sudo si es necesario
if ! sudo -n true 2>/dev/null; then
    echo "⚠️  Este script requiere permisos sudo para algunas operaciones"
    echo "   Se te pedirá la contraseña cuando sea necesario"
fi

echo "📦 PASO 1: Verificando dependencias del sistema..."
echo ""

# Verificar Node.js
if ! command -v node >/dev/null 2>&1; then
    echo "   Instalando Node.js LTS..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
else
    NODE_VERSION=$(node --version)
    echo "   ✓ Node.js instalado: $NODE_VERSION"
fi

# Verificar npm
if ! command -v npm >/dev/null 2>&1; then
    echo "   ❌ npm no encontrado. Instalando Node.js también instalará npm."
    exit 1
else
    NPM_VERSION=$(npm --version)
    echo "   ✓ npm instalado: $NPM_VERSION"
fi

# Verificar PM2
if ! command -v pm2 >/dev/null 2>&1; then
    echo "   Instalando PM2 globalmente..."
    sudo npm i -g pm2
    echo "   ✓ PM2 instalado"
else
    PM2_VERSION=$(pm2 --version)
    echo "   ✓ PM2 instalado: v$PM2_VERSION"
fi

echo ""
echo "📚 PASO 2: Instalando dependencias del proyecto..."
echo ""

# Verificar que existe package.json
if [ ! -f "package.json" ]; then
    echo "   ❌ Error: No se encontró package.json"
    exit 1
fi

# Instalar dependencias
npm ci --production

echo "   ✓ Dependencias instaladas"
echo ""

echo "⚙️  PASO 3: Configurando entorno (.env)..."
echo ""

# Crear .env si no existe
if [ ! -f .env ]; then
    echo "   Creando archivo .env desde plantilla..."
    
    # Usar env.example si existe, sino crear uno básico
    if [ -f "env.example" ]; then
        cp env.example .env
        echo "   ✓ Archivo .env creado desde env.example"
    else
        cat > .env <<'ENV'
# Configuración de Entorno
PORT=3000
NODE_ENV=production
DB_URL=
SESSION_SECRET=
ENV
        echo "   ✓ Archivo .env creado con valores por defecto"
    fi
    
    echo ""
    echo "   ⚠️  IMPORTANTE: Debes editar .env y configurar:"
    echo "      - DB_URL: URL de conexión a tu base de datos"
    echo "      - SESSION_SECRET: Generar con 'openssl rand -base64 32'"
    echo ""
    read -p "   ¿Quieres editar .env ahora? (s/n): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Ss]$ ]]; then
        ${EDITOR:-nano} .env
    fi
else
    echo "   ✓ Archivo .env ya existe"
    echo "   ⚠️  Verifica que tiene los valores correctos (DB_URL, SESSION_SECRET)"
fi

echo ""
echo "🗄️  PASO 4: Verificando base de datos..."
echo ""

# Verificar si DB_URL está configurado
if grep -q "^DB_URL=$" .env || grep -q "^DB_URL=\s*$" .env; then
    echo "   ⚠️  DB_URL no está configurado en .env"
    echo "   Debes configurar la URL de conexión a tu base de datos"
    echo "   Ejemplo: DB_URL=postgresql://usuario:password@localhost:5432/nombre_db"
else
    echo "   ✓ DB_URL configurado"
fi

echo ""
echo "🚀 PASO 5: Iniciando aplicación con PM2..."
echo ""

# Verificar si la app ya está corriendo con PM2
if pm2 list | grep -q "sap_v2"; then
    echo "   Aplicación ya existe en PM2. Reiniciando..."
    pm2 restart sap_v2 --update-env
    echo "   ✓ Aplicación reiniciada"
else
    echo "   Iniciando nueva instancia..."
    pm2 start server.js --name sap_v2 --update-env
    echo "   ✓ Aplicación iniciada"
fi

# Configurar PM2 para iniciar al arrancar el sistema
if ! pm2 startup systemd | grep -q "already"; then
    echo ""
    echo "   ⚠️  Se mostrará un comando para configurar PM2 al inicio del sistema"
    echo "      Cópialo y ejecútalo manualmente"
fi

# Guardar configuración de PM2
pm2 save

echo ""
echo "📊 PASO 6: Estado de la aplicación..."
echo ""

pm2 status
pm2 logs sap_v2 --lines 10 --nostream

echo ""
echo "=========================================="
echo "    DESPLIEGUE COMPLETADO"
echo "=========================================="
echo ""
echo "✅ La aplicación está corriendo con PM2"
echo ""
echo "📋 PRÓXIMOS PASOS MANUALES:"
echo ""
echo "   1. Verificar logs: pm2 logs sap_v2"
echo "   2. Configurar Nginx (ver docs/DEPLOY.md)"
echo "   3. Configurar SSL/TLS con Let's Encrypt"
echo "   4. Ejecutar migraciones SQL si aplica"
echo "   5. Verificar que la aplicación funciona:"
echo "      curl http://localhost:3000/solicitudes/dashboard"
echo ""
echo "📖 Documentación completa: docs/DEPLOY.md"
echo ""
echo "=========================================="
