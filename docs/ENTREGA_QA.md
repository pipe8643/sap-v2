# Documento de Entrega para QA - SAP V2

## Información del Proyecto

**Nombre del Proyecto**: Sistema de Gestión de Inventario SAP V2  
**Versión**: 2.0  
**Fecha de Entrega**: 2024  
**Stack Tecnológico**: Node.js 18+, Express, EJS, MySQL/PostgreSQL, Server-Sent Events

---

## Documentación Disponible

### Diagramas UML
- `docs/UML/CASOS_DE_USO.md`: Casos de uso del sistema
- `docs/UML/DIAGRAMA_CLASES.md`: Modelo de datos y relaciones
- `docs/UML/DIAGRAMA_SECUENCIA.md`: Flujos de interacción
- `docs/UML/DIAGRAMA_COMPONENTES.md`: Arquitectura de componentes

### Documentación Técnica
- `docs/ARQUITECTURA.md`: Arquitectura del sistema
- `docs/ENDPOINTS.md`: API y endpoints
- `docs/SEGURIDAD.md`: Medidas de seguridad
- `docs/DEPLOY.md`: Manual de despliegue
- `docs/OPERACION.md`: Operación y mantenimiento
- `docs/PRUEBAS.md`: Plan de pruebas

### Archivos de Configuración
- `env.example`: Plantilla de configuración
- `requirements.txt`: Requisitos del sistema
- `scripts/deploy.sh`: Script de despliegue automatizado
- `package.json`: Dependencias del proyecto

---

## Checklist de Funcionalidades

### ✅ Autenticación y Autorización
- [ ] Login con username/password
- [ ] Logout funcional
- [ ] Aceptación de políticas (primera vez)
- [ ] Redirección según rol (admin/presidente)
- [ ] Protección de rutas según rol
- [ ] Sesiones persistentes (24 horas)
- [ ] Validación de credenciales

### ✅ Dashboard Principal (Presidente/Usuario)
- [ ] Visualización de métricas (Total, Pendientes, Aprobadas, Rechazadas)
- [ ] Pestaña "Inventario Actual" - Lista de ítems
- [ ] Pestaña "Agregar Ítem" - Formulario funcional
- [ ] Pestaña "Histórico de Solicitudes" - Lista de solicitudes
- [ ] Pestaña "Realizar Requerimiento" - Eliminación de ítems
- [ ] Pestaña "Subir Evidencia" - Carga de archivos
- [ ] Paginación en tablas

### ✅ Cascada Tipo→Marca→Modelo
- [ ] Selects siempre activos (no deshabilitados)
- [ ] Al seleccionar Tipo, se filtran Marcas
- [ ] Al seleccionar Marca, se filtran Modelos
- [ ] Soporte para múltiples esquemas de asociación (`tipos_ids`, `tipo_id`, `asociacion_id`)
- [ ] Sin errores de JavaScript en consola
- [ ] Mensajes informativos cuando no hay opciones

### ✅ Solicitudes de Ítems
- [ ] Crear solicitud de nuevo ítem
- [ ] Validación de campos requeridos
- [ ] Generación automática de número de inventario
- [ ] Estado inicial: "pendiente"
- [ ] Listado de solicitudes con filtros
- [ ] Historial de solicitudes del usuario

### ✅ Aprobación/Rechazo (Admin)
- [ ] Lista de solicitudes pendientes
- [ ] Aprobar solicitud
- [ ] Rechazar solicitud (con observaciones)
- [ ] Cambio de estado: pendiente → aprobada/rechazada
- [ ] Notificaciones en tiempo real vía SSE

### ✅ Guardado de Ítems Aprobados
- [ ] Validación de existencia de solicitudes aprobadas
- [ ] Botón "Guardar Ítem" solo habilitado con solicitudes aprobadas
- [ ] Creación de registro en inventario
- [ ] Actualización de estado de solicitud a "finalizada"
- [ ] Registro en logs de inventario

### ✅ Gestión de Catálogos (Admin)
- [ ] CRUD de Tipos
- [ ] CRUD de Marcas (asociación a tipos)
- [ ] CRUD de Modelos (asociación a marcas)
- [ ] CRUD de Responsables
- [ ] Validación de asociaciones

### ✅ Gestión de Inventario (Admin)
- [ ] Listado de inventario completo
- [ ] Edición de ítems existentes
- [ ] Eliminación de ítems (soft delete)
- [ ] Filtros de búsqueda
- [ ] Exportación de datos (si aplica)

### ✅ Tiempo Real (SSE)
- [ ] Conexión SSE establecida
- [ ] Eventos heartbeat cada 30 segundos
- [ ] Notificaciones de aprobación en tiempo real
- [ ] Notificaciones de rechazo en tiempo real
- [ ] Actualización automática de métricas
- [ ] Reconexión automática en caso de desconexión

### ✅ Seguridad
- [ ] Rate limiting activo
- [ ] CSP headers configurados
- [ ] Sanitización de inputs
- [ ] Validación cliente y servidor
- [ ] Protección CSRF (SameSite cookies)
- [ ] Passwords hasheados (bcrypt)
- [ ] Sesiones seguras (HttpOnly, Secure en producción)

