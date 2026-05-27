# Manual de Despliegue en Producción

## Índice
1. [Requisitos del Sistema](#requisitos-del-sistema)
2. [Preparación del Servidor](#preparación-del-servidor)
3. [Instalación de Dependencias](#instalación-de-dependencias)
4. [Configuración del Proyecto](#configuración-del-proyecto)
5. [Configuración de Base de Datos](#configuración-de-base-de-datos)
6. [Despliegue con PM2](#despliegue-con-pm2)
7. [Configuración de Nginx](#configuración-de-nginx)
8. [Configuración de SSL/TLS](#configuración-de-ssltls)
9. [Verificación y Pruebas](#verificación-y-pruebas)
10. [Mantenimiento Post-Despliegue](#mantenimiento-post-despliegue)

---

## Requisitos del Sistema

### Software Requerido
- **Sistema Operativo**: Ubuntu 20.04+ / Debian 11+ / CentOS 8+
- **Node.js**: Versión 18.18.0 o superior
- **npm**: Versión 9.0.0 o superior
- **PM2**: Versión 5.3.0 o superior (para gestión de procesos)
- **Nginx**: Versión 1.18+ (recomendado para producción)
- **Base de Datos**: PostgreSQL 12+, MySQL 8+, o SQLite 3+
- **Git**: Para clonar el repositorio

### Recursos del Servidor
- **RAM**: Mínimo 2GB, recomendado 4GB+
- **CPU**: 2 núcleos mínimo
- **Disco**: 20GB libres mínimo
- **Puertos**: 80, 443 (HTTP/HTTPS) y 3000 (aplicación)

---

## Preparación del Servidor

### Paso 1: Actualizar el Sistema
```bash
sudo apt update && sudo apt upgrade -y
```

### Paso 2: Instalar Node.js
```bash
# Agregar repositorio de NodeSource
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -

# Instalar Node.js
sudo apt-get install -y nodejs

# Verificar instalación
node --version  # Debe mostrar v18.x.x o superior
npm --version   # Debe mostrar 9.x.x o superior
```

### Paso 3: Instalar PM2 Globalmente
```bash
sudo npm install -g pm2

# Verificar instalación
pm2 --version
```

### Paso 4: Instalar Nginx
```bash
sudo apt-get install -y nginx

# Verificar instalación
nginx -v

# Iniciar Nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Paso 5: Instalar Base de Datos (si aplica)

#### PostgreSQL
```bash
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

#### MySQL
```bash
sudo apt-get install -y mysql-server
sudo systemctl start mysql
sudo systemctl enable mysql
sudo mysql_secure_installation
```

---

## Instalación de Dependencias

### Paso 1: Clonar o Subir el Proyecto
```bash
# Opción A: Clonar desde repositorio Git
cd /var/www
sudo git clone <URL_DEL_REPOSITORIO> sap_v2
cd sap_v2

# Opción B: Subir proyecto vía SCP/SFTP
# Subir archivos a /var/www/sap_v2
```

### Paso 2: Instalar Dependencias del Proyecto
```bash
cd /var/www/sap_v2

# Instalar dependencias (modo producción)
npm ci --production
```

### Paso 3: Otorgar Permisos Correctos
```bash
# Asegurar que el usuario tiene permisos de escritura donde sea necesario
sudo chown -R $USER:$USER /var/www/sap_v2
chmod -R 755 /var/www/sap_v2
```

---

## Configuración del Proyecto

### Paso 1: Crear Archivo de Configuración
```bash
# Copiar plantilla de configuración
cp env.example .env

# Editar configuración
nano .env
```

### Paso 2: Configurar Variables de Entorno
Editar `.env` con tus valores reales:

```bash
# Puerto del servidor (usualmente 3000)
PORT=3000

# Entorno
NODE_ENV=production

# URL de conexión a base de datos
# Ejemplo PostgreSQL:
DB_URL=postgresql://usuario:password@localhost:5432/nombre_db
# Ejemplo MySQL:
# DB_URL=mysql://usuario:password@localhost:3306/nombre_db

# Secret para sesiones - IMPORTANTE: Generar un valor seguro
# Generar con: openssl rand -base64 32
SESSION_SECRET=TU_SECRET_AQUI_MUY_SEGURO_Y_ALEATORIO

# Configuración de dominio (si usas HTTPS)
DOMAIN=https://tudominio.com
```

### Paso 3: Generar Secret de Sesión
```bash
# Generar secret seguro
openssl rand -base64 32

# Copiar el resultado y pegarlo en SESSION_SECRET del .env
```

---

## Configuración de Base de Datos

### Paso 1: Crear Base de Datos

#### PostgreSQL
```bash
sudo -u postgres psql

# En la consola de PostgreSQL:
CREATE DATABASE sap_v2_db;
CREATE USER sap_user WITH ENCRYPTED PASSWORD 'tu_password_seguro';
GRANT ALL PRIVILEGES ON DATABASE sap_v2_db TO sap_user;
\q
```

#### MySQL
```bash
sudo mysql -u root -p

# En la consola de MySQL:
CREATE DATABASE sap_v2_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sap_user'@'localhost' IDENTIFIED BY 'tu_password_seguro';
GRANT ALL PRIVILEGES ON sap_v2_db.* TO 'sap_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### Paso 2: Ejecutar Migraciones SQL
```bash
cd /var/www/sap_v2

# Ejecutar scripts SQL de migración si existen
# Ajustar según tu sistema de base de datos

# Ejemplo con PostgreSQL:
psql -U sap_user -d sap_v2_db -f update-catalogos-schema.sql

# Ejemplo con MySQL:
# mysql -u sap_user -p sap_v2_db < update-catalogos-schema.sql
```

---

## Despliegue con PM2

### Paso 1: Iniciar la Aplicación con PM2
```bash
cd /var/www/sap_v2

# Iniciar aplicación
pm2 start server.js --name sap_v2 --update-env

# Configurar PM2 para iniciar automáticamente al reiniciar el servidor
pm2 startup
# Ejecutar el comando que muestra en pantalla (ej: sudo env PATH=...)

# Guardar configuración actual de PM2
pm2 save
```

### Paso 2: Verificar Estado
```bash
# Ver estado de procesos
pm2 status

# Ver logs en tiempo real
pm2 logs sap_v2

# Ver información detallada
pm2 describe sap_v2
```

### Paso 3: Comandos Útiles de PM2
```bash
# Reiniciar aplicación
pm2 restart sap_v2

# Detener aplicación
pm2 stop sap_v2

# Ver monitoreo
pm2 monit

# Ver logs solo de errores
pm2 logs sap_v2 --err
```

---

## Configuración de Nginx

### Paso 1: Crear Configuración de Sitio
```bash
sudo nano /etc/nginx/sites-available/sap_v2
```

### Paso 2: Configuración Completa de Nginx
Copiar y pegar la siguiente configuración (ajustar `tudominio.com`):

```nginx
# Configuración para SAP V2

# Redirección HTTP a HTTPS
server {
    listen 80;
    server_name tudominio.com www.tudominio.com;
    
    # Redirigir todo el tráfico a HTTPS
    return 301 https://$server_name$request_uri;
}

# Configuración HTTPS
server {
    listen 443 ssl http2;
    server_name tudominio.com www.tudominio.com;

    # Certificados SSL (ajustar rutas según tu certificado)
    ssl_certificate /etc/letsencrypt/live/tudominio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tudominio.com/privkey.pem;

    # Configuración SSL moderna
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Seguridad adicional
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;

    # Logs
    access_log /var/log/nginx/sap_v2_access.log;
    error_log /var/log/nginx/sap_v2_error.log;

    # Tamaño máximo de archivo subido
    client_max_body_size 10M;

    # Proxy inverso a Node.js
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        
        # Headers importantes
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts para SSE (Server-Sent Events)
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
        
        # Cache de contenido estático
        proxy_cache_bypass $http_upgrade;
    }

    # Servir archivos estáticos directamente (mejor rendimiento)
    location ~* \.(jpg|jpeg|png|gif|ico|css|js|woff|woff2|ttf|svg)$ {
        proxy_pass http://localhost:3000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Endpoint para SSE (Server-Sent Events)
    location /api/realtime/stream {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
        chunked_transfer_encoding off;
    }
}
```

### Paso 3: Habilitar Sitio
```bash
# Crear enlace simbólico
sudo ln -s /etc/nginx/sites-available/sap_v2 /etc/nginx/sites-enabled/

# Verificar configuración de Nginx
sudo nginx -t

# Si todo está bien, recargar Nginx
sudo systemctl reload nginx
```

---

## Configuración de SSL/TLS

### Opción 1: Let's Encrypt (Gratis y Recomendado)

```bash
# Instalar Certbot
sudo apt-get install -y certbot python3-certbot-nginx

# Obtener certificado (ajustar dominio y email)
sudo certbot --nginx -d tudominio.com -d www.tudominio.com --email tu@email.com --agree-tos --redirect

# Certbot automáticamente configurará SSL y redirección HTTP→HTTPS

# Verificar renovación automática
sudo certbot renew --dry-run
```

### Opción 2: Certificado Comercial

Si tienes un certificado comercial:
1. Subir certificado y clave privada al servidor
2. Actualizar rutas en configuración de Nginx (`ssl_certificate` y `ssl_certificate_key`)
3. Recargar Nginx

---

## Verificación y Pruebas

### Paso 1: Verificar que la Aplicación Está Corriendo
```bash
# Verificar PM2
pm2 status

# Verificar que el puerto está en uso
sudo netstat -tulpn | grep :3000

# Verificar logs
pm2 logs sap_v2 --lines 50
```

### Paso 2: Probar Endpoints
```bash
# Desde el servidor
curl http://localhost:3000/solicitudes/dashboard

# Desde navegador externo (ajustar dominio)
https://tudominio.com/solicitudes/dashboard
```

### Paso 3: Verificar Funcionalidades Clave
1. **Acceso al Dashboard**: Abrir `https://tudominio.com/solicitudes/dashboard`
2. **Cascada Tipo→Marca→Modelo**: Probar selección de tipo y verificar que se cargan marcas
3. **Formulario Agregar Ítem**: Verificar que todos los campos funcionan
4. **Logs sin Errores**: Revisar consola del navegador y logs del servidor

### Paso 4: Verificar SSL
```bash
# Probar SSL con OpenSSL
openssl s_client -connect tudominio.com:443

# Usar herramienta online: https://www.ssllabs.com/ssltest/
```

---

## Mantenimiento Post-Despliegue

### Monitoreo Continuo
```bash
# Monitoreo en tiempo real
pm2 monit

# Ver logs recientes
pm2 logs sap_v2 --lines 100

# Ver métricas
pm2 show sap_v2
```

### Actualizaciones
```bash
# 1. Hacer backup
cp -r /var/www/sap_v2 /var/www/sap_v2_backup_$(date +%Y%m%d)

# 2. Actualizar código
cd /var/www/sap_v2
git pull  # o subir nuevos archivos

# 3. Actualizar dependencias
npm ci --production

# 4. Reiniciar aplicación
pm2 restart sap_v2

# 5. Verificar que funciona
pm2 logs sap_v2
```

### Backups Regulares
```bash
# Script de backup de base de datos (ajustar según tu BD)
# PostgreSQL:
pg_dump -U sap_user sap_v2_db > backup_$(date +%Y%m%d).sql

# MySQL:
# mysqldump -u sap_user -p sap_v2_db > backup_$(date +%Y%m%d).sql

# Backup de archivos
tar -czf sap_v2_files_backup_$(date +%Y%m%d).tar.gz /var/www/sap_v2
```

### Rotación de Logs
```bash
# PM2 maneja logs automáticamente, pero puedes configurar:
pm2 install pm2-logrotate

# Configurar rotación
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 30
```

---

## Solución de Problemas Comunes

### Problema: La aplicación no inicia
```bash
# Ver logs de error
pm2 logs sap_v2 --err

# Verificar .env
cat .env

# Verificar puerto
sudo lsof -i :3000
```

### Problema: Error 502 Bad Gateway
```bash
# Verificar que la app está corriendo
pm2 status

# Verificar configuración de Nginx
sudo nginx -t

# Ver logs de Nginx
sudo tail -f /var/log/nginx/sap_v2_error.log
```

### Problema: Cascada no funciona
```bash
# Verificar logs del navegador (F12 en navegador)
# Verificar que JavaScript carga correctamente
curl https://tudominio.com/js/pages/dashboard.js
```

---

## Comandos de Referencia Rápida

```bash
# Iniciar aplicación
pm2 start server.js --name sap_v2

# Reiniciar
pm2 restart sap_v2

# Detener
pm2 stop sap_v2

# Ver logs
pm2 logs sap_v2

# Recargar Nginx
sudo systemctl reload nginx

# Ver estado de servicios
pm2 status
sudo systemctl status nginx
```

---

## Despliegue Automatizado con Script

Para un despliegue rápido, puedes usar el script incluido:

```bash
# Dar permisos de ejecución
chmod +x scripts/deploy.sh

# Ejecutar despliegue
bash scripts/deploy.sh
```

**Nota**: El script automatiza los pasos básicos, pero aún necesitas:
1. Configurar `.env` con tus valores reales
2. Configurar base de datos
3. Configurar Nginx y SSL manualmente

---

## Checklist Final de Despliegue

- [ ] Node.js 18+ instalado
- [ ] PM2 instalado y configurado
- [ ] Nginx instalado y configurado
- [ ] Base de datos creada y migraciones ejecutadas
- [ ] Archivo `.env` configurado correctamente
- [ ] Aplicación corriendo con PM2
- [ ] Nginx configurado como proxy inverso
- [ ] SSL/TLS configurado
- [ ] Redirección HTTP→HTTPS funcionando
- [ ] Dashboard accesible vía HTTPS
- [ ] Cascada Tipo→Marca→Modelo funciona
- [ ] Logs sin errores críticos
- [ ] Backups configurados
- [ ] Monitoreo configurado

---

**¡Despliegue Completado!** 🚀

Si encuentras problemas, revisa los logs con `pm2 logs sap_v2` y `sudo tail -f /var/log/nginx/sap_v2_error.log`
