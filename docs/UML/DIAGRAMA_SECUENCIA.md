# Diagrama de Secuencia - SAP V2

## Flujo Principal: Agregar Ítem y Solicitar Aprobación

```mermaid
sequenceDiagram
    participant U as Usuario/Presidente
    participant V as Vista (Dashboard)
    participant C as Controller (Solicitudes)
    participant DB as Base de Datos
    participant SSE as Server-Sent Events
    participant Admin as Administrador
    
    U->>V: Accede a pestaña "Agregar Ítem"
    V->>V: Carga datos (tipos, marcas, modelos)
    V->>V: Inicializa cascada Tipo→Marca→Modelo
    
    U->>V: Selecciona Tipo
    V->>V: Filtra Marcas por Tipo seleccionado
    V->>U: Muestra Marcas filtradas
    
    U->>V: Selecciona Marca
    V->>V: Filtra Modelos por Marca seleccionada
    V->>U: Muestra Modelos filtrados
    
    U->>V: Completa formulario
    U->>V: Clic en "Solicitar Aprobación"
    V->>C: POST /solicitudes/items/solicitar
    C->>DB: Valida datos
    C->>DB: INSERT solicitud_items (estado: pendiente)
    DB-->>C: ID de solicitud creada
    C->>SSE: Emite evento 'solicitud_created'
    SSE-->>Admin: Notificación en tiempo real
    C-->>V: Respuesta: {success: true, solicitud_id}
    V->>U: Muestra mensaje "Solicitud enviada"
    
    Note over Admin: Admin revisa solicitud
    Admin->>C: GET /admin/dashboard
    C->>DB: SELECT solicitudes pendientes
    DB-->>C: Lista de solicitudes
    C-->>Admin: Renderiza dashboard con solicitudes
    
    Admin->>C: POST /admin/solicitudes/:id/aprobar
    C->>DB: UPDATE solicitud_items (estado: aprobada)
    DB-->>C: Confirmación
    C->>SSE: Emite evento 'decision_made' (aprobada)
    SSE-->>U: Notificación SSE
    C-->>Admin: Respuesta: {success: true}
    
    Note over U: Usuario recibe notificación
    U->>V: Ve notificación "Solicitud aprobada"
    V->>V: Habilita botón "Guardar Ítem"
    
    U->>V: Clic en "Guardar Ítem"
    V->>C: POST /solicitudes/items/guardar
    C->>DB: SELECT solicitudes aprobadas del usuario
    DB-->>C: Lista de solicitudes aprobadas
    C->>DB: INSERT inventario (con datos de solicitud)
    C->>DB: UPDATE solicitud_items (estado: finalizada)
    C->>DB: INSERT log_inventario
    DB-->>C: Confirmación
    C->>SSE: Emite evento 'inventario_updated'
    SSE-->>Admin: Actualización en tiempo real
    C-->>V: Respuesta: {success: true}
    V->>U: Muestra mensaje "Ítem guardado exitosamente"
```

## Flujo: Aprobar/Rechazar Solicitud (Admin)

```mermaid
sequenceDiagram
    participant Admin as Administrador
    participant V as Vista (Admin Dashboard)
    participant C as Controller (Admin)
    participant DB as Base de Datos
    participant SSE as Server-Sent Events
    participant U as Usuario
    
    Admin->>V: Accede a dashboard admin
    V->>C: GET /admin/dashboard
    C->>DB: SELECT solicitudes WHERE estado='pendiente'
    DB-->>C: Lista de solicitudes
    C-->>V: Renderiza dashboard
    V-->>Admin: Muestra solicitudes pendientes
    
    Admin->>V: Selecciona solicitud
    Admin->>V: Clic en "Aprobar"
    V->>C: POST /admin/solicitudes/:id/aprobar
    C->>DB: BEGIN TRANSACTION
    C->>DB: UPDATE solicitudes SET estado='aprobada', procesado_at=NOW()
    C->>DB: INSERT log_actividad (admin_id, accion)
    C->>DB: COMMIT
    DB-->>C: Confirmación
    C->>SSE: Emitir evento 'decision_made'
    SSE-->>U: Notificación en tiempo real
    SSE-->>Admin: Actualización en dashboard
    C-->>V: Respuesta: {success: true, estado: 'aprobada'}
    V-->>Admin: Muestra confirmación
    
    alt Rechazar
        Admin->>V: Clic en "Rechazar"
        V->>C: POST /admin/solicitudes/:id/rechazar
        Note over C: Datos incluyen: observaciones, motivo
        C->>DB: UPDATE solicitudes SET estado='rechazada', observaciones=?
        C->>SSE: Emitir evento 'decision_made' (rechazada)
        SSE-->>U: Modal de rechazo con observaciones
    end
```

## Flujo: Cascada Tipo→Marca→Modelo (Frontend)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant V as Vista (Dashboard)
    participant JS as JavaScript (Cascada)
    participant Server as Servidor (API)
    
    U->>V: Carga página "Agregar Ítem"
    V->>JS: DOMContentLoaded
    JS->>JS: Carga datos (tiposData, marcasData, modelosData)
    JS->>JS: Inicializa selects (siempre activos)
    
    U->>V: Selecciona Tipo del dropdown
    V->>JS: Event listener 'change' en select[name="tipo"]
    JS->>JS: actualizarMarcas()
    JS->>JS: Obtener tipoId = tipoSelect.value
    JS->>JS: Filtrar marcasData.filter(marca => {
        marca.tipos_ids.includes(tipoId) ||
        marca.tipo_id === tipoId ||
        marca.asociacion_id === tipoId
    })
    JS->>JS: Limpiar select[name="marca"]
    JS->>JS: Poblar select[name="marca"] con marcas filtradas
    V-->>U: Muestra Marcas disponibles
    
    U->>V: Selecciona Marca del dropdown
    V->>JS: Event listener 'change' en select[name="marca"]
    JS->>JS: actualizarModelos()
    JS->>JS: Obtener marcaId = marcaSelect.value
    JS->>JS: Filtrar modelosData.filter(modelo => {
        modelo.marca_id === marcaId ||
        modelo.asociacion_id === marcaId
    })
    JS->>JS: Limpiar select[name="modelo"]
    JS->>JS: Poblar select[name="modelo"] con modelos filtrados
    V-->>U: Muestra Modelos disponibles
```

## Flujo: Actualización en Tiempo Real (SSE)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant Browser as Navegador
    participant SSE as Server-Sent Events
    participant Server as Servidor
    participant DB as Base de Datos
    
    Browser->>SSE: GET /api/realtime/stream
    SSE-->>Browser: Abre conexión SSE (text/event-stream)
    
    loop Cada 30 segundos (Heartbeat)
        SSE-->>Browser: Event: heartbeat
        Browser->>Browser: Mantiene conexión viva
    end
    
    Note over Server: Admin aprueba solicitud
    Server->>DB: UPDATE solicitud (estado: aprobada)
    Server->>SSE: Emitir evento 'decision_made'
    SSE-->>Browser: Event: decision_made, Data: {decision: 'aprobada', solicitud_id}
    Browser->>Browser: AutoUpdateManager.handleUpdate()
    Browser->>Browser: Mostrar notificación "Solicitud Aprobada"
    Browser->>Browser: Activar botón "Guardar Ítem"
    
    Note over Server: Inventario actualizado
    Server->>DB: INSERT inventario
    Server->>SSE: Emitir evento 'inventario_updated'
    SSE-->>Browser: Event: inventario_updated
    Browser->>Browser: AutoUpdateManager.updateMetrics()
    Browser->>Browser: Actualizar contadores en dashboard
```

