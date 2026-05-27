/**
 * Script de Limpieza y Optimización de Código
 * Identifica y elimina código duplicado, optimiza estructura
 */

const fs = require('fs');
const path = require('path');

// =======================
// ANÁLISIS DE CÓDIGO DUPLICADO
// =======================

class CodeAnalyzer {
  constructor() {
    this.duplicates = [];
    this.suggestions = [];
  }

  /**
   * Analizar archivos EJS para duplicaciones
   */
  analyzeEJSFiles() {
    const viewsDir = path.join(__dirname, '../views');
    const files = this.getFilesRecursively(viewsDir, '.ejs');
    
    const patterns = {
      'Bootstrap CSS': /bootstrap@5\.3\.2\/dist\/css\/bootstrap\.min\.css/g,
      'Bootstrap JS': /bootstrap@5\.3\.2\/dist\/js\/bootstrap\.bundle\.min\.js/g,
      'FontAwesome': /@fortawesome\/fontawesome-free@6\.4\.0\/css\/all\.min\.css/g,
      'Chart.js': /chart\.js/g,
      'SweetAlert2': /sweetalert2@11/g,
      'QR Code': /qrcode\.min\.js/g
    };

    files.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      
      Object.entries(patterns).forEach(([name, pattern]) => {
        const matches = content.match(pattern);
        if (matches) {
          this.duplicates.push({
            type: 'external_library',
            library: name,
            file: file,
            count: matches.length
          });
        }
      });
    });

    return this.duplicates;
  }

  /**
   * Analizar funciones duplicadas en JavaScript
   */
  analyzeJSFiles() {
    const jsDir = path.join(__dirname, '../public/js');
    const files = this.getFilesRecursively(jsDir, '.js');
    
    const functions = new Map();
    
    files.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      
      // Buscar definiciones de funciones
      const functionMatches = content.match(/function\s+(\w+)\s*\(/g);
      if (functionMatches) {
        functionMatches.forEach(match => {
          const funcName = match.match(/function\s+(\w+)/)[1];
          if (!functions.has(funcName)) {
            functions.set(funcName, []);
          }
          functions.get(funcName).push(file);
        });
      }
    });

    // Identificar funciones duplicadas
    functions.forEach((files, funcName) => {
      if (files.length > 1) {
        this.duplicates.push({
          type: 'duplicate_function',
          function: funcName,
          files: files
        });
      }
    });

    return this.duplicates;
  }

  /**
   * Generar reporte de optimizaciones
   */
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      duplicates: this.duplicates,
      suggestions: this.generateSuggestions(),
      summary: {
        totalDuplicates: this.duplicates.length,
        externalLibraries: this.duplicates.filter(d => d.type === 'external_library').length,
        duplicateFunctions: this.duplicates.filter(d => d.type === 'duplicate_function').length
      }
    };

    return report;
  }

  /**
   * Generar sugerencias de optimización
   */
  generateSuggestions() {
    const suggestions = [];

    // Sugerencia 1: Centralizar librerías externas
    const externalLibs = this.duplicates.filter(d => d.type === 'external_library');
    if (externalLibs.length > 0) {
      suggestions.push({
        type: 'centralize_libraries',
        priority: 'high',
        description: 'Centralizar librerías externas en un layout base',
        files: externalLibs.map(d => d.file),
        solution: 'Crear views/layouts/base.ejs con todas las librerías'
      });
    }

    // Sugerencia 2: Crear funciones comunes
    const duplicateFuncs = this.duplicates.filter(d => d.type === 'duplicate_function');
    if (duplicateFuncs.length > 0) {
      suggestions.push({
        type: 'create_common_functions',
        priority: 'medium',
        description: 'Crear archivo de funciones comunes',
        functions: duplicateFuncs.map(d => d.function),
        solution: 'Crear public/js/common-functions.js'
      });
    }

    return suggestions;
  }

  /**
   * Obtener archivos recursivamente
   */
  getFilesRecursively(dir, extension) {
    let files = [];
    
    try {
      const items = fs.readdirSync(dir);
      
      items.forEach(item => {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          files = files.concat(this.getFilesRecursively(fullPath, extension));
        } else if (item.endsWith(extension)) {
          files.push(fullPath);
        }
      });
    } catch (error) {
      console.error(`Error leyendo directorio ${dir}:`, error);
    }
    
    return files;
  }
}

