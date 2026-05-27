# 📋 Requerimientos de Hardware y Software - Sistema SAP

## 🖥️ **Requerimientos de Hardware**

### **Servidor de Producción (Mínimo)**

| Componente | Especificación Mínima | Especificación Recomendada |
|------------|----------------------|---------------------------|
| **CPU** | 2 cores @ 2.0 GHz | 4 cores @ 2.5 GHz o superior |
| **RAM** | 4 GB | 8 GB o superior |
| **Almacenamiento** | 50 GB SSD | 100 GB SSD |
| **Red** | 100 Mbps | 1 Gbps |
| **Sistema Operativo** | Ubuntu 20.04 LTS / CentOS 8 / Windows Server 2019 | Ubuntu 22.04 LTS / RHEL 9 |

### **Servidor de Producción (Recomendado)**

| Componente | Especificación |
|------------|----------------|
| **CPU** | 8 cores @ 3.0 GHz (Intel Xeon o AMD EPYC) |
| **RAM** | 16 GB DDR4 |
| **Almacenamiento** | 200 GB NVMe SSD + 1 TB HDD para backups |
| **Red** | 10 Gbps |
| **Sistema Operativo** | Ubuntu 22.04 LTS Server |

### **Cliente/Estación de Trabajo**

| Componente | Especificación Mínima | Especificación Recomendada |
|------------|----------------------|---------------------------|
| **CPU** | 2 cores @ 1.5 GHz | 4 cores @ 2.0 GHz |
| **RAM** | 4 GB | 8 GB |
| **Almacenamiento** | 20 GB libres | 50 GB libres |
| **Pantalla** | 1366x768 | 1920x1080 o superior |
| **Navegador** | Chrome 90+, Firefox 88+, Safari 14+, Edge 90+ | Última versión estable |

---

## 💻 **Requerimientos de Software**

### **Servidor**

#### **Sistema Operativo**
- ✅ **Ubuntu 20.04 LTS** (Recomendado)
- ✅ **Ubuntu 22.04 LTS** (Más reciente)
- ✅ **CentOS 8 / RHEL 8**
- ✅ **Windows Server 2019/2022**
- ✅ **Debian 11**

#### **Node.js**
- **Versión:** Node.js 18.x LTS o superior
- **Gestor de paquetes:** npm 8.x o superior
- **Instalación:**
  ```bash
  # Ubuntu/Debian
  curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
  sudo apt-get install -y nodejs

  # CentOS/RHEL
  curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
  sudo yum install -y nodejs
  ```

#### **Base de Datos**
- **MySQL 8.0** o superior
- **MariaDB 10.6** o superior
- **Configuración mínima:**
  ```sql
  -- Crear usuario y base de datos
  CREATE DATABASE sap CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'sap_user'@'localhost' IDENTIFIED BY 'password_seguro';
  GRANT ALL PRIVILEGES ON sap.* TO 'sap_user'@'localhost';
  FLUSH PRIVILEGES;
  ```

#### **Servidor Web (Opcional pero Recomendado)**
- **Nginx 1.18+** (Recomendado)
- **Apache 2.4+**
- **IIS 10+** (Windows)

#### **Dependencias del Sistema**
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y curl wget git build-essential

# CentOS/RHEL
sudo yum update
sudo yum install -y curl wget git gcc-c++ make
```

### **Cliente**

#### **Navegadores Soportados**
- ✅ **Google Chrome** 90+ (Recomendado)
- ✅ **Mozilla Firefox** 88+
- ✅ **Safari** 14+ (macOS)
- ✅ **Microsoft Edge** 90+
- ✅ **Opera** 76+

#### **Características Requeridas**
- JavaScript habilitado
- Cookies habilitadas
- Soporte para WebRTC (para MFA)
- Resolución mínima: 1366x768

---

## 🔧 **Configuración del Entorno**

### **Variables de Entorno Requeridas**

Crear archivo `.env` en la raíz del proyecto:

```env
# Configuración del Servidor
PORT=3000
NODE_ENV=production

# Configuración de Base de Datos
DB_HOST=localhost
DB_USER=sap_user
DB_PASSWORD=tu_password_seguro_aqui
DB_NAME=sap

# Configuración de Sesiones
SESSION_SECRET=tu_secreto_super_seguro_y_largo_aqui_minimo_32_caracteres

# Configuración de Archivos
UPLOAD_MAX_SIZE=10485760
UPLOAD_ALLOWED_TYPES=application/pdf

# Configuración de Seguridad
BCRYPT_ROUNDS=12
MFA_ISSUER=MiApp

