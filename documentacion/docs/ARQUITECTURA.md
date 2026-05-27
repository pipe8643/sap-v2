## Arquitectura del Sistema

### Stack
- Runtime: Node.js 18+ (Express)
- Render: EJS (SSR)
- UI: Bootstrap 5, JS vanilla
- Realtime: Server‑Sent Events (SSE)
- DB: SQL (PostgreSQL/MySQL/SQLite según entorno)

### Capas y carpetas
- `server.js`: arranque de Express, middlewares y rutas
- `routes/`: controladores HTTP y API
- `views/`: plantillas EJS y scripts embebidos específicos de vista
- `public/`: JS/CSS estáticos (p.ej. `js/auto-update-manager.js`, `js/pages/*.js`)
- `middleware/realtime.js`: stream SSE
- `helpers/`: utilidades (DB, optimizadores, etc.)
- `validators/`: validación de entradas
- `scripts/`: tareas administrativas (deploy, limpieza)
- `docs/`: documentación

### Flujos principales
1) Dashboard (pestañas): inventario, agregar ítem, histórico, requerimiento, evidencia
2) Cascada Tipo→Marca→Modelo: selects siempre activos; filtrado por selección
3) Solicitudes: envío, aprobación/rechazo; SSE para notificaciones (manager en `public/js/auto-update-manager.js`)

### Decisiones
- SSE sobre polling para reducir carga y latencia
- EJS para SSR sencillo y seguridad (escape por defecto)
- Validaciones en cliente y servidor

### Dependencias externas
- Bootstrap 5 (CSS/JS bundle)
- PM2 (producción)

