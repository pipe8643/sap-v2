# Documentación de la API - Sistema SAP

> Todas las peticiones que modifican datos (POST, PUT, DELETE) exigen el token
> anti-CSRF: se envía en el campo `_csrf` del formulario o en la cabecera
> `X-CSRF-Token`. El script `/js/csrf.js` lo adjunta automáticamente en el navegador.

## Autenticación

### POST /auth/login
Inicia sesión en el sistema.

**Parámetros:**
- `username` (string): Nombre de usuario
- `password` (string): Contraseña

**Respuesta:**
- Redirige a configuración MFA si es primera vez
- Redirige a verificación MFA si ya está configurado

### POST /auth/setup-mfa
Configura MFA para un usuario.

**Parámetros:**
- `token` (string): Código de 6 dígitos del TOTP

### POST /auth/verify-mfa
Verifica código MFA en login.

**Parámetros:**
- `token` (string): Código de 6 dígitos del TOTP

### POST /auth/logout
Cierra la sesión del usuario. Solo por POST, para que no pueda dispararse desde otro sitio.

## Administración

### GET /admin/dashboard
Dashboard principal del administrador.

**Requerimientos:** Rol de administrador

**Respuesta:** Vista con métricas y datos del sistema

### GET /admin/users
Lista todos los usuarios del sistema.

**Requerimientos:** Rol de administrador

### POST /admin/users/create
Crea un nuevo usuario.

**Parámetros:**
- `username` (string): Nombre de usuario
- `email` (string): Email del usuario
- `password` (string): Contraseña
- `rolId` (number): ID del rol
- `comisionId` (number): ID de la comisión
- `sucursalId` (number): ID de la sucursal

### GET /admin/users/edit/:id
Formulario de edición de usuario.

**Parámetros:**
- `id` (number): ID del usuario

### POST /admin/users/edit/:id
Actualiza un usuario existente.

**Parámetros:**
- `id` (number): ID del usuario
- `username` (string): Nombre de usuario
- `email` (string): Email del usuario
- `rolId` (number): ID del rol
- `comisionId` (number): ID de la comisión
- `sucursalId` (number): ID de la sucursal

### POST /admin/users/delete/:id
Elimina un usuario.

**Parámetros:**
- `id` (number): ID del usuario

## Inventario

### GET /inventario
Consulta inventario con filtros.

**Parámetros de consulta:**
- `area` (string): Área del inventario (almacen, comunicaciones, etc.)
- `tipo` (number): ID del tipo
- `marca` (number): ID de la marca
- `responsable` (number): ID del responsable
- `sucursal` (number): ID de la sucursal

**Respuesta:** Array de objetos de inventario

### POST /inventario/inventario/:tabla/nuevo
Crea un nuevo ítem de inventario.

**Parámetros:**
- `tabla` (string): Nombre de la tabla de inventario
- `numero_inventario` (string): Número de inventario
- `tipo` (number): ID del tipo
- `marca` (number): ID de la marca
- `modelo` (number): ID del modelo
- `serial` (string): Número de serie
- `cantidad` (number): Cantidad
- `responsable` (number): ID del responsable

### PUT /inventario/inventario/:tabla/:id
Actualiza un ítem de inventario.

**Parámetros:**
- `tabla` (string): Nombre de la tabla
- `id` (number): ID del ítem
- Campos a actualizar

### DELETE /inventario/inventario/:tabla/:id
Elimina un ítem de inventario.

**Parámetros:**
- `tabla` (string): Nombre de la tabla
- `id` (number): ID del ítem

## Solicitudes

### GET /solicitudes/dashboard
Dashboard del presidente.

**Requerimientos:** Rol de presidente

### POST /solicitudes/items
Crea un nuevo ítem de inventario.

**Parámetros:**
- `tipo` (number): ID del tipo
- `marca` (number): ID de la marca
- `modelo` (number): ID del modelo
- `serial` (string): Número de serie
- `cantidad` (number): Cantidad
- `responsable` (number): ID del responsable

### POST /solicitudes/eliminar
Crea una solicitud de eliminación.

**Parámetros:**
- `item_id` (number): ID del ítem a eliminar
- `pdf_solicitud` (file): Archivo PDF de la solicitud

### POST /solicitudes/:id/evidencia
Sube evidencia de destrucción.

**Parámetros:**
- `id` (number): ID de la solicitud
- `pdf_destruccion` (file): Archivo PDF de evidencia

## Reportes

### GET /admin/export/:comisionId
Exporta inventario a Excel.

**Parámetros:**
- `comisionId` (number): ID de la comisión

**Respuesta:** Archivo Excel con el inventario

## Logs

### GET /admin/logs
Consulta logs de acceso.

**Parámetros de consulta:**
- `usuario` (string): Filtro por usuario
- `ip` (string): Filtro por IP
- `fecha` (string): Filtro por fecha (YYYY-MM-DD)
- `page` (number): Página (paginación)
- `limit` (number): Límite de registros por página

### GET /admin/inventario/logs
Consulta logs de inventario.

**Requerimientos:** Rol de administrador

## Códigos de Estado HTTP

- `200`: OK
- `201`: Creado
- `400`: Solicitud incorrecta
- `401`: No autorizado
- `403`: Prohibido
- `404`: No encontrado
- `500`: Error interno del servidor

## Formato de Respuesta de Error

```json
{
  "error": "Mensaje de error",
  "details": "Detalles adicionales (opcional)"
}
```

## Formato de Respuesta de Éxito

```json
{
  "success": true,
  "message": "Mensaje de éxito",
  "data": {} // Datos adicionales (opcional)
}
```

