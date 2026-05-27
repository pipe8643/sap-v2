# 🔐 Configuración de Seguridad - Sistema SAP

## ⚠️ IMPORTANTE: Cambios Críticos Requeridos

Antes de usar el sistema en producción, **DEBES** completar estos pasos:

## 🚀 Pasos para Configurar las Credenciales

### Opción 1: Configuración Automática (Recomendada)

1. **Ejecutar el script de configuración:**
   ```bash
   npm run setup
   ```

2. **Seguir las instrucciones** del script para configurar:
   - Contraseña de la base de datos
   - Secreto de sesiones
   - Otros parámetros de configuración

### Opción 2: Configuración Manual

1. **Crear archivo `.env` en la raíz del proyecto:**
   ```bash
   touch .env
   ```

2. **Copiar el contenido de `env.example` y modificar:**
   ```env
   # Configuración del Servidor
   PORT=3000
   NODE_ENV=development

   # Configuración de Base de Datos
   DB_HOST=localhost
   DB_USER=sap
   DB_PASSWORD=TU_PASSWORD_SEGURO_AQUI
   DB_NAME=sap

   # Configuración de Sesiones
   SESSION_SECRET=TU_SECRETO_SUPER_SEGURO_Y_LARGO_AQUI

   # Configuración de Archivos
   UPLOAD_MAX_SIZE=10485760
   UPLOAD_ALLOWED_TYPES=application/pdf

   # Configuración de Seguridad
   BCRYPT_ROUNDS=12
   MFA_ISSUER=MiApp

   # Configuración de Logs
   LOG_LEVEL=info
   LOG_FILE=logs/app.log
   ```

## 🔑 Generar Contraseñas Seguras

### Para la Base de Datos:
```bash
# Usar un generador de contraseñas o crear una como:
# Mínimo 12 caracteres, con mayúsculas, minúsculas, números y símbolos
# Ejemplo: MyS3cur3P@ssw0rd2024!
```

### Para el Secreto de Sesiones:
```bash
# Debe ser una cadena aleatoria de al menos 32 caracteres
# Ejemplo: a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0
```

## ✅ Verificar la Configuración

1. **Verificar que el archivo `.env` existe:**
   ```bash
   ls -la .env
   ```

2. **Verificar que las variables se cargan correctamente:**
   ```bash
   node -e "require('dotenv').config(); console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '✅ Configurado' : '❌ No configurado');"
   ```

3. **Probar la conexión a la base de datos:**
   ```bash
   npm start
   ```

## 🛡️ Configuraciones de Seguridad Adicionales

### 1. Permisos de Archivos
```bash
# En Linux/Mac, configurar permisos seguros:
chmod 600 .env
chmod 755 uploads/
chmod 644 uploads/*
```

### 2. Configuración de Base de Datos
- Crear un usuario específico para la aplicación
- Usar contraseñas fuertes
- Limitar permisos del usuario a solo las tablas necesarias

### 3. Configuración del Servidor
- Usar HTTPS en producción
- Configurar firewall
- Mantener el sistema actualizado

## 🚨 Lista de Verificación de Seguridad

- [ ] Archivo `.env` creado y configurado
- [ ] Contraseña de BD cambiada y segura
- [ ] Secreto de sesiones configurado (32+ caracteres)
- [ ] Archivo `.env` no está en el control de versiones
- [ ] Permisos de archivos configurados correctamente
- [ ] HTTPS configurado en producción
- [ ] Firewall configurado
- [ ] Backup de BD configurado

## 📝 Notas Importantes

1. **NUNCA** subas el archivo `.env` al control de versiones
2. **SIEMPRE** usa contraseñas únicas y seguras
3. **ROTA** las contraseñas regularmente
4. **MONITOREA** los logs de acceso
5. **MANTÉN** el sistema actualizado

## 🔧 Solución de Problemas

### Error: "DB_PASSWORD no está configurado"
- Verificar que el archivo `.env` existe
- Verificar que la variable `DB_PASSWORD` está definida
- Reiniciar el servidor después de crear el archivo

### Error de conexión a la base de datos
- Verificar que MySQL está ejecutándose
- Verificar las credenciales en `.env`
- Verificar que la base de datos existe

### Error de sesiones
- Verificar que `SESSION_SECRET` está configurado
- Verificar que el secreto tiene al menos 32 caracteres

## 📞 Soporte

Si tienes problemas con la configuración, revisa:
1. Los logs del servidor
2. La configuración de la base de datos
3. Los permisos de archivos
4. La documentación de MySQL






