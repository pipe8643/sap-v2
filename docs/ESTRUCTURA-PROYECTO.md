# Sistema de Administración de Inventario (SAP)

## 📋 Descripción

Sistema de Administración de Inventario desarrollado en Node.js con Express, diseñado para gestionar inventarios de diferentes comisiones (Almacén, Comunicaciones, Intendencia, Sanidad y Transportes). El sistema incluye autenticación con MFA (Multi-Factor Authentication), gestión de usuarios, solicitudes de eliminación de ítems y exportación de reportes.

## 🚀 Características Principales

- **Autenticación Segura**: Login con MFA usando códigos TOTP
- **Gestión de Inventarios**: CRUD completo para 5 comisiones diferentes
- **Sistema de Roles**: Administrador y Presidente con permisos diferenciados
- **Solicitudes de Eliminación**: Workflow para solicitar y aprobar eliminación de ítems
- **Exportación de Reportes**: Generación de archivos Excel con inventarios
- **Logs de Auditoría**: Registro completo de acciones y accesos
- **Subida de Archivos**: Manejo seguro de PDFs para solicitudes y evidencias

## 🛠️ Tecnologías Utilizadas

- **Backend**: Node.js, Express.js
- **Base de Datos**: MySQL
- **Autenticación**: bcryptjs, speakeasy (MFA)
- **Vistas**: EJS (Embedded JavaScript)
- **Validación**: express-validator
- **Archivos**: multer
- **Reportes**: ExcelJS
- **Estilos**: Bootstrap 5

## 📁 Estructura del Proyecto

```
sap/
├── config/
│   ├── db.js                 # Configuración de base de datos
│   ├── security.js           # Rate limiting, cabeceras y CORS
│   └── sessionStore.js       # Almacén de sesiones en MySQL
├── db/                       # Esquema y migraciones SQL
│   ├── database_schema.sql   # Esquema base + datos maestres
│   └── docker-seed-admin.sql # Admin inicial para Docker local
├── Dockerfile                # Imagen de la aplicación
├── docker-compose.yml        # App + MySQL para Docker Desktop
├── .env.docker.example       # Plantilla de variables Docker
├── helpers/
│   ├── authSchema.js         # Columnas de control de acceso
│   ├── inventoryLog.js       # Funciones auxiliares para logs
│   ├── jsonParaVista.js      # Serialización segura para <script>
│   ├── mfaSecret.js          # Cifrado del secreto TOTP
│   └── passwordPolicy.js     # Política de contraseñas
├── middleware/
│   ├── accessLogger.js       # Middleware de logs de acceso
│   ├── auth.js              # Middleware de autenticación
│   ├── csrf.js              # Protección anti-CSRF
│   └── upload.js            # Configuración de multer
├── routes/
│   ├── admin.js             # Rutas de administración
│   ├── auth.js              # Rutas de autenticación
│   ├── catalogos.js         # Rutas de catálogos
│   ├── downloads.js         # Descarga trazada de PDFs
│   ├── inventario.js        # Rutas de inventario
│   ├── politicas.js         # Rutas de políticas
│   └── solicitudes.js       # Rutas de solicitudes
├── uploads/                 # Directorio de archivos subidos
│   ├── evidencias/          # PDFs de evidencias
│   └── solicitudes/         # PDFs de solicitudes
├── validators/
│   └── inventarioValidator.js # Validaciones de inventario
├── views/                   # Plantillas EJS
│   ├── admin/               # Vistas de administrador
│   ├── partials/            # Componentes reutilizables
│   └── *.ejs               # Plantillas principales
├── server.js               # Archivo principal del servidor
├── package.json            # Dependencias del proyecto
└── README.md              # Este archivo
```

## ⚙️ Instalación

### Prerrequisitos

- Node.js (versión 14 o superior)
- MySQL (versión 5.7 o superior)
- npm o yarn

### Pasos de Instalación

1. **Clonar el repositorio**
   ```bash
   git clone <url-del-repositorio>
   cd sap
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar la base de datos**
   - Crear una base de datos MySQL llamada `sap`
   - Importar el esquema de la base de datos (si existe)
   - Actualizar las credenciales en `config/db.js`

4. **Configurar variables de entorno**
   ```bash
   # Crear archivo .env (opcional)
   PORT=3000
   DB_HOST=localhost
   DB_USER=sap
   DB_PASSWORD=tu_password
   DB_NAME=sap
   SESSION_SECRET=tu_secreto_super_seguro
   ```

5. **Ejecutar el servidor**
   ```bash
   npm start
   # o
   node server.js
   ```

6. **Acceder a la aplicación**
   - Abrir navegador en `http://localhost:3000`

## 🔐 Configuración de Seguridad

### ⚠️ IMPORTANTE: Cambios Requeridos para Producción

1. **Secreto de Sesión**
   ```javascript
   // En server.js línea 23
   secret: process.env.SESSION_SECRET || 'secreto_muy_seguro_y_largo'
   ```