// =======================
// OPTIMIZADOR DE ARCHIVOS
// =======================

class FileOptimizer {
  constructor() {
    this.changes = [];
  }

  /**
   * Crear layout base unificado
   */
  createBaseLayout() {
    const baseLayout = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= title || 'Sistema SAP' %></title>
  
  <!-- Librerías externas centralizadas -->
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
  <link href="/css/unified-styles.css" rel="stylesheet">
  
  <!-- Estilos específicos de página -->
  <%- typeof styles !== 'undefined' ? styles : '' %>
</head>
<body class="bg-light" data-user-id="<%= typeof user !== 'undefined' ? user.id : '' %>">
  <!-- Contenido de la página -->
  <%- body %>
  
  <!-- Scripts centralizados -->
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
  <script src="/js/qrcode.min.js"></script>
  <script src="/js/common-functions.js"></script>
  <script src="/js/auto-update-manager.js"></script>
  
  <!-- Scripts específicos de página -->
  <%- typeof scripts !== 'undefined' ? scripts : '' %>
</body>
</html>`;

    const layoutPath = path.join(__dirname, '../views/layouts/base.ejs');
    
    try {
      fs.writeFileSync(layoutPath, baseLayout);
      this.changes.push({
        type: 'create',
        file: layoutPath,
        description: 'Layout base creado'
      });
      console.log('✅ Layout base creado:', layoutPath);
    } catch (error) {
      console.error('❌ Error creando layout base:', error);
    }
  }

  /**
   * Crear archivo de funciones comunes
   */
  createCommonFunctions() {
    const commonFunctions = `/**
 * Funciones Comunes del Sistema SAP
 * Centraliza funciones utilizadas en múltiples archivos
 */

// =======================
// UTILIDADES GENERALES
// =======================

/**
 * Formatear fecha a string local
 */
function formatDate(date, options = {}) {
  const defaultOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  };
  
  return new Date(date).toLocaleString('es-ES', { ...defaultOptions, ...options });
}

/**
 * Mostrar notificación con SweetAlert2
 */
function showNotification(title, message, type = 'info', timer = 5000) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      title: title,
      text: message,
      icon: type,
      timer: timer,
      showConfirmButton: false,
      toast: true,
      position: 'top-end'
    });
  } else {
    alert(\`\${title}: \${message}\`);
  }
}

/**
 * Confirmar acción con SweetAlert2
 */
function confirmAction(title, text, confirmText = 'Sí', cancelText = 'No') {
  return new Promise((resolve) => {
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        title: title,
        text: text,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33'
      }).then((result) => {
        resolve(result.isConfirmed);
      });
    } else {
      resolve(confirm(\`\${title}: \${text}\`));
    }
  });
}

/**
 * Validar formulario
 */
function validateForm(formId, requiredFields = []) {
  const form = document.getElementById(formId);
  if (!form) return false;

  const errors = [];
  
  requiredFields.forEach(fieldName => {
    const field = form.querySelector(\`[name="\${fieldName}"]\`);
    if (!field || !field.value.trim()) {
      errors.push(\`El campo \${fieldName} es requerido\`);
    }
  });

  if (errors.length > 0) {
    showNotification('Error de validación', errors.join(', '), 'error');
    return false;
  }

  return true;
}

/**
 * Limpiar formulario
 */
function clearForm(formId) {
  const form = document.getElementById(formId);
  if (form) {
    form.reset();
    
    // Limpiar clases de validación
    form.querySelectorAll('.is-invalid').forEach(field => {
      field.classList.remove('is-invalid');
    });
    
    form.querySelectorAll('.is-valid').forEach(field => {
      field.classList.remove('is-valid');
    });
  }
}

/**
 * Hacer petición AJAX con manejo de errores
 */
async function makeRequest(url, options = {}) {
  const defaultOptions = {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    },
    credentials: 'same-origin'
  };

  try {
    const response = await fetch(url, { ...defaultOptions, ...options });
    
    if (!response.ok) {
      throw new Error(\`HTTP \${response.status}: \${response.statusText}\`);
    }
    
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    
    return await response.text();
  } catch (error) {
    console.error('Error en petición:', error);
    showNotification('Error', \`Error de conexión: \${error.message}\`, 'error');
    throw error;
  }
}

/**
 * Actualizar tabla dinámicamente
 */
function updateTable(tableId, data, createRowFunction) {
  const tbody = document.querySelector(\`#\${tableId} tbody\`);
  if (!tbody) return;

  // Limpiar tabla
  tbody.innerHTML = '';
  
  // Agregar nuevos datos
  if (data && data.length > 0) {
    data.forEach(item => {
      const row = createRowFunction(item);
      tbody.appendChild(row);
    });
  } else {
    tbody.innerHTML = '<tr><td colspan="100%" class="text-center text-muted">No hay datos disponibles</td></tr>';
  }
}

/**
 * Mostrar/ocultar loading spinner
 */
function toggleLoading(elementId, show = true) {
  const element = document.getElementById(elementId);
  if (!element) return;

  if (show) {
    element.innerHTML = '<div class="loading-spinner"></div>';
    element.disabled = true;
  } else {
    element.innerHTML = element.dataset.originalText || 'Cargar';
    element.disabled = false;
  }
}

/**
 * Copiar texto al portapapeles
 */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showNotification('Copiado', 'Texto copiado al portapapeles', 'success', 2000);
  } catch (error) {
    console.error('Error copiando texto:', error);
    showNotification('Error', 'No se pudo copiar el texto', 'error');
  }
}

/**
 * Generar ID único
 */
function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

/**
 * Debounce para funciones
 */
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Throttle para funciones
 */
function throttle(func, limit) {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

// =======================
// EXPORTAR FUNCIONES GLOBALES
// =======================

// Hacer funciones disponibles globalmente
window.formatDate = formatDate;
window.showNotification = showNotification;
window.confirmAction = confirmAction;
window.validateForm = validateForm;
window.clearForm = clearForm;
window.makeRequest = makeRequest;
window.updateTable = updateTable;
window.toggleLoading = toggleLoading;
window.copyToClipboard = copyToClipboard;
window.generateId = generateId;
window.debounce = debounce;
window.throttle = throttle;

console.log('✅ Funciones comunes cargadas');
`;

    const functionsPath = path.join(__dirname, '../public/js/common-functions.js');
    
    try {
      fs.writeFileSync(functionsPath, commonFunctions);
      this.changes.push({
        type: 'create',
        file: functionsPath,
        description: 'Funciones comunes creadas'
      });
      console.log('✅ Funciones comunes creadas:', functionsPath);
    } catch (error) {
      console.error('❌ Error creando funciones comunes:', error);
    }
  }

  /**
   * Generar reporte de cambios
   */
  getChangesReport() {
    return {
      timestamp: new Date().toISOString(),
      totalChanges: this.changes.length,
      changes: this.changes
    };
  }
}

