# Sistema de Gestión de Inventario - SAP V2

## Descripción

Sistema web de gestión de inventario con sistema de solicitudes, aprobaciones y notificaciones en tiempo real. Permite gestionar inventario por comisiones y sucursales, con un flujo completo de solicitud → aprobación → guardado.

## Stack Tecnológico

- **Backend**: Node.js 18+, Express 4.x
- **Frontend**: EJS, Bootstrap 5, JavaScript vanilla
- **Tiempo Real**: Server-Sent Events (SSE)
- **Base de Datos**: MySQL/PostgreSQL
- **Autenticación**: Sesiones Express con bcrypt

## Características Principales

✅ **Cascada Tipo→Marca→Modelo**: Selects siempre activos con filtrado dinámico  
✅ **Sistema de Solicitudes**: Flujo completo de solicitud → aprobación → guardado  
✅ **Notificaciones en Tiempo Real**: Server-Sent Events (SSE)  
✅ **Panel Administrativo**: Gestión completa de usuarios, solicitudes y catálogos  
✅ **Logs de Auditoría**: Registro completo de acciones  
✅ **Seguridad Robusta**: Rate limiting, CSP, validaciones, sesiones seguras  
✅ **Paginación**: En todas las listas  
✅ **Responsive**: Diseño adaptable con Bootstrap 5

## Requisitos del Sistema

- Node.js 18.18.0 o superior
- npm 9.0.0 o superior
- MySQL 8+ o PostgreSQL 12+ (o SQLite para desarrollo)
- PM2 5.3.0+ (para producción)
- Nginx (opcional, recomendado para producción)

Ver `requirements.txt` para detalles.

## Instalación Rápida

### Docker Desktop (recomendado en Windows)

```powershell
git clone https://github.com/pipe8643/sap-v2.git
cd sap-v2
copy .env.docker.example .env.docker
# Editar .env.docker: SESSION_SECRET, MFA_ENCRYPTION_KEY, contraseñas MySQL
docker compose --env-file .env.docker up -d --build
```

Abre **http://localhost:3010** (usuario inicial Docker: `admin` / `S3cur1ty2027`).

Guía completa: [`docs/MANUAL-DESPLIEGUE-DOCKER.md`](docs/MANUAL-DESPLIEGUE-DOCKER.md).

### Desarrollo Local (sin Docker)

```bash
# 1. Clonar o descargar proyecto
git clone https://github.com/pipe8643/sap-v2.git sap_v2
cd sap_v2

# 2. Instalar dependencias
npm ci

# 3. Configurar entorno
cp env.example .env
# Editar .env con tus valores (DB_*, SESSION_SECRET, MFA_ENCRYPTION_KEY)

# 4. Ejecutar migraciones SQL (si aplica)
# mysql -u usuario -p nombre_db < db/database_schema.sql

# 5. Iniciar servidor
npm start
# O en desarrollo:
npm run dev
```

### Producción clásica (Ubuntu + PM2)