2. **Credenciales de Base de Datos**
   ```javascript
   // En config/db.js - usar variables de entorno
   const db = mysql.createPool({
     host: process.env.DB_HOST || 'localhost',
     user: process.env.DB_USER || 'sap',
     password: process.env.DB_PASSWORD || 'password_seguro',
     database: process.env.DB_NAME || 'sap'
   });
   ```

3. **Configurar HTTPS** en producción
4. **Implementar rate limiting** para prevenir ataques de fuerza bruta
5. **Configurar CORS** apropiadamente

## 📊 Base de Datos

### Tablas Principales

- **usuario**: Información de usuarios del sistema
- **rol**: Roles (Administrador, Presidente)
- **comision**: Comisiones (Almacén, Comunicaciones, etc.)
- **sucursal**: Sucursales de la organización
- **tipo, marca, modelo**: Catálogos de inventario
- **Almacen, Comunicaciones, Intendencia, Sanidad, Transportes**: Tablas de inventario por comisión
- **solicitudes**: Solicitudes de eliminación de ítems
- **access_logs**: Logs de acceso al sistema
- **inventario_logs**: Logs de cambios en inventario

## 🔧 Uso del Sistema

### Roles y Permisos

#### Administrador
- Gestión completa de usuarios
- Visualización de todos los inventarios
- Aprobación/rechazo de solicitudes
- Exportación de reportes
- Acceso a logs del sistema

#### Presidente
- Gestión de inventario de su comisión
- Creación de solicitudes de eliminación
- Subida de evidencias de destrucción
- Visualización de solicitudes propias

### Flujo de Trabajo

1. **Login**: Usuario inicia sesión con credenciales
2. **MFA**: Configuración/verificación de código TOTP
3. **Políticas**: Aceptación de políticas de uso
4. **Dashboard**: Acceso según rol asignado
5. **Gestión**: Operaciones según permisos

## 🐛 Problemas Identificados y Soluciones

### 1. Problemas de Seguridad

#### ❌ Credenciales Hardcodeadas
```javascript
// config/db.js - LÍNEA 6
password: 'S3cur1ty2025', // ⚠️ CRÍTICO: Cambiar en producción
```

#### ❌ Secreto de Sesión Débil
```javascript
// server.js - LÍNEA 23
secret: 'supersecreto', // ⚠️ CRÍTICO: Usar variable de entorno
```

#### ❌ Falta de Rate Limiting
- No hay protección contra ataques de fuerza bruta
- **Solución**: Implementar express-rate-limit

#### ❌ Falta de Validación de Entrada
- Algunas rutas no validan completamente los datos de entrada
- **Solución**: Aplicar validaciones más estrictas

### 2. Problemas de Código

#### ❌ Inconsistencia en Nombres de Tablas
```javascript
// Algunos lugares usan minúsculas, otros mayúsculas
const tablas = {
  almacen: "Almacen", // Inconsistente
  comunicaciones: "Comunicaciones"
};
```

#### ❌ Manejo de Errores Inconsistente
- Algunas rutas no manejan errores de base de datos apropiadamente
- **Solución**: Implementar middleware global de manejo de errores

#### ❌ Falta de Transacciones en Algunas Operaciones
- No todas las operaciones críticas usan transacciones
- **Solución**: Revisar y agregar transacciones donde sea necesario

### 3. Problemas de Configuración

#### ❌ Package.json Incompleto
```json
{
  "main": "index.js", // Debería ser "server.js"
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
    // Faltan scripts de start, dev, etc.
  }
}
```

## 🔧 Mejoras Recomendadas

### Inmediatas (Críticas)
1. **Cambiar credenciales hardcodeadas**
2. **Implementar variables de entorno**
3. **Agregar rate limiting**
4. **Mejorar validación de entrada**

### A Corto Plazo
1. **Implementar tests unitarios**
2. **Agregar logging estructurado**
3. **Mejorar manejo de errores**
4. **Documentar API endpoints**

### A Largo Plazo
1. **Migrar a TypeScript**
2. **Implementar cache (Redis)**
3. **Agregar monitoreo (APM)**
4. **Implementar CI/CD**

## 📝 Scripts Disponibles

```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
node server.js

# Ejecutar en producción
NODE_ENV=production node server.js
```

## 🤝 Contribución

1. Fork el proyecto
2. Crear una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia ISC. Ver el archivo `LICENSE` para más detalles.

## 📞 Soporte

Para soporte técnico o preguntas sobre el sistema, contactar al equipo de desarrollo.

## 🔄 Changelog

### v1.0.0
- Versión inicial del sistema
- Autenticación con MFA
- Gestión básica de inventarios
- Sistema de solicitudes
- Exportación de reportes

---

**⚠️ NOTA IMPORTANTE**: Este sistema contiene credenciales hardcodeadas y configuraciones inseguras que DEBEN ser cambiadas antes de usar en producción.

