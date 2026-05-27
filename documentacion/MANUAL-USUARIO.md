# Manual de Usuario - Sistema SAP de Inventario

## Índice
1. [Acceso al Sistema](#acceso-al-sistema)
2. [Manual para Administradores](#manual-para-administradores)
3. [Manual para Presidentes de Comisión](#manual-para-presidentes-de-comisión)
4. [Funcionalidades Comunes](#funcionalidades-comunes)
5. [Solución de Problemas](#solución-de-problemas)

---

## Acceso al Sistema

### URL de Acceso
- **Producción**: `https://tu-dominio.com`
- **Desarrollo**: `http://localhost:3000`

### Credenciales Iniciales
- **Usuario**: `admin`
- **Contraseña**: `admin123` (cambiar en primer acceso)

---

## Manual para Administradores

### 1. Dashboard Principal

#### 1.1 Métricas Rápidas
El dashboard muestra:
- **Total de Usuarios**: Número total de usuarios registrados
- **Solicitudes Pendientes**: Solicitudes que requieren aprobación
- **Ítems Eliminados**: Elementos dados de baja del inventario
- **Comisiones Activas**: Número de comisiones en el sistema

#### 1.2 Gestión de Usuarios

**Ver Usuarios:**
1. En el tab "Usuarios" del dashboard
2. Se muestra tabla con: ID, Usuario, Email, Rol, Comisión, Sucursal
3. Opciones disponibles: Editar (✏️) y Eliminar (🗑️)

**Crear Usuario:**
1. Clic en botón "➕ Crear usuario"
2. Completar formulario:
   - Usuario
   - Email
   - Contraseña
   - Rol (Administrador/Presidente)
   - Comisión
   - Sucursal
3. Guardar

**Editar Usuario:**
1. Clic en botón ✏️ del usuario deseado
2. Modificar campos necesarios
3. Guardar cambios

**Eliminar Usuario:**
1. Clic en botón 🗑️ del usuario deseado
2. Confirmar eliminación

#### 1.3 Gestión de Solicitudes

**Ver Solicitudes:**
1. Tab "Solicitudes" en el dashboard
2. Información mostrada: ID, Usuario, Comisión, Fecha, Estado

**Aprobar Solicitud:**
1. Localizar solicitud con estado "pendiente"
2. Clic en botón ✔️ (verde)
3. La solicitud cambia a "aprobado"

**Rechazar Solicitud:**
1. Localizar solicitud con estado "pendiente"
2. Clic en botón ✖️ (rojo)
3. La solicitud cambia a "rechazado"

#### 1.4 Gestión de Inventarios

**Ver Inventarios por Comisión:**
1. Tab "Inventarios" en el dashboard
2. Sub-tabs disponibles:
   - Almacén
   - Comunicaciones
   - Intendencia
   - Sanidad
   - Transportes

**Funciones por Tabla:**
- **Exportar a Excel**: Botón "📤 Exportar a Excel"
- **Imprimir Etiquetas**: Botón "🏷️ Imprimir Etiquetas"
- **Editar Ítem**: Botón ✏️
- **Traspasar Ítem**: Botón 🔄

**Traspasar Ítem:**
1. Clic en botón 🔄 del ítem
2. Seleccionar nueva sucursal
3. Seleccionar nuevo responsable
4. Confirmar traspaso

#### 1.5 Gestión de Catálogos

**Acceder a Catálogos:**
1. Clic en botón "📋 Catálogos"
2. Opciones disponibles:
   - Tipos
   - Marcas
   - Modelos
   - Responsables

**Gestionar Catálogo:**
1. Seleccionar tipo de catálogo
2. Ver lista de elementos
3. Agregar nuevo elemento
4. Editar elemento existente
5. Eliminar elemento (si no está en uso)

#### 1.6 Métricas y Reportes

**Ver Gráficos:**
1. Tab "Métricas" en el dashboard
2. Gráficos disponibles:
   - Ítems por Tipo (gráfico circular)
   - Ítems por Marca (gráfico de barras)
   - Ítems por Modelo (gráfico de barras)

**Filtrar Datos:**
1. Usar filtros disponibles:
   - Sucursal
   - Comisión
   - Tipo
2. Clic en "🔍 Filtrar"
3. Clic en "🧹 Limpiar" para resetear

#### 1.7 Logs del Sistema

**Logs de Acceso:**
1. Clic en "➕ Logs Acceso"
2. Ver historial de accesos de usuarios
3. Información: Usuario, IP, Fecha, Acción

**Logs de Inventario:**
1. Clic en "➕ Logs Inventario"
2. Ver historial de cambios en inventario
3. Información: Usuario, Acción, Fecha, Detalles

---

## Manual para Presidentes de Comisión

### 1. Dashboard de Comisión

#### 1.1 Vista General
- Muestra inventario de la comisión específica
- Métricas de solicitudes
- Acceso rápido a funciones principales

#### 1.2 Gestión de Inventario

**Ver Inventario:**
1. Tabla principal muestra:
   - Número de inventario
   - Tipo, Marca, Modelo
   - Serial
   - Cantidad
   - Responsable
   - Sucursal

**Agregar Nuevo Ítem:**
1. Clic en "➕ Agregar Ítem"
2. Completar formulario:
   - Tipo (seleccionar de lista)
   - Marca (seleccionar de lista)
   - Modelo (seleccionar de lista)
   - Serial
   - Cantidad
   - Responsable (seleccionar de lista)
3. Guardar

**Editar Ítem:**
1. Clic en botón ✏️ del ítem
2. Modificar campos necesarios
3. Guardar cambios

**Eliminar Ítem:**
1. Clic en botón 🗑️ del ítem
2. Confirmar eliminación
3. El ítem se marca como inactivo

#### 1.3 Gestión de Solicitudes

**Crear Solicitud:**
1. Clic en "➕ Nueva Solicitud"
2. Seleccionar ítem a solicitar
3. Adjuntar documentos requeridos
4. Enviar solicitud

**Ver Estado de Solicitudes:**
1. Tab "Mis Solicitudes"
2. Estados posibles:
   - Pendiente
   - Aprobado
   - Rechazado

**Descargar Documentos:**
1. Clic en enlace del documento
2. Se descarga automáticamente

#### 1.4 Generación de Códigos QR

**Generar QR para Ítem:**
1. Seleccionar ítem del inventario
2. Clic en "📱 Generar QR"
3. El código QR se genera automáticamente
4. Opciones: Imprimir, Descargar

**Imprimir Etiquetas:**
1. Seleccionar ítems a imprimir
2. Elegir tamaño de etiqueta
3. Configurar formato de QR
4. Imprimir

---

## Funcionalidades Comunes

### 1. Perfil de Usuario

**Cambiar Contraseña:**
1. Clic en nombre de usuario (esquina superior)
2. Seleccionar "Cambiar Contraseña"
3. Ingresar contraseña actual
4. Ingresar nueva contraseña
5. Confirmar nueva contraseña
6. Guardar

**Configurar MFA (Autenticación de Dos Factores):**
1. Acceder a configuración de perfil
2. Activar MFA
3. Escanear código QR con app autenticadora
4. Ingresar código de verificación
5. Confirmar activación

### 2. Búsqueda y Filtros

**Buscar en Inventario:**
1. Usar campo de búsqueda
2. Filtrar por:
   - Tipo
   - Marca
   - Modelo
   - Serial
   - Responsable

**Exportar Datos:**
1. Aplicar filtros deseados
2. Clic en "Exportar a Excel"
3. Archivo se descarga automáticamente

### 3. Navegación

**Menú Principal:**
- Dashboard: Vista principal
- Inventario: Gestión de ítems
- Solicitudes: Gestión de solicitudes
- Reportes: Generación de reportes
- Configuración: Ajustes del sistema

**Breadcrumbs:**
- Muestra ubicación actual
- Permite navegación rápida

---

## Solución de Problemas

### 1. Problemas de Acceso

**Error: "Usuario o contraseña incorrectos"**
- Verificar credenciales
- Contactar administrador para reset de contraseña

**Error: "Sesión expirada"**
- Cerrar sesión y volver a iniciar
- Verificar configuración de sesión

### 2. Problemas de Funcionalidad

**Error al cargar inventario:**
- Verificar conexión a internet
- Refrescar página
- Contactar soporte técnico

**Error al generar reportes:**
- Verificar permisos de usuario
- Intentar con filtros diferentes
- Contactar administrador

**Error al subir archivos:**
- Verificar tamaño del archivo (máximo 10MB)
- Verificar formato permitido (PDF, imágenes)
- Verificar permisos de escritura

### 3. Problemas de Rendimiento

**Página carga lenta:**
- Verificar conexión a internet
- Limpiar caché del navegador
- Cerrar pestañas innecesarias

**Error de timeout:**
- Intentar operación nuevamente
- Reducir cantidad de datos a procesar
- Contactar soporte técnico

### 4. Contacto de Soporte

**Para Administradores:**
- Email: admin@tu-dominio.com
- Teléfono: +1-XXX-XXX-XXXX
- Horario: Lunes a Viernes, 8:00 AM - 6:00 PM

**Para Presidentes:**
- Contactar administrador del sistema
- Usar sistema de tickets interno
- Revisar documentación disponible

---

## Glosario de Términos

- **Ítem**: Elemento del inventario (computadora, impresora, etc.)
- **Comisión**: Área o departamento (Almacén, Comunicaciones, etc.)
- **Sucursal**: Ubicación física del ítem
- **Responsable**: Persona encargada del ítem
- **QR**: Código de respuesta rápida para identificación
- **MFA**: Autenticación de dos factores
- **Dashboard**: Panel principal de control
- **Traspaso**: Cambio de ubicación o responsable de un ítem

---

## Actualizaciones y Mejoras

El sistema se actualiza regularmente. Las mejoras incluyen:
- Nuevas funcionalidades
- Corrección de errores
- Mejoras de seguridad
- Optimización de rendimiento

Para estar informado sobre actualizaciones:
1. Revisar notificaciones en el dashboard
2. Consultar con el administrador
3. Revisar documentación actualizada

---

*Última actualización: [Fecha actual]*
*Versión del manual: 1.0*


