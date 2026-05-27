# 📱 Sistema de Códigos QR Completos - Sistema SAP

## 🎯 **Descripción**

El sistema ahora genera códigos QR que contienen **toda la información del inventario** en formato JSON estructurado, no solo el número de inventario.

---

## 📋 **Información Incluida en el QR**

Cada código QR ahora contiene:

```json
{
  "numero_inventario": "ALM0001",
  "serial": "SN123456789",
  "tipo": "Laptop",
  "marca": "Dell",
  "modelo": "Latitude 5520",
  "fecha_generacion": "2025-01-18"
}
```

### **Campos del QR:**
- **`numero_inventario`**: Número único del inventario
- **`serial`**: Número de serie del equipo (si existe)
- **`tipo`**: Tipo de equipo (Laptop, Monitor, etc.)
- **`marca`**: Marca del equipo (Dell, HP, etc.)
- **`modelo`**: Modelo específico del equipo
- **`fecha_generacion`**: Fecha cuando se generó el QR

---

## 🔧 **Cómo Funciona**

### **1. Generación del QR**
1. Usuario selecciona elementos para imprimir etiquetas
2. Sistema extrae toda la información de cada elemento
3. Se crea un objeto JSON con todos los datos
4. Se genera el QR con el JSON como contenido
5. Se imprime la etiqueta con el QR completo

### **2. Estructura de Datos**
```javascript
function crearContenidoQR(elemento) {
  const datos = {
    numero_inventario: elemento.numero,
    serial: elemento.serial || 'N/A',
    tipo: elemento.tipo,
    marca: elemento.marca,
    modelo: elemento.modelo,
    fecha_generacion: new Date().toISOString().split('T')[0]
  };
  
  return JSON.stringify(datos, null, 0);
}
```

### **3. Decodificación del QR**
```javascript
function decodificarQR(contenidoQR) {
  try {
    const datos = JSON.parse(contenidoQR);
    return datos;
  } catch (error) {
    console.error("Error decodificando QR:", error);
    return null;
  }
}
```

---

## 📱 **Ventajas del Nuevo Sistema**

### **✅ Información Completa**
- **Antes:** Solo número de inventario
- **Ahora:** Toda la información del equipo

### **✅ Formato Estructurado**
- Datos en formato JSON estándar
- Fácil de procesar por aplicaciones
- Compatible con sistemas externos

### **✅ Trazabilidad**
- Fecha de generación del QR
- Información completa del equipo
- Fácil identificación sin acceso a base de datos

### **✅ Flexibilidad**
- Fácil agregar nuevos campos
- Formato extensible
- Compatible con diferentes tipos de equipos

---

## 🔍 **Ejemplo de Uso**

### **Escaneo Manual**
```javascript
// Contenido del QR escaneado
const qrContent = '{"numero_inventario":"ALM0001","serial":"SN123456789","tipo":"Laptop","marca":"Dell","modelo":"Latitude 5520","fecha_generacion":"2025-01-18"}';

// Decodificar
const datos = decodificarQR(qrContent);
console.log(datos);
// Output:
// {
//   numero_inventario: "ALM0001",
//   serial: "SN123456789", 
//   tipo: "Laptop",
//   marca: "Dell",
//   modelo: "Latitude 5520",
//   fecha_generacion: "2025-01-18"
// }
```

### **Integración con Apps**
```javascript
// Ejemplo para app móvil
function procesarQR(contenidoQR) {
  const datos = decodificarQR(contenidoQR);
  
  if (datos) {
    // Mostrar información completa
    mostrarInformacionEquipo(datos);
    
    // Buscar en base de datos
    buscarEnInventario(datos.numero_inventario);
    
    // Registrar escaneo
    registrarEscaneo(datos, new Date());
  }
}
```

---

## 🛠️ **Implementación Técnica**

### **Archivos Modificados:**
- **`views/admin/dashboard.ejs`**
  - Función `crearContenidoQR()` - Nueva
  - Función `decodificarQR()` - Nueva
  - Extracción de datos mejorada
  - Generación de QR con información completa

### **Funciones Principales:**

#### **1. Extracción de Datos**
```javascript
const elementos = Array.from(checkboxes).map(cb => {
  return { 
    numero: cb.value.trim(),
    serial: cb.getAttribute('data-serial') || '',
    tipo: cb.getAttribute('data-tipo') || '',
    marca: cb.getAttribute('data-marca') || '',
    modelo: cb.getAttribute('data-modelo') || ''
  };
});
```

#### **2. Generación de QR**
```javascript
const contenidoQR = crearContenidoQR(elemento);
const qrDataURL = await generarQRComoDataURL(contenidoQR, tamanoQR);
```

#### **3. Visualización en Etiqueta**
```html
<div class="info-inventario">
  ${elemento.tipo}<br>
  ${elemento.marca}<br>
  ${elemento.modelo}
  ${elemento.serial ? `<br>Serial: ${elemento.serial}` : ''}
</div>
```

---

## 📊 **Casos de Uso**

### **1. Inventario Físico**
- Escanear QR → Ver información completa
- Verificar serial sin acceso a sistema
- Confirmar tipo y modelo del equipo

### **2. Mantenimiento**
- Identificar equipo específico
- Verificar información técnica
- Registrar servicios por serial

### **3. Auditorías**
- Verificar información del equipo
- Confirmar ubicación correcta
- Validar datos del inventario

### **4. Integración Externa**
- Apps de inventario móvil
- Sistemas de gestión de activos
- Herramientas de auditoría

---

## 🔧 **Configuración**

### **Tamaños de QR Disponibles:**
- **Pequeña:** 45px (50x30mm)
- **Mediana:** 70px (70x50mm)  
- **Grande:** 90px (100x70mm)

### **Densidad de Información:**
- QR pequeño: Información básica
- QR mediano: Información completa
- QR grande: Información completa + legibilidad

---

## 🚀 **Próximas Mejoras Sugeridas**

### **Corto Plazo:**
1. **URL de Verificación:** Agregar URL al sistema para verificar información
2. **Hash de Seguridad:** Incluir hash para validar integridad
3. **Versión del QR:** Incluir versión para compatibilidad futura

### **Mediano Plazo:**
1. **App Móvil:** Aplicación para escanear y gestionar inventario
2. **API REST:** Endpoint para verificar información del QR
3. **Historial:** Tracking de escaneos y modificaciones

### **Largo Plazo:**
1. **QR Dinámico:** QR que se actualiza con información en tiempo real
2. **Integración IoT:** Conectar con sensores del equipo
3. **Blockchain:** Registrar cambios en blockchain

---

## 📞 **Soporte**

### **Debugging:**
```javascript
// Verificar contenido del QR
console.log("Contenido QR:", crearContenidoQR(elemento));

// Verificar decodificación
const datos = decodificarQR(contenidoQR);
console.log("Datos decodificados:", datos);
```

### **Problemas Comunes:**
1. **QR no se lee:** Verificar tamaño y calidad de impresión
2. **Datos incompletos:** Verificar que el serial esté en la base de datos
3. **Error de decodificación:** Verificar formato JSON válido

---

**Fecha de implementación:** 2025-01-18  
**Versión:** 2.0  
**Estado:** ✅ Implementado y Funcional
