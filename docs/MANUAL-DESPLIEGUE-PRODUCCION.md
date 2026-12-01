# Manual de Despliegue en Producción - Sistema SAP

> Si prefieres contenedores, usa el [Manual de despliegue Docker](./MANUAL-DESPLIEGUE-DOCKER.md)
> (`Dockerfile` + `docker-compose.yml`). Este documento describe el despliegue clásico en Ubuntu con PM2 y Nginx.

## Requisitos Previos

### Servidor Ubuntu
- Ubuntu Server 20.04 LTS o superior
- Mínimo 2GB RAM, 4GB recomendado
- 20GB de espacio en disco
- Acceso root o usuario con privilegios sudo

## Paso 1: Preparación del Servidor

### 1.1 Actualizar el sistema
```bash
sudo apt update && sudo apt upgrade -y
```

### 1.2 Instalar dependencias básicas
```bash
sudo apt install -y curl wget git unzip software-properties-common
```

## Paso 2: Instalación de Node.js

### 2.1 Instalar Node.js 18.x
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 2.2 Verificar instalación
```bash
node --version
npm --version
```

## Paso 3: Instalación de MySQL

### 3.1 Instalar MySQL Server
```bash
sudo apt install -y mysql-server
```

### 3.2 Configurar MySQL
```bash
sudo mysql_secure_installation
```

### 3.3 Crear base de datos y usuario
```bash
sudo mysql -u root -p
```

En el prompt de MySQL:
```sql
CREATE DATABASE sap_inventario;
CREATE USER 'sap_user'@'localhost' IDENTIFIED BY 'tu_password_seguro';
GRANT ALL PRIVILEGES ON sap_inventario.* TO 'sap_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## Paso 4: Instalación de PM2 (Gestor de Procesos)

### 4.1 Instalar PM2 globalmente
```bash
sudo npm install -g pm2
```

### 4.2 Configurar PM2 para iniciar con el sistema
```bash
pm2 startup
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME
```

## Paso 5: Despliegue de la Aplicación

### 5.1 Clonar el repositorio
```bash
cd /opt
sudo git clone https://github.com/tu-usuario/sap-inventario.git
sudo chown -R $USER:$USER /opt/sap-inventario
cd /opt/sap-inventario
```

### 5.2 Instalar dependencias
```bash
npm install --production
```

### 5.3 Configurar archivos de conexión (obligatorio)

Los archivos `config/db.js` y `config/security.js` no se suben al repositorio por seguridad. Debes crearlos en el servidor:

```bash
cp config/db.example.js config/db.js
cp config/security.example.js config/security.js
```

### 5.4 Configurar variables de entorno
```bash
cp env.example .env
nano .env
```

Configurar las siguientes variables:
```env
DB_HOST=localhost
DB_USER=sap_user
DB_PASSWORD=tu_password_seguro
DB_NAME=sap_inventario
NODE_ENV=production
PORT=3000
SESSION_SECRET=tu_clave_secreta_muy_larga_y_segura

# Si accedes por http://IP:3000 (sin SSL), debe ser false
COOKIE_SECURE=false

# Cuando uses Nginx + HTTPS, cambia a:
# COOKIE_SECURE=true
# TRUST_PROXY=true
```

### 5.5 Crear estructura de directorios
```bash
mkdir -p uploads/evidencias
mkdir -p uploads/solicitudes
mkdir -p logs
chmod 755 uploads/evidencias
chmod 755 uploads/solicitudes
```

## Paso 6: Configuración de la Base de Datos

### 6.1 Importar estructura de base de datos
```bash
mysql -u sap_user -p sap_inventario < db/database_schema.sql
```

> **Nota:** El archivo `db/database_schema.sql` contiene el esquema completo (tablas, índices y datos iniciales de roles, comisiones y sucursales). **No incluye un usuario para iniciar sesión en la aplicación.**

### 6.2 Verificar tablas creadas
```bash
mysql -u sap_user -p -e "USE sap_inventario; SHOW TABLES;"
```

### 6.3 Crear usuario administrador de la aplicación

El esquema SQL crea roles y catálogos base, pero **no crea un usuario admin** para el login web. Debes crearlo desde el servidor:

```bash
cd /opt/sap-v2
node scripts/check-admin.js
```

Resultado esperado:
```text
✅ Usuario admin creado exitosamente
```

Si el usuario ya existía:
```text
✅ Usuario admin ya existe
```

**Credenciales iniciales** (creadas por el script):

| Campo | Valor |
|-------|--------|
| Usuario | `admin` |
| Contraseña | `S3cur1ty2025` |
| Email | `admin@example.com` |
| Rol | Administrador |

> **Importante:** Cambia la contraseña después del primer acceso. No uses estas credenciales en producción de forma permanente.

**Primer acceso en el navegador:**

1. Iniciar sesión con `admin` / `S3cur1ty2025`
2. Configurar **MFA** (autenticador TOTP, p. ej. Google Authenticator)
3. Aceptar las **políticas de uso**
4. Cambiar la contraseña desde el panel de administración

> **Si al verificar MFA aparece "Sesión expirada":** suele ocurrir al entrar por **HTTP** (`http://IP:3000`) con `COOKIE_SECURE` en `true` o sin definir (antes el código lo activaba solo por `NODE_ENV=production`). En `.env` pon `COOKIE_SECURE=false`, reinicia PM2 (`pm2 restart sap`) e intenta de nuevo. Cuando configures HTTPS, cambia a `COOKIE_SECURE=true` y `TRUST_PROXY=true`.

