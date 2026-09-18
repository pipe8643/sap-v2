/**
 * Middleware para actualizaciones en tiempo real
 * Maneja notificaciones push y actualizaciones automáticas
 */

const EventEmitter = require('events');

class RealtimeManager extends EventEmitter {
  constructor() {
    super();
    this.connections = new Map(); // userId -> Set de conexiones
    this.setMaxListeners(100); // Aumentar límite de listeners
  }

  // Agregar conexión de usuario
  addConnection(userId, connection) {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId).add(connection);
    
    // Limpiar conexión cuando se desconecte
    connection.on('close', () => {
      this.removeConnection(userId, connection);
    });
  }

  // Remover conexión de usuario
  removeConnection(userId, connection) {
    if (this.connections.has(userId)) {
      this.connections.get(userId).delete(connection);
      if (this.connections.get(userId).size === 0) {
        this.connections.delete(userId);
      }
    }
  }

  // Enviar notificación a usuario específico
  notifyUser(userId, event, data) {
    if (this.connections.has(userId)) {
      const userConnections = this.connections.get(userId);
      userConnections.forEach(connection => {
        try {
          connection.write(`data: ${JSON.stringify({ event, data, timestamp: Date.now() })}\n\n`);
        } catch (error) {
          console.error('Error enviando notificación:', error);
          this.removeConnection(userId, connection);
        }
      });
    }
  }

  // Enviar notificación a todos los usuarios
  broadcast(event, data) {
    this.connections.forEach((connections, userId) => {
      this.notifyUser(userId, event, data);
    });
  }

  // Notificar cambio en solicitudes
  notifySolicitudChange(userId, solicitudData) {
    this.notifyUser(userId, 'solicitud_updated', solicitudData);
  }

  // Notificar cambio en inventario
  notifyInventarioChange(userId, inventarioData) {
    this.notifyUser(userId, 'inventario_updated', inventarioData);
  }

  // Notificar aprobación/rechazo
  notifyDecision(userId, decisionData) {
    this.notifyUser(userId, 'decision_made', decisionData);
  }
}

// Instancia global del manager
const realtimeManager = new RealtimeManager();

// Middleware para agregar el manager a las requests
const realtimeMiddleware = (req, res, next) => {
  req.realtime = realtimeManager;
  next();
};

// Función para configurar Server-Sent Events
const setupSSE = (req, res) => {
  const userId = req.session.user?.id;
  
  if (!userId) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  // Configurar headers para SSE
  // El flujo es de uso interno: no se habilita acceso desde otros orígenes.
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  // Enviar evento de conexión
  res.write(`data: ${JSON.stringify({ 
    event: 'connected', 
    data: { userId }, 
    timestamp: Date.now() 
  })}\n\n`);

  // Agregar conexión al manager
  realtimeManager.addConnection(userId, res);

  // Enviar heartbeat cada 30 segundos
  const heartbeat = setInterval(() => {
    try {
      res.write(`data: ${JSON.stringify({ 
        event: 'heartbeat', 
        data: {}, 
        timestamp: Date.now() 
      })}\n\n`);
    } catch (error) {
      clearInterval(heartbeat);
      realtimeManager.removeConnection(userId, res);
    }
  }, 30000);

  // Limpiar al cerrar conexión
  req.on('close', () => {
    clearInterval(heartbeat);
    realtimeManager.removeConnection(userId, res);
  });
};

module.exports = {
  realtimeManager,
  realtimeMiddleware,
  setupSSE
};