### ✅ Logs y Auditoría
- [ ] Logs de acceso a rutas
- [ ] Logs de acciones de inventario
- [ ] Logs de actividades de admin
- [ ] Rotación de logs

### ✅ Evidencias
- [ ] Subida de archivos
- [ ] Validación de tipo de archivo
- [ ] Validación de tamaño máximo
- [ ] Almacenamiento seguro
- [ ] Visualización de evidencias

---

## Casos de Prueba Prioritarios

### CP-001: Login y Autenticación
**Precondición**: Usuario tiene credenciales válidas  
**Pasos**:
1. Acceder a `/auth/login`
2. Ingresar username y password
3. Hacer clic en "Iniciar Sesión"

**Resultado Esperado**:
- Redirección según rol (admin → `/admin/dashboard`, presidente → `/solicitudes/dashboard`)
- Sesión creada
- Si no aceptó políticas, redirección a `/politicas`

### CP-002: Cascada Tipo→Marca→Modelo
**Precondición**: Usuario autenticado, en pestaña "Agregar Ítem"  
**Pasos**:
1. Verificar que selects de Marca y Modelo están activos
2. Seleccionar un Tipo del dropdown
3. Verificar que se cargan Marcas filtradas
4. Seleccionar una Marca
5. Verificar que se cargan Modelos filtrados

**Resultado Esperado**:
- Marca se filtra según Tipo seleccionado
- Modelo se filtra según Marca seleccionada
- Sin errores en consola del navegador
- Mensajes informativos cuando no hay opciones disponibles

### CP-003: Crear Solicitud de Nuevo Ítem
**Precondición**: Usuario autenticado, formulario completo  
**Pasos**:
1. Completar formulario "Agregar Ítem"
   - Tipo, Marca, Modelo (usar cascada)
   - Serial, Cantidad, Responsable
2. Hacer clic en "Solicitar Aprobación"

**Resultado Esperado**:
- Solicitud creada en estado "pendiente"
- Mensaje de confirmación
- Número de inventario generado automáticamente
- Notificación SSE a administradores

### CP-004: Aprobar Solicitud (Admin)
**Precondición**: Admin autenticado, solicitud pendiente existe  
**Pasos**:
1. Acceder a `/admin/dashboard`
2. Ver lista de solicitudes pendientes
3. Hacer clic en "Aprobar" de una solicitud

**Resultado Esperado**:
- Estado cambia a "aprobada"
- Usuario recibe notificación en tiempo real
- Botón "Guardar Ítem" se habilita para el usuario

### CP-005: Guardar Ítem Aprobado
**Precondición**: Solicitud en estado "aprobada", usuario autenticado  
**Pasos**:
1. Usuario ve notificación de aprobación
2. Hacer clic en "Guardar Ítem"

**Resultado Esperado**:
- Registro creado en tabla `inventario`
- Estado de solicitud cambia a "finalizada"
- Registro en `inventario_logs`
- Métricas actualizadas
- Ítem aparece en "Inventario Actual"

### CP-006: Rechazar Solicitud (Admin)
**Precondición**: Admin autenticado, solicitud pendiente existe  
**Pasos**:
1. En dashboard admin, hacer clic en "Rechazar"
2. Ingresar observaciones/motivo
3. Confirmar rechazo

**Resultado Esperado**:
- Estado cambia a "rechazada"
- Usuario recibe modal con observaciones
- Solicitud no puede ser guardada

### CP-007: Tiempo Real (SSE)
**Precondición**: Usuario autenticado, conexión SSE establecida  
**Pasos**:
1. Abrir dashboard en navegador
2. En otra sesión, admin aprueba una solicitud
3. Observar notificación en tiempo real

**Resultado Esperado**:
- Notificación aparece sin recargar página
- Botón "Guardar Ítem" se habilita automáticamente
- Métricas se actualizan automáticamente

---

## Matriz de Pruebas

| Funcionalidad | Prioridad | Tipo de Prueba | Estado |
|--------------|-----------|----------------|--------|
| Login/Autenticación | Alta | Funcional | ⚪ Pendiente |
| Cascada Tipo→Marca→Modelo | Alta | Funcional + UI | ⚪ Pendiente |
| Crear Solicitud | Alta | Funcional | ⚪ Pendiente |
| Aprobar Solicitud | Alta | Funcional + Integración | ⚪ Pendiente |
| Guardar Ítem Aprobado | Alta | Funcional + BD | ⚪ Pendiente |
| Rechazar Solicitud | Media | Funcional | ⚪ Pendiente |
| SSE/Tiempo Real | Alta | Integración | ⚪ Pendiente |
| CRUD Catálogos | Media | Funcional | ⚪ Pendiente |
| Gestión Inventario | Media | Funcional | ⚪ Pendiente |
| Seguridad | Alta | Seguridad | ⚪ Pendiente |
| Subir Evidencias | Baja | Funcional | ⚪ Pendiente |

