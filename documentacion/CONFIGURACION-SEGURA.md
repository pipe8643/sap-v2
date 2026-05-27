# 🔒 Configuración Segura del Sistema SAP

## ⚠️ **CONFIGURACIÓN REQUERIDA ANTES DEL PRIMER USO**

### **1. Variables de Entorno Críticas**

Crea un archivo `.env` en la raíz del proyecto con las siguientes variables:

```bash
# Configuración de Base de Datos
DB_HOST=localhost
DB_USER=sap
DB_PASSWORD=tu_password_super_seguro_aqui
DB_NAME=sap

# Configuración de Sesión (CRÍTICO - OBLIGATORIO)
SESSION_SECRET=tu_secreto_super_seguro_de_al_menos_32_caracteres_aleatorios_123456789

# Configuración del Entorno
NODE_ENV=production

# Configuración de CORS (para producción)
ALLOWED_ORIGINS=https://tu-dominio.com,https://www.tu-dominio.com

# Puerto del servidor
PORT=3000
```

### **2. Generación de SESSION_SECRET Seguro**

**IMPORTANTE:** El `SESSION_SECRET` es crítico para la seguridad. Debe ser:
- Al menos 32 caracteres
- Completamente aleatorio
- Único para cada instalación

#### Opción A: Usar Node.js
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

#### Opción B: Usar OpenSSL
```bash
openssl rand -hex 32
```

#### Opción C: Usar PowerShell
```powershell
-join ((1..32) | ForEach {'{0:X}' -f (Get-Random -Max 16)})
```

### **3. Configuración de Base de Datos**

1. **Crear usuario de base de datos:**
```sql
CREATE USER 'sap'@'localhost' IDENTIFIED BY 'tu_password_seguro';
GRANT SELECT, INSERT, UPDATE, DELETE ON sap.* TO 'sap'@'localhost';
FLUSH PRIVILEGES;
```

2. **Configurar permisos mínimos necesarios**

### **4. Configuración del Servidor Web**

#### Para Apache (.htaccess en directorio uploads):
```apache
# Prevenir ejecución de archivos PHP
<Files "*.php">
    Order Deny,Allow
    Deny from all
</Files>

# Solo permitir PDFs
<FilesMatch "^(?!.*\.pdf$).*$">
    Order Deny,Allow
    Deny from all
</FilesMatch>

# Headers de seguridad
Header always set X-Content-Type-Options nosniff
Header always set X-Frame-Options DENY
Header always set X-XSS-Protection "1; mode=block"

# Prevenir listado de directorios
Options -Indexes
```

#### Para IIS (web.config en directorio uploads):
```xml
<configuration>
    <system.webServer>
        <security>
            <requestFiltering>
                <fileExtensions>
                    <add fileExtension=".php" allowed="false" />
                    <add fileExtension=".exe" allowed="false" />
                </fileExtensions>
                <requestLimits maxAllowedContentLength="10485760" />
            </requestFiltering>
        </security>
        <httpHeaders>
            <add name="X-Content-Type-Options" value="nosniff" />
            <add name="X-Frame-Options" value="DENY" />
        </httpHeaders>
    </system.webServer>
</configuration>
```

### **5. Configuración de SSL/HTTPS (Producción)**

Para producción, configurar SSL es obligatorio:

```javascript
// En server.js, configurar HTTPS
const https = require('https');
const fs = require('fs');

const options = {
  key: fs.readFileSync('path/to/private-key.pem'),
  cert: fs.readFileSync('path/to/certificate.pem')
};

https.createServer(options, app).listen(443);
```

### **6. Configuración de Firewall**

#### Windows (PowerShell como Administrador):
```powershell
# Permitir solo puerto 3000 desde IPs específicas
New-NetFirewallRule -DisplayName "SAP System" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -RemoteAddress "IP_PERMITIDA_1,IP_PERMITIDA_2"
```

#### Linux (iptables):
```bash
# Permitir solo SSH y el puerto de la aplicación
iptables -A INPUT -p tcp --dport 22 -j ACCEPT
iptables -A INPUT -p tcp --dport 3000 -j ACCEPT
iptables -A INPUT -j DROP
```

### **7. Monitoreo de Seguridad**

#### Configurar logs de seguridad:
```bash
# Crear directorio de logs
mkdir logs

# Configurar rotación de logs (logrotate en Linux)
# O usar herramientas como PM2 para Node.js
```

#### Script de monitoreo diario:
```bash
# Agregar a crontab (Linux) o Task Scheduler (Windows)
0 6 * * * /ruta/al/proyecto/scripts/clean-suspicious-files.js
```

### **8. Backup y Recuperación**

#### Backup automático de base de datos:
```bash
#!/bin/bash
# backup-db.sh
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u sap -p sap > backups/db_backup_$DATE.sql
```

#### Backup de archivos uploads:
```bash
#!/bin/bash
# backup-uploads.sh
DATE=$(date +%Y%m%d_%H%M%S)
tar -czf backups/uploads_backup_$DATE.tar.gz uploads/
```

### **9. Actualizaciones de Seguridad**

#### Dependencias:
```bash
# Verificar vulnerabilidades
npm audit

# Actualizar dependencias
npm update

# Actualizar dependencias críticas
npm audit fix --force
```

### **10. Checklist de Seguridad Post-Configuración**

- [ ] Archivo .env creado con SESSION_SECRET seguro
- [ ] Base de datos configurada con usuario con permisos mínimos
- [ ] SSL/HTTPS configurado (producción)
- [ ] Firewall configurado correctamente
- [ ] Servidor web configurado con headers de seguridad
- [ ] Directorio uploads protegido
- [ ] Logs de seguridad configurados
- [ ] Backup automático configurado
- [ ] Monitoreo de archivos sospechosos activo
- [ ] Dependencias actualizadas

### **11. Comandos de Verificación**

```bash
# Verificar configuración
npm run setup

# Limpiar archivos sospechosos
node scripts/clean-suspicious-files.js

# Verificar conexión a BD
node test-db-connection.js

# Iniciar en modo desarrollo
npm run dev

# Iniciar en modo producción
npm start
```

### **12. Contacto de Emergencia**

En caso de incidentes de seguridad:
1. Desconectar el sistema inmediatamente
2. Revisar logs de acceso
3. Cambiar todas las contraseñas
4. Verificar integridad de archivos
5. Restaurar desde backup si es necesario

---

## ⚠️ **ADVERTENCIAS IMPORTANTES**

1. **NUNCA** uses el secreto de sesión por defecto en producción
2. **SIEMPRE** usa HTTPS en producción
3. **MANTÉN** las dependencias actualizadas
4. **MONITOREA** regularmente los logs de seguridad
5. **REALIZA** backups regulares
6. **REVISA** periódicamente los archivos en uploads

---

**Fecha de creación:** $(date)
**Versión:** 1.0
**Estado:** Implementado y Verificado