**Si el script falla**, verifica que `.env` tenga las credenciales correctas de MySQL y que la conexión funcione:

```bash
mysql -u sap_user -p sap_inventario -e "SELECT id, nombre FROM rol;"
node server.js
```

Debe mostrarse `✅ Conexión a base de datos establecida` antes de ejecutar `check-admin.js`.

## Paso 7: Configuración de Nginx (Proxy Reverso)

### 7.1 Instalar Nginx
```bash
sudo apt install -y nginx
```

### 7.2 Configurar sitio
```bash
sudo nano /etc/nginx/sites-available/sap-inventario
```

Contenido del archivo:
```nginx
server {
    listen 80;
    server_name tu-dominio.com www.tu-dominio.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Configuración para archivos estáticos
    location /public/ {
        alias /opt/sap-inventario/public/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Configuración para uploads
    location /uploads/ {
        alias /opt/sap-inventario/uploads/;
        expires 1y;
    }
}
```

### 7.3 Habilitar sitio
```bash
sudo ln -s /etc/nginx/sites-available/sap-inventario /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## Paso 8: Configuración de SSL con Let's Encrypt

### 8.1 Instalar Certbot
```bash
sudo apt install -y certbot python3-certbot-nginx
```

### 8.2 Obtener certificado SSL
```bash
sudo certbot --nginx -d tu-dominio.com -d www.tu-dominio.com
```

## Paso 9: Iniciar la Aplicación

### 9.1 Crear archivo de configuración PM2
```bash
nano ecosystem.config.js
```

Contenido:
```javascript
module.exports = {
  apps: [{
    name: 'sap-inventario',
    script: 'server.js',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

### 9.2 Iniciar aplicación con PM2
```bash
pm2 start ecosystem.config.js
pm2 save
```

### 9.3 Verificar estado
```bash
pm2 status
pm2 logs sap
```

Si aparece `errored` y el log solo muestra dotenv sin "Servidor iniciado exitosamente":

```bash
# 1. Comprobar archivos de config
ls -la config/

# 2. Crearlos si faltan
cp config/db.example.js config/db.js
cp config/security.example.js config/security.js

# 3. Probar arranque directo (muestra el error real)
node server.js

# 4. Reiniciar PM2
pm2 delete sap
pm2 start ecosystem.config.js
pm2 save
```

## Paso 10: Configuración de Firewall

### 10.1 Configurar UFW
```bash
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## Paso 11: Configuración de Backup

### 11.1 Crear script de backup
```bash
nano /opt/sap-inventario/backup.sh
```

Contenido:
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/opt/backups"
DB_NAME="sap_inventario"
DB_USER="sap_user"
DB_PASS="tu_password_seguro"

mkdir -p $BACKUP_DIR

# Backup de base de datos
mysqldump -u $DB_USER -p$DB_PASS $DB_NAME > $BACKUP_DIR/db_backup_$DATE.sql

# Backup de uploads
tar -czf $BACKUP_DIR/uploads_backup_$DATE.tar.gz /opt/sap-inventario/uploads/

# Limpiar backups antiguos (más de 30 días)
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completado: $DATE"
```

### 11.2 Hacer ejecutable y programar
```bash
chmod +x /opt/sap-inventario/backup.sh
crontab -e
```

Agregar línea para backup diario:
```
0 2 * * * /opt/sap-inventario/backup.sh
```

## Paso 12: Monitoreo y Mantenimiento

### 12.1 Comandos útiles de PM2
```bash
# Ver estado
pm2 status

# Ver logs
pm2 logs sap-inventario

# Reiniciar aplicación
pm2 restart sap-inventario

# Detener aplicación
pm2 stop sap-inventario

# Monitoreo en tiempo real
pm2 monit
```

### 12.2 Verificar logs del sistema
```bash
# Logs de Nginx
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log

# Logs de la aplicación
tail -f /opt/sap-inventario/logs/combined.log
```

## Paso 13: Configuración de Seguridad Adicional

### 13.1 Configurar fail2ban
```bash
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 13.2 Configurar actualizaciones automáticas de seguridad
```bash
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

## Verificación Final

1. Acceder a `https://tu-dominio.com`
2. Verificar que la aplicación carga correctamente
3. Probar login con usuario administrador
4. Verificar que las funcionalidades principales funcionan
5. Revisar logs para errores

## Comandos de Emergencia

```bash
# Reiniciar todo el stack
sudo systemctl restart nginx
pm2 restart all

# Ver estado de servicios
sudo systemctl status nginx
pm2 status

# Ver logs de errores
pm2 logs sap-inventario --err
sudo journalctl -u nginx -f
```

## Contacto y Soporte

Para problemas técnicos, revisar:
1. Logs de la aplicación: `/opt/sap-inventario/logs/`
2. Logs de Nginx: `/var/log/nginx/`
3. Logs del sistema: `journalctl -f`
4. Estado de PM2: `pm2 status`


