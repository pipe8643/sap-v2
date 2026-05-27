## Endpoints

### HTML
- `GET /solicitudes/dashboard` Dashboard principal (pestañas)
- `GET /admin/dashboard` Dashboard administrador
- `GET /catalogos` y `GET /catalogos/:tabla`

### API
- `GET /solicitudes/api/solicitudes-aprobadas`
  - Respuesta: `{ success: boolean, solicitudesAprobadas: Array }`
- `GET /api/dashboard/metrics`
  - Respuesta: `{ totalInventario, pendientes, aprobadas, rechazadas }`
- `GET /api/realtime/stream` (SSE)
  - Eventos: `connected`, `heartbeat`, `solicitud_updated`, `inventario_updated`, `decision_made`

### Reglas de negocio
- Cascada: `marca` asociada a `tipo` por `tipos_ids` (CSV), `tipo_id` o `asociacion_id`.
- `modelo` asociado a `marca` por `marca_id` o `asociacion_id`.

