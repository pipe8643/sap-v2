/**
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
    alert(`${title}: ${message}`);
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
      resolve(confirm(`${title}: ${text}`));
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
    const field = form.querySelector(`[name="${fieldName}"]`);
    if (!field || !field.value.trim()) {
      errors.push(`El campo ${fieldName} es requerido`);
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
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    
    return await response.text();
  } catch (error) {
    console.error('Error en petición:', error);
    showNotification('Error', `Error de conexión: ${error.message}`, 'error');
    throw error;
  }
}

/**
 * Actualizar tabla dinámicamente
 */
function updateTable(tableId, data, createRowFunction) {
  const tbody = document.querySelector(`#${tableId} tbody`);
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
