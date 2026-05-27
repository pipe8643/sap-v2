# Documentación del Código - SAP V2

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
│   ├── catalogos.js      # CRUD de catálogos
│   └── inventario.js     # Gestión de inventario
├── middleware/            # Middleware personalizado
│   ├── auth.js           # Verificación de sesión
│   ├── realtime.js       # Server-Sent Events
│   ├── accessLogger.js   # Logging de acceso
│   └── pagination.js     # Paginación
├── views/                # Plantillas EJS
│   ├── dashboard.ejs     # Dashboard principal
│   ├── admin/
│   └── partials/
├── public/               # Archivos estáticos
│   ├── js/
│   │   ├── auto-update-manager.js  # Cliente SSE
│   │   └── pages/
│   └── css/
├── helpers/              # Funciones auxiliares
│   └── inventoryLog.js   # Logs de inventario
├── validators/           # Validaciones
└── docs/                # Documentación
```

---

## Archivos Principales Documentados

### server.js

**Descripción**: Punto de entrada principal de la aplicación Express  
**Responsabilidades**:
- Configuración de Express
- Montaje de middlewares
- Configuración de rutas
- Manejo de sesiones
- Servidor SSE

**Configuración Clave**:
- **Puerto**: `process.env.PORT || 3000`
- **Motor de vistas**: EJS
- **Sesiones**: 24 horas, HttpOnly, Secure en producción
- **Seguridad**: Rate limiting, CSP headers

**Rutas Principales**:
- `/`: Redirección según rol
- `/auth/*`: Autenticación
- `/solicitudes/*`: Gestión de solicitudes
- `/admin/*`: Panel administrativo
- `/catalogos/*`: CRUD de catálogos
- `/api/realtime/stream`: Stream SSE

---

### routes/solicitudes.js

**Descripción**: Controlador de solicitudes de ítems  
**Funciones Principales**:

#### `GET /solicitudes/dashboard`
Renderiza el dashboard principal con:
- Métricas (Total, Pendientes, Aprobadas, Rechazadas)
- Lista de inventario actual
- Formulario para agregar ítem
- Histórico de solicitudes

#### `POST /solicitudes/items/solicitar`
Crea nueva solicitud de ítem
- **Body**: `{ tipo, marca, modelo, serial, cantidad, responsable, numero_inventario }`
- **Validación**: Todos los campos requeridos
- **Estado inicial**: "pendiente"
- **Respuesta**: `{ success: true, solicitud_id }`

#### `GET /solicitudes/api/solicitudes-aprobadas`
Lista solicitudes aprobadas del usuario actual
- **Respuesta**: `{ success: true, solicitudesAprobadas: [] }`
- **Uso**: Para habilitar botón "Guardar Ítem"

#### `POST /solicitudes/items/guardar`
Guarda ítem desde solicitud aprobada
- **Validación**: Debe existir solicitud aprobada
- **Acciones**:
  1. Crea registro en `inventario`
  2. Actualiza estado de solicitud a "finalizada"
  3. Registra en `inventario_logs`
  4. Emite evento SSE `inventario_updated`

---

### routes/admin.js

**Descripción**: Panel administrativo  
**Funciones Principales**:

#### `GET /admin/dashboard`
Dashboard administrativo con:
- Lista de usuarios
- Solicitudes pendientes
- Métricas globales
- Logs del sistema

#### `POST /admin/solicitudes/:id/aprobar`
Aprueba una solicitud
- **Params**: `id` (ID de solicitud)
- **Acciones**:
  1. Actualiza estado a "aprobada"
  2. Registra fecha de procesamiento
  3. Emite evento SSE `decision_made`
  4. Notifica al usuario

#### `POST /admin/solicitudes/:id/rechazar`
Rechaza una solicitud
- **Body**: `{ observaciones, motivo }`
- **Acciones**:
  1. Actualiza estado a "rechazada"
  2. Guarda observaciones
  3. Emite evento SSE `decision_made` (rechazada)
  4. Muestra modal de rechazo al usuario

---

### routes/catalogos.js

**Descripción**: CRUD de catálogos (Tipo, Marca, Modelo, Responsable)  
**Funciones Principales**:

#### `GET /catalogos/:tabla`
Lista registros de un catálogo
- **Params**: `tabla` (tipo|marca|modelo|responsable)
- **Query**: Paginación, filtros
- **Respuesta**: Renderiza vista con lista

#### `POST /catalogos/:tabla`
Crea nuevo registro en catálogo
- **Body**: `{ nombre, asociacion_id? }`
- **Validación**: Nombre requerido
- **Asociaciones**:
  - Marca → Tipo (asociacion_id)
  - Modelo → Marca (asociacion_id)

#### `POST /catalogos/:tabla/:id/editar`
Actualiza registro existente
- **Params**: `tabla`, `id`
- **Body**: `{ nombre, asociacion_id? }`

#### `DELETE /catalogos/:tabla/:id/eliminar`
Elimina registro (soft delete si aplica)

---

### middleware/realtime.js

**Descripción**: Middleware para Server-Sent Events (SSE)  
**Funciones Principales**:

#### `setupSSE(req, res)`
Establece conexión SSE
- **Headers**: `text/event-stream`, `Cache-Control: no-cache`
- **Eventos emitidos**:
  - `connected`: Conexión establecida
  - `heartbeat`: Cada 30 segundos
  - `solicitud_updated`: Actualización de solicitud
  - `inventario_updated`: Actualización de inventario
  - `decision_made`: Decisión de aprobación/rechazo

**Implementación**:
```javascript
// Emitir evento
res.write(`event: decision_made\n`);
res.write(`data: ${JSON.stringify(data)}\n\n`);
```

---

### public/js/auto-update-manager.js

**Descripción**: Cliente SSE para actualizaciones en tiempo real  
**Clase**: `AutoUpdateManager`

**Métodos Principales**:

#### `connect()`
Establece conexión SSE a `/api/realtime/stream`
- Maneja reconexión automática
- Máximo 5 intentos

#### `handleUpdate(data)`
Procesa actualizaciones recibidas
- **Eventos**: `solicitud_updated`, `inventario_updated`, `decision_made`
- Actualiza UI automáticamente
- Muestra notificaciones

#### `showNotification(title, message, type)`
Muestra notificación al usuario
- Usa SweetAlert2 si disponible
- Fallback a `alert()` nativo

---

### views/dashboard.ejs

**Descripción**: Dashboard principal del usuario/presidente  
**Características**:
- Sistema de pestañas (Inventario, Agregar Ítem, Histórico, etc.)
- Cascada Tipo→Marca→Modelo (JavaScript embebido)
- Formulario de solicitud de ítems
- Integración con SSE para notificaciones

**JavaScript Clave**:

#### `actualizarMarcas()`
Filtra marcas según tipo seleccionado
- **Lógica**: Soporta `tipos_ids`, `tipo_id`, `asociacion_id`
- **Comportamiento**: Siempre activa (no deshabilitada)

#### `actualizarModelos()`
Filtra modelos según marca seleccionada
- **Lógica**: Soporta `marca_id`, `asociacion_id`

**Event Listeners**:
```javascript
tipoSelect.addEventListener('change', actualizarMarcas);
marcaSelect.addEventListener('change', actualizarModelos);
```

---

## Funciones Auxiliares

### helpers/inventoryLog.js

#### `addInventarioLog(inventarioId, accion, datosAnteriores, datosNuevos, userId)`
Registra acción en logs de inventario
- **Tabla**: `inventario_logs`
- **Acciones**: CREATE, UPDATE, DELETE
- **Formato**: JSON para datos anteriores/nuevos

---

### validators/

**Archivos**: Validaciones de entrada
- `securityValidator.js`: Validaciones de seguridad
- `inventarioValidator.js`: Validaciones de inventario

---

## Base de Datos

### Tablas Principales

#### `usuario`
- **Campos**: `id`, `username`, `email`, `password_hash`, `rol_id`, `comision_id`, `sucursal_id`, `acepto_politicas`
- **Relaciones**: `rol`, `comision`, `sucursal`

#### `inventario`
- **Campos**: `id`, `numero_inventario`, `tipo_id`, `marca_id`, `modelo_id`, `serial`, `cantidad`, `responsable_id`, `activo`
- **Relaciones**: `tipo`, `marca`, `modelo`, `responsable`

#### `solicitudes_items`
- **Campos**: `id`, `user_id`, `numero_inventario`, `estado`, `tipo_id`, `marca_id`, `modelo_id`, `serial`, `cantidad`, `observaciones`, `created_at`, `procesado_at`
- **Estados**: `pendiente`, `aprobada`, `rechazada`, `finalizada`

#### `tipo`, `marca`, `modelo`, `responsable`
- **Campos**: `id`, `nombre`, `asociacion_id` (para relaciones)
- **Relaciones**:
  - Marca → Tipo (múltiple: `tipos_ids` CSV o `tipo_id`)
  - Modelo → Marca (`marca_id` o `asociacion_id`)

---

## Patrones de Diseño Utilizados

### 1. Middleware Pattern
- Autenticación, logging, paginación como middlewares reutilizables

### 2. MVC (Model-View-Controller)
- **Model**: Base de datos (SQL)
- **View**: Templates EJS
- **Controller**: Routes handlers

### 3. Observer Pattern (SSE)
- Eventos emitidos → Clientes SSE notificados automáticamente

### 4. Strategy Pattern
- Múltiples esquemas de asociación (tipos_ids, tipo_id, asociacion_id)

---

## Convenciones de Código

### Nombres de Variables
- **camelCase** para variables y funciones
- **UPPER_SNAKE_CASE** para constantes
- **kebab-case** para rutas

### Estructura de Respuestas API
```javascript
{
  success: boolean,
  data?: any,
  error?: string,
  message?: string
}
```

### Manejo de Errores
```javascript
try {
  // código
} catch (error) {
  console.error('Contexto:', error);
  res.status(500).json({ success: false, error: 'Mensaje amigable' });
}
```

---

## Seguridad

### Medidas Implementadas
1. **Rate Limiting**: Protección contra ataques de fuerza bruta
2. **CSP Headers**: Content Security Policy
3. **Sanitización**: EJS escapa por defecto
4. **Validación**: Cliente y servidor
5. **Sesiones**: HttpOnly, Secure, SameSite
6. **Passwords**: bcrypt hashing

---

## Rendimiento

### Optimizaciones
1. **Paginación**: En todas las listas
2. **Conexiones de BD**: Pool de conexiones
3. **SSE**: Conexión persistente, heartbeat cada 30s
4. **Assets estáticos**: Cache headers
5. **Queries**: Índices en campos de búsqueda

---

## Testing

### Áreas Críticas
1. Cascada Tipo→Marca→Modelo
2. Flujo de solicitudes (crear → aprobar → guardar)
3. SSE y notificaciones en tiempo real
4. Validaciones de seguridad
5. Manejo de errores

---

## Mejoras Futuras Sugeridas

1. **Testing automatizado**: Jest, Supertest
2. **API REST completa**: Separar API de vistas
3. **Caché**: Redis para sesiones y datos frecuentes
4. **Documentación API**: Swagger/OpenAPI
5. **CI/CD**: GitHub Actions o similar

---

## Referencias

- Diagramas UML: `docs/UML/`
- Manual de despliegue: `docs/DEPLOY.md`
- Arquitectura: `docs/ARQUITECTURA.md`
- Entrega QA: `docs/ENTREGA_QA.md`

