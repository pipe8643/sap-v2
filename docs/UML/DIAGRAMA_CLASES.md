# Diagrama de Clases - SAP V2

## Descripción General
Este diagrama muestra las principales clases/entidades del sistema y sus relaciones.

```mermaid
classDiagram
    class Usuario {
        +int id
        +string username
        +string email
        +string password_hash
        +int rol_id
        +int comision_id
        +int sucursal_id
        +boolean acepto_politicas
        +login()
        +logout()
        +verificarCredenciales()
    }
    
    class Rol {
        +int id
        +string nombre
        +getRol()
    }
    
    class Comision {
        +int id
        +string nombre
        +getComision()
    }
    
    class Sucursal {
        +int id
        +string nombre
        +getSucursal()
    }
    
    class Inventario {
        +int id
        +string numero_inventario
        +int tipo_id
        +int marca_id
        +int modelo_id
        +string serial
        +int cantidad
        +int responsable_id
        +crear()
        +actualizar()
        +eliminar()
        +listar()
    }
    
    class Tipo {
        +int id
        +string nombre
        +int comision_id
        +listar()
        +crear()
        +actualizar()
        +eliminar()
    }
    
    class Marca {
        +int id
        +string nombre
        +string tipos_ids
        +int tipo_id
        +int asociacion_id
        +filtrarPorTipo()
        +listar()
        +crear()
    }
    
    class Modelo {
        +int id
        +string nombre
        +int marca_id
        +int asociacion_id
        +filtrarPorMarca()
        +listar()
        +crear()
    }
    
    class Responsable {
        +int id
        +string nombre
        +int sucursal_id
        +listar()
        +crear()
    }
    
    class Solicitud {
        +int id
        +int user_id
        +string numero_inventario
        +string estado
        +int tipo_id
        +int marca_id
        +int modelo_id
        +string serial
        +int cantidad
        +int responsable_id
        +string observaciones
        +datetime created_at
        +datetime procesado_at
        +crear()
        +aprobar()
        +rechazar()
        +listar()
    }
    
    class SolicitudItem {
        +int id
        +int solicitud_id
        +string numero_inventario
        +int tipo_id
        +int marca_id
        +int modelo_id
        +string serial
        +int cantidad
        +crear()
        +guardarAInventario()
    }
    
    class Evidencia {
        +int id
        +int solicitud_id
        +string archivo_path
        +string tipo
        +subir()
        +listar()
    }
    
    class LogInventario {
        +int id
        +int inventario_id
        +string accion
        +json datos_anteriores
        +json datos_nuevos
        +int user_id
        +datetime fecha
        +registrar()
        +listar()
    }
    
    class AutoUpdateManager {
        +EventSource eventSource
        +boolean isConnected
        +connect()
        +disconnect()
        +handleUpdate()
        +showNotification()
        +updateConnectionStatus()
    }
    
    class DashboardController {
        +renderDashboard()
        +obtenerMetricas()
        +listarInventario()
        +listarSolicitudes()
    }
    
    class CatalogosController {
        +listar()
        +crear()
        +actualizar()
        +eliminar()
        +obtenerAsociaciones()
    }
    
    class SolicitudesController {
        +crearSolicitud()
        +aprobarSolicitud()
        +rechazarSolicitud()
        +listarAprobadas()
        +guardarItem()
    }
    
    Usuario "1" --> "*" Solicitud : crea
    Usuario "1" --> "1" Rol : tiene
    Usuario "1" --> "1" Comision : pertenece
    Usuario "1" --> "1" Sucursal : pertenece
    
    Inventario "1" --> "1" Tipo : tiene
    Inventario "1" --> "1" Marca : tiene
    Inventario "1" --> "1" Modelo : tiene
    Inventario "1" --> "1" Responsable : tiene
    
    Marca "1" --> "*" Modelo : contiene
    Tipo "1" --> "*" Marca : contiene
    
    Solicitud "1" --> "1" SolicitudItem : contiene
    Solicitud "1" --> "*" Evidencia : tiene
    
    SolicitudItem "*" --> "1" Inventario : genera
    
    Inventario "1" --> "*" LogInventario : genera
```

## Relaciones Clave

### Relación Usuario - Solicitud
- **Tipo**: Uno a Muchos
- **Cardinalidad**: 1 usuario puede crear muchas solicitudes
- **Descripción**: Un usuario puede crear múltiples solicitudes de ítems

### Relación Tipo - Marca - Modelo
- **Tipo**: Jerarquía de cascada
- **Cardinalidad**: 1 Tipo → N Marcas → N Modelos
- **Descripción**: Las marcas están asociadas a tipos, y los modelos a marcas
- **Implementación**: Filtrado dinámico en frontend

### Relación Solicitud - Inventario
- **Tipo**: Transformación
- **Cardinalidad**: 1 Solicitud aprobada → 1 Inventario
- **Descripción**: Cuando una solicitud es aprobada y guardada, se crea un registro en inventario

## Métodos Principales

### Inventario
- `crear(datos)`: Crea nuevo registro en inventario
- `actualizar(id, datos)`: Actualiza registro existente
- `eliminar(id)`: Marca registro como eliminado (soft delete)
- `listar(filtros)`: Lista registros con paginación

### Solicitud
- `crear(datos, user_id)`: Crea nueva solicitud en estado "pendiente"
- `aprobar(id, admin_id)`: Cambia estado a "aprobada"
- `rechazar(id, admin_id, motivo)`: Cambia estado a "rechazada"
- `listarAprobadas(user_id)`: Lista solicitudes aprobadas para un usuario

### CatalogosController
- `obtenerAsociaciones(tabla)`: Obtiene datos relacionados para cascada
- `crear(tabla, datos)`: Crea nuevo registro en catálogo
- `actualizar(tabla, id, datos)`: Actualiza registro de catálogo

