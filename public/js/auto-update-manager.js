/**
 * Sistema de Actualizaciones Automáticas Mejorado
 * Reemplaza el polling básico con Server-Sent Events y actualizaciones inteligentes
 */

class AutoUpdateManager {
  constructor() {
    this.eventSource = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // 1 segundo inicial
    this.lastUpdate = Date.now();
    this.updateCallbacks = new Map();
    this.isUserActive = true;
    
    // Detectar si el usuario está activo
    this.setupActivityDetection();
    
    // Configurar eventos de página
    this.setupPageEvents();
  }

  // Detectar actividad del usuario
  setupActivityDetection() {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    
    events.forEach(event => {
      document.addEventListener(event, () => {
        this.isUserActive = true;
        this.lastActivity = Date.now();
      }, { passive: true });
    });

    // Verificar inactividad cada 30 segundos
    setInterval(() => {
      const now = Date.now();
      this.isUserActive = (now - this.lastActivity) < 30000; // 30 segundos
    }, 30000);
  }

  // Configurar eventos de página
  setupPageEvents() {
    // Reconectar cuando la página vuelve a ser visible
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !this.isConnected) {
        this.connect();
      } else if (document.hidden && this.isConnected) {
        this.disconnect();
      }
    });

    // Reconectar cuando la conexión se restablece
    window.addEventListener('online', () => {
      if (!this.isConnected) {
        this.connect();
      }
    });

    window.addEventListener('offline', () => {
      this.disconnect();
    });
  }

  // Conectar a Server-Sent Events
  connect() {
    if (this.isConnected || !this.isUserActive) return;

    try {
      this.eventSource = new EventSource('/api/realtime/stream');
      
      this.eventSource.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        this.updateConnectionStatus('connected');
      };

      this.eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleUpdate(data);
        } catch (error) {
          console.error('Error procesando mensaje SSE:', error);
        }
      };

      this.eventSource.onerror = (error) => {
        console.error('❌ Error en conexión SSE:', error);
        this.isConnected = false;
        this.updateConnectionStatus('error');
        this.scheduleReconnect();
      };

    } catch (error) {
      console.error('Error creando conexión SSE:', error);
      this.scheduleReconnect();
    }
  }

  // Desconectar SSE
  disconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.isConnected = false;
    this.updateConnectionStatus('disconnected');
  }

  // Programar reconexión
  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.updateConnectionStatus('failed');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    setTimeout(() => {
      if (this.isUserActive && !this.isConnected) {
        this.connect();
      }
    }, delay);
  }

  // Manejar actualizaciones recibidas
  handleUpdate(data) {
    const { event, data: eventData, timestamp } = data;
    
    // Ignorar eventos antiguos
    if (timestamp < this.lastUpdate) return;
    this.lastUpdate = timestamp;

    switch (event) {
      case 'solicitud_updated':
        this.handleSolicitudUpdate(eventData);
        break;
      case 'inventario_updated':
        this.handleInventarioUpdate(eventData);
        break;
      case 'decision_made':
        this.handleDecisionUpdate(eventData);
        break;
      case 'heartbeat':
        // Solo actualizar estado de conexión
        break;
      case 'connected':
        // Conectado al servidor de tiempo real
        break;
      default:
        // Evento desconocido
    }
  }

  // Manejar actualización de solicitudes
  handleSolicitudUpdate(data) {
    // Actualizar contadores en métricas
    this.updateMetrics();
    
    // Actualizar tabla de solicitudes si está visible
    if (this.isTabVisible('historico')) {
      this.refreshSolicitudesTable();
    }

    // Mostrar notificación si es relevante
    if (data.userId === window.currentUserId) {
      this.showNotification('Solicitud actualizada', 'Tu solicitud ha sido procesada', 'info');
    }
  }

  // Manejar actualización de inventario
  handleInventarioUpdate(data) {
    // Actualizar contadores
    this.updateMetrics();
    
    // Actualizar tabla de inventario si está visible
    if (this.isTabVisible('inventario')) {
      this.refreshInventarioTable();
    }
  }

  // Manejar decisión de aprobación/rechazo
  handleDecisionUpdate(data) {
    if (data.userId === window.currentUserId) {
      if (data.decision === 'aprobada') {
        this.showNotification('¡Solicitud Aprobada!', 'Tu solicitud ha sido aprobada', 'success');
        this.activateSaveButton();
      } else if (data.decision === 'rechazada') {
        this.showNotification('Solicitud Rechazada', data.reason || 'Tu solicitud ha sido rechazada', 'warning');
        this.showRejectionModal(data);
      }
    }
  }

  // Verificar si un tab está visible
  isTabVisible(tabId) {
    const tab = document.querySelector(`#${tabId}`);
    return tab && tab.classList.contains('active') && tab.classList.contains('show');
  }

  // Actualizar métricas
  async updateMetrics() {
    try {
      const response = await fetch('/api/dashboard/metrics');
      const metrics = await response.json();
      
      // Actualizar contadores (sin optional chaining en asignaciones)
      const elTotal = document.querySelector('[data-metric="total"]');
      if (elTotal) elTotal.textContent = metrics.totalInventario;
      const elPend = document.querySelector('[data-metric="pendientes"]');
      if (elPend) elPend.textContent = metrics.pendientes;
      const elAprob = document.querySelector('[data-metric="aprobadas"]');
      if (elAprob) elAprob.textContent = metrics.aprobadas;
      const elRech = document.querySelector('[data-metric="rechazadas"]');
      if (elRech) elRech.textContent = metrics.rechazadas;
      
    } catch (error) {
      console.error('Error actualizando métricas:', error);
    }
  }

  // Refrescar tabla de solicitudes
  async refreshSolicitudesTable() {
    try {
      const response = await fetch('/api/solicitudes/historico');
      const data = await response.json();
      
      if (data.success) {
        this.updateTable('tablaSolicitudes', data.solicitudes);
      }
    } catch (error) {
      console.error('Error refrescando solicitudes:', error);
    }
  }

  // Refrescar tabla de inventario
  async refreshInventarioTable() {
    try {
      const response = await fetch('/api/inventario/actual');
      const data = await response.json();
      
      if (data.success) {
        this.updateTable('tablaInventario', data.inventario);
      }
    } catch (error) {
      console.error('Error refrescando inventario:', error);
    }
  }

  // Actualizar tabla genérica
  updateTable(tableId, data) {
    const tbody = document.querySelector(`#${tableId} tbody`);
    if (!tbody) return;

    // Limpiar tabla
    tbody.innerHTML = '';
    
    // Agregar nuevos datos
    data.forEach(item => {
      const row = this.createTableRow(item);
      tbody.appendChild(row);
    });
  }

  // Crear fila de tabla (implementar según estructura específica)
  createTableRow(item) {
    const row = document.createElement('tr');
    // Implementar según la estructura de datos específica
    return row;
  }

  // Activar botón de guardar
  activateSaveButton() {
    const btnGuardar = document.getElementById('btnGuardarItem');
    if (btnGuardar) {
      btnGuardar.disabled = false;
      btnGuardar.innerHTML = '<i class="fas fa-save me-1"></i>Guardar Ítem';
      
      // Mostrar notificación visual
      btnGuardar.classList.add('btn-pulse');
      setTimeout(() => {
        btnGuardar.classList.remove('btn-pulse');
      }, 3000);
    }
  }

  // Mostrar modal de rechazo
  showRejectionModal(data) {
    // Implementar lógica del modal de rechazo existente
    if (window.mostrarModalRechazo) {
      window.mostrarModalRechazo(data);
    }
  }

  // Mostrar notificación
  showNotification(title, message, type = 'info') {
    // Usar SweetAlert2 si está disponible
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        title: title,
        text: message,
        icon: type,
        timer: 5000,
        showConfirmButton: false,
        toast: true,
        position: 'top-end'
      });
    } else {
      // Fallback a alert nativo
      alert(`${title}: ${message}`);
    }
  }

  // Actualizar estado de conexión en UI
  updateConnectionStatus(status) {
    const statusElement = document.getElementById('connection-status');
    if (!statusElement) return;

    const statusConfig = {
      connected: { text: '🟢 Conectado', class: 'text-success' },
      disconnected: { text: '🔴 Desconectado', class: 'text-danger' },
      error: { text: '⚠️ Error de conexión', class: 'text-warning' },
      failed: { text: '❌ Conexión fallida', class: 'text-danger' }
    };

    const config = statusConfig[status] || statusConfig.disconnected;
    statusElement.textContent = config.text;
    statusElement.className = config.class;
  }

  // Registrar callback para actualizaciones específicas
  onUpdate(eventType, callback) {
    if (!this.updateCallbacks.has(eventType)) {
      this.updateCallbacks.set(eventType, []);
    }
    this.updateCallbacks.get(eventType).push(callback);
  }

  // Inicializar el sistema
  init() {
    this.connect();
    // No mostrar indicador visual de conexión por solicitud del usuario
  }

  // Agregar indicador de estado de conexión
  addConnectionStatusIndicator() {}
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  window.autoUpdateManager = new AutoUpdateManager();
  window.autoUpdateManager.init();
});

// Exportar para uso global
window.AutoUpdateManager = AutoUpdateManager;
