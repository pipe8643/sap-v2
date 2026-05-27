# 🔒 Seguridad del Directorio Uploads - Sistema SAP

## 📋 Resumen de Configuraciones Implementadas

### ✅ **Archivos de Seguridad Creados:**

1. **`.htaccess`** - Configuración para Apache/Nginx
2. **`web.config`** - Configuración para IIS
3. **Scripts de monitoreo** - Para verificación automática
4. **Middleware mejorado** - Validaciones de seguridad

## 🛡️ **Medidas de Seguridad Implementadas**

### **1. Validación de Archivos**
- ✅ Solo se permiten archivos PDF
- ✅ Validación de tipo MIME
- ✅ Validación de extensión de archivo
- ✅ Límite de tamaño: 10MB máximo
- ✅ Un archivo por solicitud

### **2. Nombres de Archivo Seguros**
- ✅ Nombres únicos generados automáticamente
- ✅ Sin caracteres especiales peligrosos
- ✅ Formato: `timestamp-random.pdf`

### **3. Estructura de Directorios**
```
uploads/
├── .htaccess          # Configuración de seguridad
├── .gitkeep           # Mantener directorio en git
├── evidencias/        # PDFs de evidencias
│   ├── .htaccess
│   └── .gitkeep
└── solicitudes/       # PDFs de solicitudes
    ├── .htaccess
    └── .gitkeep
```

### **4. Configuración de Servidor Web**

#### **Apache (.htaccess)**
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

#### **IIS (web.config)**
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

## 🔧 **Scripts de Configuración**

### **1. Configuración Automática (Node.js)**
```bash
node scripts/setup-uploads-security.js
```

### **2. Configuración de Permisos (PowerShell)**
```powershell
# Ejecutar como Administrador
.\scripts\setup-uploads-permissions.ps1
```

### **3. Monitoreo Diario**
```powershell
# Configurar como tarea programada
.\scripts\uploads-monitor.ps1
```

## 📊 **Monitoreo y Logs**

### **Archivo de Log de Seguridad**
- **Ubicación:** `logs/uploads-security.log`
- **Contenido:** Alertas de archivos sospechosos, cambios de permisos
- **Rotación:** Diaria (configurar manualmente)

### **Verificaciones Automáticas**
- ✅ Archivos no-PDF en directorio uploads
- ✅ Permisos excesivos para usuarios
- ✅ Archivos ejecutables
- ✅ Scripts maliciosos

## ⚠️ **Archivos Detectados como Sospechosos**

El script detectó los siguientes archivos que no son PDFs:

```
uploads/
├── .gitkeep           # ✅ Archivo de control (seguro)
├── .htaccess          # ✅ Archivo de configuración (seguro)
├── 45a3822f2d50ef7cabd304a68077dfdd  # ❌ Sin extensión
├── 51b9d35c73908bda442b44fbbbdc6852  # ❌ Sin extensión
├── 625cc7e9deb309a009fdd4e00ac4c44d  # ❌ Sin extensión
├── c3c420934a1dbc96f6935e4970d9269b  # ❌ Sin extensión
├── decc8b455f91801dff0c326699ba64fb  # ❌ Sin extensión
└── e990357445882bfc22f7ef67a269b610  # ❌ Sin extensión
```

### **Recomendación:**
Revisar estos archivos sin extensión y eliminarlos si no son necesarios.

## 🚨 **Alertas de Seguridad**

### **Archivos Sin Extensión**
Los archivos con nombres como `45a3822f2d50ef7cabd304a68077dfdd` pueden ser:
- Archivos temporales corruptos
- Archivos subidos con nombres incorrectos
- Posibles intentos de subir archivos no-PDF

### **Acción Recomendada:**
```bash
# Verificar tipo de archivo
file uploads/45a3822f2d50ef7cabd304a68077dfdd

# Si son PDFs, renombrarlos
mv uploads/45a3822f2d50ef7cabd304a68077dfdd uploads/45a3822f2d50ef7cabd304a68077dfdd.pdf

# Si no son PDFs, eliminarlos
rm uploads/45a3822f2d50ef7cabd304a68077dfdd
```

## 🔄 **Mantenimiento Regular**

### **Diario:**
- Ejecutar script de monitoreo
- Revisar logs de seguridad
- Verificar archivos nuevos

### **Semanal:**
- Revisar permisos de directorios
- Limpiar archivos temporales
- Verificar configuración de servidor

### **Mensual:**
- Auditoría completa de archivos
- Revisar logs de acceso
- Actualizar configuraciones de seguridad

## 📞 **Solución de Problemas**

### **Error: "Archivo no permitido"**
- Verificar que el archivo es PDF
- Verificar tamaño (máximo 10MB)
- Verificar nombre del archivo

### **Error: "Directorio no existe"**
- Ejecutar script de configuración
- Verificar permisos de escritura
- Crear directorios manualmente

### **Error: "Permisos denegados"**
- Ejecutar script de permisos como administrador
- Verificar configuración de IIS/Apache
- Revisar permisos de usuario

## ✅ **Lista de Verificación de Seguridad**

- [ ] Archivos .htaccess/web.config configurados
- [ ] Solo archivos PDF en directorio uploads
- [ ] Permisos de directorio configurados correctamente
- [ ] Script de monitoreo configurado y funcionando
- [ ] Logs de seguridad siendo generados
- [ ] Archivos sospechosos identificados y manejados
- [ ] Configuración de servidor web aplicada
- [ ] Backup de archivos importantes configurado

## 🎯 **Próximos Pasos Recomendados**

1. **Inmediato:**
   - Revisar y limpiar archivos sin extensión
   - Configurar tarea programada para monitoreo
   - Verificar que el servidor web usa las configuraciones

2. **Corto plazo:**
   - Implementar backup automático de archivos
   - Configurar alertas por email para archivos sospechosos
   - Revisar logs de acceso regularmente

3. **Largo plazo:**
   - Implementar antivirus en el servidor
   - Configurar análisis de malware en archivos subidos
   - Implementar cuarentena para archivos sospechosos