---

## Ambientes de Prueba

### Ambiente Local
- **URL**: `http://localhost:3000`
- **Base de Datos**: Local (MySQL/SQLite)
- **Uso**: Desarrollo y pruebas unitarias

### Ambiente de Staging
- **URL**: (configurar según entorno)
- **Base de Datos**: Staging
- **Uso**: Pruebas de integración y UAT

### Ambiente de Producción
- **URL**: (configurar según despliegue)
- **Base de Datos**: Producción
- **Uso**: Pruebas finales antes de liberación

---

## Credenciales de Prueba

### Usuario Administrador
```
Username: admin
Password: [consultar con equipo]
Rol: Admin
```

### Usuario Presidente
```
Username: presidente
Password: [consultar con equipo]
Rol: Presidente
```

### Usuario Regular
```
Username: usuario
Password: [consultar con equipo]
Rol: Usuario
```

**⚠️ IMPORTANTE**: Cambiar passwords en producción

---

## Issues Conocidos

### ⚠️ Issues Menores
- **Issue #1**: Notificaciones "Conectado/Conectando" removidas en producción
  - **Estado**: Resuelto
  - **Impacto**: Bajo
  - **Solución**: Deshabilitado en `auto-update-manager.js`

### ⚠️ Limitaciones
- **Limitación #1**: Cascada soporta múltiples esquemas de asociación
  - **Descripción**: Soporta `tipos_ids`, `tipo_id`, y `asociacion_id`
  - **Impacto**: Ninguno, mejora compatibilidad

---

## Configuración Requerida para Pruebas

### Variables de Entorno Mínimas
```bash
PORT=3000
NODE_ENV=development
DB_URL=mysql://usuario:password@localhost:3306/sap_v2_test
SESSION_SECRET=secret_para_pruebas
```

### Base de Datos
- Crear base de datos de pruebas
- Ejecutar migraciones SQL (si aplica)
- Poblar datos de prueba

### Dependencias
```bash
npm ci
```

---

## Criterios de Aceptación

### Funcionalidad
- ✅ Todas las funcionalidades del checklist funcionan correctamente
- ✅ Sin errores críticos en consola del navegador
- ✅ Sin errores en logs del servidor
- ✅ Todas las validaciones funcionan (cliente y servidor)

### Rendimiento
- ✅ Tiempo de carga de dashboard < 2 segundos
- ✅ Cascada responde instantáneamente (< 100ms)
- ✅ SSE mantiene conexión estable
- ✅ Sin memory leaks detectados

### Seguridad
- ✅ Rate limiting activo
- ✅ Sanitización de inputs
- ✅ Protección CSRF
- ✅ Sesiones seguras
- ✅ Passwords hasheados

### Usabilidad
- ✅ Cascada funciona de forma intuitiva
- ✅ Mensajes de error claros
- ✅ Notificaciones visibles
- ✅ Navegación fluida

---

## Reporte de Bugs

### Formato de Reporte
```
Título: [Breve descripción]

Severidad: [Alta/Media/Baja]
Prioridad: [Alta/Media/Baja]

Descripción:
[Descripción detallada del problema]

Pasos para Reproducir:
1. Paso 1
2. Paso 2
3. Paso 3

Resultado Esperado:
[Lo que debería pasar]

Resultado Actual:
[Lo que está pasando]

Ambiente:
- Navegador: [Chrome/Firefox/Safari + versión]
- SO: [Windows/Linux/Mac]
- URL: [URL donde ocurre]

Capturas/Logs:
[Adjuntar si aplica]
```

---

## Contacto y Soporte

**Equipo de Desarrollo**: [Información de contacto]  
**Documentación**: Ver carpeta `docs/`  
**Repositorio**: [URL del repositorio]  
**Issues**: [URL del sistema de issues]

---

## Notas Adicionales

### Tecnologías Utilizadas
- **Backend**: Node.js 18+, Express 4.x
- **Frontend**: EJS, Bootstrap 5, JavaScript vanilla
- **Tiempo Real**: Server-Sent Events (SSE)
- **Base de Datos**: MySQL/PostgreSQL
- **Autenticación**: Sesiones Express con bcrypt

### Características Principales
- Sistema de cascada dinámica Tipo→Marca→Modelo
- Notificaciones en tiempo real vía SSE
- Sistema de solicitudes con aprobación/rechazo
- Logs de auditoría completos
- Paginación en listados
- Seguridad robusta (rate limiting, CSP, validaciones)

### Mejoras Implementadas
- Cascada siempre activa (no deshabilitada)
- Soporte múltiple para esquemas de asociación
- Notificaciones SSE optimizadas
- Logs estructurados
- Script de despliegue automatizado

---

**Estado Final**: ✅ Listo para Pruebas QA

**Fecha de Entrega**: 2024

---

## Anexos

- Diagramas UML completos en `docs/UML/`
- Manual de despliegue en `docs/DEPLOY.md`
- Documentación técnica en `docs/ARQUITECTURA.md`
- Script de despliegue en `scripts/deploy.sh`