Ver [`docs/MANUAL-DESPLIEGUE-PRODUCCION.md`](docs/MANUAL-DESPLIEGUE-PRODUCCION.md) y [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Estructura del Proyecto

```
sap_V2/
├── server.js              # Punto de entrada principal
├── config/                # Configuraciones
│   ├── db.js             # Conexión a base de datos
│   └── security.js       # Configuración de seguridad
├── routes/                # Controladores de rutas
│   ├── auth.js           # Autenticación
│   ├── admin.js          # Panel administrativo
│   ├── solicitudes.js    # Gestión de solicitudes
│   ├── catalogos.js       # CRUD de catálogos
│   └── inventario.js     # Gestión de inventario
├── middleware/            # Middleware personalizado
│   ├── auth.js           # Verificación de sesión
│   ├── realtime.js       # Server-Sent Events
│   ├── accessLogger.js   # Logging de acceso
│   └── pagination.js     # Paginación
├── views/                # Plantillas EJS
│   ├── dashboard.ejs     # Dashboard principal
│   ├── admin/            # Vistas administrativas
│   └── partials/         # Componentes reutilizables
├── public/               # Archivos estáticos
│   ├── js/              # JavaScript frontend
│   └── css/             # Estilos
├── helpers/              # Funciones auxiliares
├── validators/          # Validaciones
├── scripts/             # Scripts de despliegue
├── docs/                # Documentación completa
└── docs/UML/            # Diagramas UML
```

## Documentación

### 📚 Documentación Técnica

- **[ARQUITECTURA.md](docs/ARQUITECTURA.md)**: Arquitectura del sistema
- **[ENDPOINTS.md](docs/ENDPOINTS.md)**: API y endpoints
- **[SEGURIDAD.md](docs/SEGURIDAD.md)**: Medidas de seguridad
- **[DOCUMENTACION_CODIGO.md](docs/DOCUMENTACION_CODIGO.md)**: Documentación del código

### 🚀 Despliegue

- **[DEPLOY.md](docs/DEPLOY.md)**: Manual completo de despliegue paso a paso
- **[OPERACION.md](docs/OPERACION.md)**: Operación y mantenimiento
- **[scripts/deploy.sh](scripts/deploy.sh)**: Script de despliegue automatizado

### 📊 Diagramas UML

- **[CASOS_DE_USO.md](docs/UML/CASOS_DE_USO.md)**: Casos de uso del sistema
- **[DIAGRAMA_CLASES.md](docs/UML/DIAGRAMA_CLASES.md)**: Modelo de datos y relaciones
- **[DIAGRAMA_SECUENCIA.md](docs/UML/DIAGRAMA_SECUENCIA.md)**: Flujos de interacción
- **[DIAGRAMA_COMPONENTES.md](docs/UML/DIAGRAMA_COMPONENTES.md)**: Arquitectura de componentes

### 🧪 Pruebas y QA

- **[ENTREGA_QA.md](docs/ENTREGA_QA.md)**: Documento completo de entrega para QA
- **[PRUEBAS.md](docs/PRUEBAS.md)**: Plan de pruebas

## Uso del Sistema

### Usuario Regular / Presidente

1. **Login**: Acceder con credenciales
2. **Dashboard**: Ver métricas y lista de inventario
3. **Agregar Ítem**:
   - Seleccionar Tipo → Se filtran Marcas
   - Seleccionar Marca → Se filtran Modelos
   - Completar formulario
   - Solicitar aprobación
4. **Guardar Ítem**: Cuando la solicitud es aprobada, hacer clic en "Guardar Ítem"

### Administrador

1. **Dashboard Admin**: Ver todas las solicitudes
2. **Aprobar/Rechazar**: Revisar y decidir sobre solicitudes
3. **Gestión de Catálogos**: CRUD de Tipos, Marcas, Modelos, Responsables
4. **Gestión de Inventario**: Editar y eliminar ítems
5. **Logs**: Ver auditoría del sistema

## Flujo Principal

```
Usuario → Crear Solicitud → Estado: Pendiente
         ↓
    Admin revisa
         ↓
    Admin aprueba/rechaza → Notificación SSE en tiempo real
         ↓
    Usuario guarda ítem → Registro en Inventario → Estado: Finalizada
```

## Configuración

### Variables de Entorno (.env)

```bash
PORT=3000
NODE_ENV=production
DB_URL=mysql://usuario:password@localhost:3306/sap_v2
SESSION_SECRET=generar_con_openssl_rand_base64_32
```

Ver `env.example` para plantilla completa.

## Seguridad

- ✅ Rate limiting (protección contra fuerza bruta)
- ✅ Content Security Policy (CSP)
- ✅ Sanitización de inputs
- ✅ Validación cliente y servidor
- ✅ Sesiones seguras (HttpOnly, Secure, SameSite)
- ✅ Passwords hasheados (bcrypt)

## Características Técnicas

### Cascada Tipo→Marca→Modelo

Los selects están **siempre activos** y se filtran dinámicamente:
- Seleccionar Tipo → Filtra Marcas
- Seleccionar Marca → Filtra Modelos

Soporta múltiples esquemas de asociación:
- `tipos_ids` (CSV): "1,2,3"
- `tipo_id`: ID único
- `asociacion_id`: ID de asociación

### Server-Sent Events (SSE)

Notificaciones en tiempo real sin recargar página:
- Aprobación/rechazo de solicitudes
- Actualización de métricas
- Heartbeat cada 30 segundos

## Comandos Útiles

```bash
# Desarrollo
npm start          # Iniciar servidor
npm run dev        # Desarrollo con nodemon (si configurado)

# Producción
pm2 start server.js --name sap_v2    # Iniciar con PM2
pm2 logs sap_v2                      # Ver logs
pm2 restart sap_v2                   # Reiniciar
pm2 stop sap_v2                      # Detener

# Despliegue
bash scripts/deploy.sh               # Despliegue automatizado
```

## Troubleshooting

### Problema: Cascada no funciona
- Verificar que JavaScript carga sin errores (F12 en navegador)
- Verificar que datos están en `tiposData`, `marcasData`, `modelosData`
- Verificar formato de asociación en BD (`tipos_ids`, `tipo_id`, `asociacion_id`)

### Problema: SSE no funciona
- Verificar que `/api/realtime/stream` responde
- Verificar headers de respuesta (`text/event-stream`)
- Verificar que no hay bloqueadores de proxy/CORS

### Problema: Error 502 Bad Gateway
- Verificar que aplicación está corriendo: `pm2 status`
- Verificar configuración de Nginx (si aplica)
- Verificar logs: `pm2 logs sap_v2`

Ver `docs/DEPLOY.md` sección "Solución de Problemas Comunes" para más detalles.

## Contribución

1. Crear rama para feature/bugfix
2. Desarrollar cambios
3. Actualizar documentación si aplica
4. Crear Pull Request

## Licencia

[Especificar licencia]

## Contacto y Soporte

**Equipo de Desarrollo**: [Información de contacto]  
**Documentación**: Ver carpeta `docs/`  
**Issues**: [URL del sistema de issues]

---

## Estado del Proyecto

✅ **Versión**: 2.0  
✅ **Estado**: Listo para Producción  
✅ **Documentación**: Completa  
✅ **Pruebas**: Pendientes QA  

---

**Última actualización**: 2024