// =======================
// EJECUTAR ANÁLISIS Y OPTIMIZACIÓN
// =======================

function runOptimization() {
  console.log('🚀 Iniciando análisis y optimización de código...');
  
  // Analizar código
  const analyzer = new CodeAnalyzer();
  analyzer.analyzeEJSFiles();
  analyzer.analyzeJSFiles();
  
  const report = analyzer.generateReport();
  
  console.log('📊 Reporte de análisis:');
  console.log('- Duplicados encontrados:', report.summary.totalDuplicates);
  console.log('- Librerías externas:', report.summary.externalLibraries);
  console.log('- Funciones duplicadas:', report.summary.duplicateFunctions);
  
  // Aplicar optimizaciones
  const optimizer = new FileOptimizer();
  optimizer.createBaseLayout();
  optimizer.createCommonFunctions();
  
  const changesReport = optimizer.getChangesReport();
  
  console.log('✅ Optimizaciones aplicadas:');
  console.log('- Archivos creados:', changesReport.totalChanges);
  
  // Guardar reportes
  const reportsDir = path.join(__dirname, '../reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir);
  }
  
  fs.writeFileSync(
    path.join(reportsDir, 'optimization-report.json'),
    JSON.stringify({ analysis: report, changes: changesReport }, null, 2)
  );
  
  console.log('📄 Reportes guardados en:', reportsDir);
  console.log('🎉 Optimización completada');
}

// Ejecutar si se llama directamente
if (require.main === module) {
  runOptimization();
}

module.exports = {
  CodeAnalyzer,
  FileOptimizer,
  runOptimization
};
