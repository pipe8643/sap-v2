# Diagrama de Casos de Uso - SAP V2

## Descripción General
Este diagrama muestra los casos de uso principales del sistema de gestión de inventario.

```mermaid
graph TB
    Usuario[Usuario del Sistema]
    Admin[Administrador]
    Presidente[Presidente/Coordinador]
    
    subgraph "Autenticación"
        UC1[Login]
        UC2[Logout]
        UC3[Aceptar Políticas]
    end
    
    subgraph "Gestión de Inventario"
        UC4[Ver Inventario Actual]
        UC5[Agregar Nuevo Ítem]
        UC6[Eliminar Ítem]
        UC7[Editar Ítem]
    end
    
    subgraph "Solicitudes"
        UC8[Solicitar Aprobación]
        UC9[Ver Histórico de Solicitudes]
        UC10[Aprobar Solicitud]
        UC11[Rechazar Solicitud]
        UC12[Guardar Ítem Aprobado]
    end
    
    subgraph "Catálogos"
        UC13[Gestionar Tipos]
        UC14[Gestionar Marcas]
        UC15[Gestionar Modelos]
        UC16[Gestionar Responsables]
    end
    
    subgraph "Administración"
        UC17[Gestionar Usuarios]
        UC18[Ver Logs del Sistema]
        UC19[Gestionar Solicitudes]
        UC20[Exportar Reportes]
    end
    
    subgraph "Evidencias"
        UC21[Subir Evidencia]
        UC22[Ver Evidencias]
    end
    
    subgraph "Tiempo Real"
        UC23[Recibir Notificaciones SSE]
        UC24[Actualizaciones Automáticas]
    end
    
    Usuario --> UC1
    Usuario --> UC2
    Usuario --> UC4
    Usuario --> UC5
    Usuario --> UC6
    Usuario --> UC8
    Usuario --> UC9
    Usuario --> UC12
    Usuario --> UC21
    Usuario --> UC22
    Usuario --> UC23
    Usuario --> UC24
    
    Presidente --> UC1
    Presidente --> UC2
    Presidente --> UC3
    Presidente --> UC4
    Presidente --> UC5
    Presidente --> UC6
    Presidente --> UC8
    Presidente --> UC9
    Presidente --> UC12
    Presidente --> UC21
    Presidente --> UC23
    Presidente --> UC24
    
    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4
    Admin --> UC7
    Admin --> UC10
    Admin --> UC11
    Admin --> UC13
    Admin --> UC14
    Admin --> UC15
    Admin --> UC16
    Admin --> UC17
    Admin --> UC18
    Admin --> UC19
    Admin --> UC20
    
    style UC1 fill:#e1f5ff
    style UC10 fill:#c8e6c9
    style UC11 fill:#ffcdd2
    style UC17 fill:#fff9c4
```

## Casos de Uso Detallados

### UC-01: Login
**Actor**: Usuario, Administrador, Presidente  
**Precondición**: Usuario tiene credenciales válidas  
**Flujo Principal**:
1. Usuario ingresa username y password
2. Sistema valida credenciales
3. Sistema crea sesión
4. Sistema redirige según rol

**Flujos Alternativos**:
- 3a. Credenciales inválidas → Mensaje de error
- 3b. Usuario no aceptó políticas → Redirige a /politicas

### UC-05: Agregar Nuevo Ítem
**Actor**: Usuario, Presidente  
**Precondición**: Usuario autenticado, tipo/marca/modelo disponibles  
**Flujo Principal**:
1. Usuario accede a pestaña "Agregar Ítem"
2. Sistema carga cascada Tipo→Marca→Modelo
3. Usuario selecciona Tipo → Sistema filtra Marcas
4. Usuario selecciona Marca → Sistema filtra Modelos
5. Usuario completa formulario
6. Usuario envía solicitud de aprobación
7. Sistema crea solicitud en estado "pendiente"
8. Sistema notifica vía SSE

### UC-10: Aprobar Solicitud
**Actor**: Administrador  
**Precondición**: Solicitud existe en estado "pendiente"  
**Flujo Principal**:
1. Admin accede a dashboard
2. Admin ve lista de solicitudes pendientes
3. Admin revisa detalles
4. Admin aprueba solicitud
5. Sistema actualiza estado a "aprobada"
6. Sistema notifica al usuario vía SSE
7. Sistema habilita botón "Guardar Ítem" para usuario

### UC-12: Guardar Ítem Aprobado
**Actor**: Usuario, Presidente  
**Precondición**: Solicitud está en estado "aprobada"  
**Flujo Principal**:
1. Usuario ve notificación de aprobación
2. Usuario accede a dashboard
3. Usuario hace clic en "Guardar Ítem"
4. Sistema valida que existe solicitud aprobada
5. Sistema crea registro en inventario
6. Sistema actualiza estado de solicitud a "finalizada"
7. Sistema actualiza métricas

