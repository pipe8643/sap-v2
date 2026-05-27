# Diagrama de Componentes - SAP V2

## Descripción General
Este diagrama muestra la arquitectura de componentes del sistema y sus dependencias.

```mermaid
graph TB
    subgraph "Cliente (Browser)"
        UI[Interfaz de Usuario]
        JS[JavaScript Frontend]
        SSE_CLIENT[SSE Client]
    end
    
    subgraph "Servidor Web (Node.js + Express)"
        SERVER[server.js]
        ROUTES[Routes Layer]
        MIDDLEWARE[Middleware Layer]
        CONTROLLERS[Controllers]
    end
    
    subgraph "Rutas Principales"
        AUTH[/auth Routes]
        ADMIN[/admin Routes]
        SOLIC[/solicitudes Routes]
        CATALOG[/catalogos Routes]
        INVENT[/inventario Routes]
    end
    
    subgraph "Middleware"
        AUTH_MW[Authentication Middleware]
        REALTIME_MW[Realtime Middleware]
        SECURITY_MW[Security Middleware]
        LOGGER_MW[Access Logger]
        PAGINATION_MW[Pagination Middleware]
    end
    
    subgraph "Vistas (EJS Templates)"
        DASHBOARD_V[dashboard.ejs]
        ADMIN_V[admin/dashboard.ejs]
        CATALOG_V[catalogo.ejs]
        LOGIN_V[login.ejs]
    end
    
    subgraph "Public Assets"
        CSS[CSS Files]
        JS_FILES[JS Files]
        IMAGES[Images]
    end
    
    subgraph "Backend Services"
        SSE_SERVICE[SSE Service]
        VALIDATOR[Validators]
        HELPERS[Helpers]
        LOG_SERVICE[Log Service]
    end
    
    subgraph "Base de Datos"
        DB[(MySQL/PostgreSQL)]
        TABLES[Tables:<br/>- usuario<br/>- inventario<br/>- solicitudes<br/>- catalogos]
    end
    
    subgraph "Almacenamiento"
        UPLOADS[/uploads<br/>Evidencias]
        LOGS[/logs<br/>Sistema]
    end
    
    UI --> JS
    UI --> CSS
    JS --> SSE_CLIENT
    SSE_CLIENT --> SSE_SERVICE
    
    JS --> DASHBOARD_V
    JS --> ADMIN_V
    
    SERVER --> MIDDLEWARE
    MIDDLEWARE --> ROUTES
    ROUTES --> CONTROLLERS
    
    AUTH --> AUTH_MW
    ADMIN --> AUTH_MW
    SOLIC --> AUTH_MW
    CATALOG --> AUTH_MW
    INVENT --> AUTH_MW
    
    AUTH_MW --> SECURITY_MW
    SECURITY_MW --> REALTIME_MW
    REALTIME_MW --> LOGGER_MW
    LOGGER_MW --> PAGINATION_MW
    
    CONTROLLERS --> VALIDATOR
    CONTROLLERS --> HELPERS
    CONTROLLERS --> DB
    CONTROLLERS --> LOG_SERVICE
    
    DASHBOARD_V --> SERVER
    ADMIN_V --> SERVER
    CATALOG_V --> SERVER
    LOGIN_V --> SERVER
    
    SSE_SERVICE --> DB
    LOG_SERVICE --> LOGS
    
    CONTROLLERS --> UPLOADS
    
    DB --> TABLES
    
    style SERVER fill:#e1f5ff
    style DB fill:#c8e6c9
    style SSE_SERVICE fill:#fff9c4
    style AUTH_MW fill:#ffcdd2
```

## Componentes Principales

### 1. server.js
**Responsabilidad**: Punto de entrada de la aplicación  
**Dependencias**: Express, middleware de seguridad, rutas  
**Funciones Clave**:
- Configuración de Express
- Middleware de sesión
- Montaje de rutas
- Servidor SSE
- Manejo de errores

### 2. Routes Layer
**Responsabilidad**: Enrutamiento HTTP  
**Componentes**:
- `routes/auth.js`: Autenticación
- `routes/admin.js`: Panel administrativo
- `routes/solicitudes.js`: Gestión de solicitudes
- `routes/catalogos.js`: CRUD de catálogos
- `routes/inventario.js`: Gestión de inventario

### 3. Middleware Layer
**Responsabilidad**: Procesamiento de requests  
**Componentes**:
- `middleware/auth.js`: Verificación de sesión
- `middleware/realtime.js`: Setup SSE
- `middleware/accessLogger.js`: Logging de acceso
- `middleware/pagination.js`: Paginación
- `config/security.js`: Rate limiting, CSP headers

### 4. Controllers
**Responsabilidad**: Lógica de negocio  
**Componentes**:
- Dashboard Controller: Métricas, listados
- Catalogos Controller: CRUD de catálogos
- Solicitudes Controller: Aprobación/rechazo
- Inventario Controller: CRUD de inventario

### 5. Views (EJS Templates)
**Responsabilidad**: Renderizado de HTML  
**Componentes**:
- `views/dashboard.ejs`: Dashboard principal
- `views/admin/dashboard.ejs`: Panel admin
- `views/catalogo.ejs`: Gestión de catálogos
- `views/login.ejs`: Autenticación

### 6. Frontend JavaScript
**Responsabilidad**: Interactividad cliente  
**Componentes**:
- `public/js/auto-update-manager.js`: SSE client
- `public/js/pages/dashboard.js`: Lógica del dashboard
- `public/js/common-functions.js`: Utilidades compartidas
- Scripts embebidos en vistas EJS

### 7. Database Layer
**Responsabilidad**: Persistencia de datos  
**Tablas Principales**:
- `usuario`: Usuarios del sistema
- `inventario`: Registros de inventario
- `solicitudes`: Solicitudes de ítems
- `solicitudes_items`: Detalles de solicitudes
- `tipo`, `marca`, `modelo`, `responsable`: Catálogos
- `inventario_logs`: Auditoría

### 8. Real-time Service (SSE)
**Responsabilidad**: Comunicación en tiempo real  
**Endpoints**:
- `GET /api/realtime/stream`: Stream SSE
- Eventos: `connected`, `heartbeat`, `solicitud_updated`, `inventario_updated`, `decision_made`

## Flujo de Datos

### Request HTTP
```
Browser → Nginx (opcional) → Express → Middleware → Route → Controller → DB → Response
```

### SSE Stream
```
Browser → SSE Client → Express → Realtime Middleware → SSE Stream → Browser
```

### Actualización en Tiempo Real
```
Admin Action → Controller → DB Update → SSE Emit → All Connected Clients → UI Update
```

## Dependencias Externas

### Runtime
- **Node.js 18+**: Runtime de JavaScript
- **Express 4.x**: Framework web
- **EJS**: Motor de plantillas

### Middleware
- **express-session**: Gestión de sesiones
- **bcryptjs**: Hashing de passwords
- **dotenv**: Variables de entorno

### Base de Datos
- **mysql2** o **pg**: Drivers de BD
- **MySQL/PostgreSQL**: Sistema de BD

### Producción
- **PM2**: Gestor de procesos
- **Nginx**: Proxy inverso (opcional)