# Configuración de Logs
LOG_LEVEL=info
LOG_FILE=logs/app.log

# Configuración de CORS (Producción)
ALLOWED_ORIGINS=https://tu-dominio.com,https://www.tu-dominio.com
```

### **Estructura de Directorios Requerida**

```
/sap/
├── server.js
├── package.json
├── .env
├── config/
│   ├── db.js
│   └── security.js
├── middleware/
├── routes/
├── views/
├── public/
├── uploads/
│   ├── evidencias/
│   └── solicitudes/
├── logs/
└── node_modules/
```

---

## 🚀 **Instalación y Despliegue**

### **1. Preparación del Servidor**

```bash
# Actualizar sistema
sudo apt update && sudo apt upgrade -y

# Instalar Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Instalar MySQL
sudo apt install mysql-server -y
sudo mysql_secure_installation

# Instalar Nginx (opcional)
sudo apt install nginx -y
```

### **2. Configuración de la Base de Datos**

```sql
-- Conectar a MySQL
sudo mysql -u root -p

-- Crear base de datos y usuario
CREATE DATABASE sap CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sap_user'@'localhost' IDENTIFIED BY 'password_seguro_2024!';
GRANT ALL PRIVILEGES ON sap.* TO 'sap_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### **3. Despliegue de la Aplicación**

```bash
# Clonar o copiar archivos
git clone <tu-repositorio> /var/www/sap
cd /var/www/sap

# Instalar dependencias
npm install --production

# Configurar variables de entorno
cp .env.example .env
nano .env  # Editar con tus valores

# Crear directorios necesarios
mkdir -p logs uploads/evidencias uploads/solicitudes

# Configurar permisos
sudo chown -R www-data:www-data /var/www/sap
sudo chmod -R 755 /var/www/sap
sudo chmod -R 700 uploads/
```

### **4. Configuración de Nginx (Recomendado)**

```nginx
server {
    listen 80;
    server_name tu-dominio.com;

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
}
```

### **5. Configuración de PM2 (Gestor de Procesos)**

```bash
# Instalar PM2 globalmente
sudo npm install -g pm2

# Crear archivo de configuración
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'sap',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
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
EOF

# Iniciar aplicación
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## 🔒 **Consideraciones de Seguridad**

### **Firewall**
```bash
# Configurar UFW
sudo ufw enable
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw deny 3000  # Bloquear acceso directo al puerto de la app
```

### **SSL/TLS**
- Usar Let's Encrypt para certificados gratuitos
- Configurar HTTPS obligatorio
- Implementar HSTS

### **Backups**
```bash
# Script de backup diario
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u sap_user -p sap > /backups/sap_$DATE.sql
tar -czf /backups/sap_files_$DATE.tar.gz /var/www/sap/uploads/
```

---

## 📊 **Monitoreo y Mantenimiento**

### **Logs del Sistema**
- **Ubicación:** `/var/www/sap/logs/`
- **Rotación:** Configurar logrotate
- **Monitoreo:** Usar herramientas como ELK Stack

### **Métricas de Rendimiento**
- CPU: < 70% promedio
- RAM: < 80% utilización
- Disco: < 85% ocupado
- Red: Monitorear ancho de banda

### **Actualizaciones**
- **Node.js:** Seguir LTS releases
- **Dependencias:** `npm audit` mensual
- **Sistema:** Actualizaciones de seguridad semanales

---

## ⚠️ **Limitaciones y Consideraciones**

### **Límites del Sistema**
- **Usuarios concurrentes:** Hasta 100 (configurable)
- **Archivos por solicitud:** 1 PDF máximo
- **Tamaño de archivo:** 10MB máximo
- **Sesiones activas:** 24 horas

### **Escalabilidad**
- Para más de 100 usuarios concurrentes, considerar:
  - Load balancer
  - Múltiples instancias de la aplicación
  - Base de datos distribuida
  - CDN para archivos estáticos

---

## 📞 **Soporte Técnico**

### **Logs de Diagnóstico**
```bash
# Ver logs de la aplicación
pm2 logs sap

# Ver logs del sistema
sudo journalctl -u nginx
sudo tail -f /var/log/mysql/error.log
```

### **Comandos de Mantenimiento**
```bash
# Reiniciar aplicación
pm2 restart sap

# Ver estado
pm2 status

# Monitoreo en tiempo real
pm2 monit
```

---

**📅 Fecha de Creación:** $(date)  
**🔄 Última Actualización:** $(date)  
**👨‍💻 Versión del Sistema:** 1.0.0
