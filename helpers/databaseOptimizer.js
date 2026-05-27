/**
 * Configuración de Optimización de Base de Datos
 * Centraliza las consultas optimizadas y configuración de índices
 */

const pool = require('./config/db');

// =======================
// CONSULTAS OPTIMIZADAS
// =======================

/**
 * Obtener métricas del dashboard de forma optimizada
 */
async function getDashboardMetrics(userId, comision, sucursalId) {
  try {
    // Una sola consulta para obtener todas las métricas
    const [metrics] = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM ${comision} WHERE sucursal_id = ? AND activo = 1) as total_inventario,
        (SELECT COUNT(*) FROM solicitudes WHERE user_id = ? AND estado = 'pendiente') as pendientes,
        (SELECT COUNT(*) FROM solicitudes WHERE user_id = ? AND estado = 'aprobado') as aprobadas,
        (SELECT COUNT(*) FROM solicitudes WHERE user_id = ? AND estado = 'rechazado') as rechazadas
    `, [sucursalId, userId, userId, userId]);
    
    return metrics[0];
  } catch (error) {
    console.error('Error obteniendo métricas:', error);
    throw error;
  }
}

/**
 * Obtener inventario con JOINs optimizados
 */
async function getInventarioOptimizado(comision, sucursalId, limit = 50, offset = 0) {
  try {
    const [inventario] = await pool.query(`
      SELECT 
        i.id, i.numero_inventario, i.serial, i.cantidad, i.created_at,
        t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
        r.nombre AS responsable, s.nombre AS sucursal
      FROM ${comision} i
      LEFT JOIN tipo t ON i.tipo = t.id
      LEFT JOIN marca m ON i.marca = m.id
      LEFT JOIN modelo mo ON i.modelo = mo.id
      LEFT JOIN responsable r ON i.responsable = r.id
      LEFT JOIN sucursal s ON i.sucursal_id = s.id
      WHERE i.sucursal_id = ? AND i.activo = 1
      ORDER BY i.created_at DESC
      LIMIT ? OFFSET ?
    `, [sucursalId, limit, offset]);
    
    return inventario;
  } catch (error) {
    console.error('Error obteniendo inventario:', error);
    throw error;
  }
}

/**
 * Obtener solicitudes con JOINs optimizados
 */
async function getSolicitudesOptimizado(userId, limit = 50, offset = 0) {
  try {
    const [solicitudes] = await pool.query(`
      SELECT 
        s.id, s.estado, s.created_at, s.procesado_at, s.observaciones,
        si.numero_inventario, si.tipo_nombre, si.marca_nombre, si.modelo_nombre
      FROM solicitudes s
      LEFT JOIN solicitudes_items si ON s.item_id = si.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?
    `, [userId, limit, offset]);
    
    return solicitudes;
  } catch (error) {
    console.error('Error obteniendo solicitudes:', error);
    throw error;
  }
}

/**
 * Obtener catálogos con cache
 */
const catalogCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

async function getCatalogosConCache(tipo) {
  const cacheKey = `catalogos_${tipo}`;
  const cached = catalogCache.get(cacheKey);
  
  if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
    return cached.data;
  }
  
  try {
    let query;
    switch (tipo) {
      case 'tipos':
        query = 'SELECT id, nombre FROM tipo ORDER BY nombre';
        break;
      case 'marcas':
        query = 'SELECT id, nombre FROM marca ORDER BY nombre';
        break;
      case 'modelos':
        query = 'SELECT id, nombre FROM modelo ORDER BY nombre';
        break;
      case 'responsables':
        query = 'SELECT id, nombre FROM responsable ORDER BY nombre';
        break;
      default:
        throw new Error('Tipo de catálogo no válido');
    }
    
    const [data] = await pool.query(query);
    
    // Guardar en cache
    catalogCache.set(cacheKey, {
      data,
      timestamp: Date.now()
    });
    
    return data;
  } catch (error) {
    console.error('Error obteniendo catálogos:', error);
    throw error;
  }
}

/**
 * Limpiar cache de catálogos
 */
function limpiarCacheCatalogos() {
  catalogCache.clear();
}

// =======================
// ÍNDICES RECOMENDADOS
// =======================

/**
 * Scripts SQL para crear índices optimizados
 */
const INDICES_OPTIMIZACION = `
-- Índices para tablas de inventario
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal_activo ON Almacen(sucursal_id, activo);
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal_activo ON Comunicaciones(sucursal_id, activo);
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal_activo ON Intendencia(sucursal_id, activo);
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal_activo ON Sanidad(sucursal_id, activo);
CREATE INDEX IF NOT EXISTS idx_inventario_sucursal_activo ON Transportes(sucursal_id, activo);

-- Índices para solicitudes
CREATE INDEX IF NOT EXISTS idx_solicitudes_user_estado ON solicitudes(user_id, estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_created_at ON solicitudes(created_at);

-- Índices para solicitudes_items
CREATE INDEX IF NOT EXISTS idx_solicitudes_items_user_estado ON solicitudes_items(user_id, estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_items_procesado_at ON solicitudes_items(procesado_at);

-- Índices para usuarios
CREATE INDEX IF NOT EXISTS idx_usuario_comision_sucursal ON usuario(comision_id, sucursal_id);

-- Índices para logs de inventario
CREATE INDEX IF NOT EXISTS idx_inventario_logs_fecha ON inventario_logs(fecha);
CREATE INDEX IF NOT EXISTS idx_inventario_logs_tabla ON inventario_logs(tabla);
`;

/**
 * Aplicar índices de optimización
 */
async function aplicarIndicesOptimizacion() {
  try {
    const statements = INDICES_OPTIMIZACION.split(';').filter(stmt => stmt.trim());
    
    for (const statement of statements) {
      if (statement.trim()) {
        await pool.query(statement);
      }
    }
    
    console.log('✅ Índices de optimización aplicados correctamente');
  } catch (error) {
    console.error('❌ Error aplicando índices:', error);
    // No lanzar error para no interrumpir la aplicación
  }
}

// =======================
// CONFIGURACIÓN DE CONEXIÓN
// =======================

/**
 * Configurar pool de conexiones para optimización
 */
function configurarPoolOptimizado() {
  // Estas configuraciones deberían ir en config/db.js
  const configOptimizada = {
    connectionLimit: 20,        // Máximo de conexiones
    acquireTimeout: 60000,      // 60 segundos
    timeout: 60000,             // 60 segundos
    reconnect: true,            // Reconectar automáticamente
    charset: 'utf8mb4',         // Soporte completo UTF-8
    
    // Configuraciones de MySQL para optimización
    multipleStatements: false,  // Seguridad
    dateStrings: false,         // Usar objetos Date
    debug: false,               // Solo en desarrollo
    
    // Configuraciones de pool
    queueLimit: 0,              // Sin límite de cola
    idleTimeout: 300000,        // 5 minutos de idle
  };
  
  return configOptimizada;
}

// =======================
// MONITOREO DE RENDIMIENTO
// =======================

/**
 * Monitorear rendimiento de consultas
 */
class QueryMonitor {
  constructor() {
    this.queries = new Map();
    this.slowQueries = [];
    this.SLOW_QUERY_THRESHOLD = 1000; // 1 segundo
  }
  
  startQuery(queryId, sql) {
    this.queries.set(queryId, {
      sql: sql.substring(0, 100) + '...', // Solo primeros 100 caracteres
      startTime: Date.now()
    });
  }
  
  endQuery(queryId) {
    const query = this.queries.get(queryId);
    if (!query) return;
    
    const duration = Date.now() - query.startTime;
    
    if (duration > this.SLOW_QUERY_THRESHOLD) {
      this.slowQueries.push({
        sql: query.sql,
        duration,
        timestamp: new Date()
      });
      
      console.warn(`🐌 Consulta lenta detectada (${duration}ms):`, query.sql);
    }
    
    this.queries.delete(queryId);
  }
  
  getSlowQueries() {
    return this.slowQueries.slice(-10); // Últimas 10 consultas lentas
  }
  
  clearSlowQueries() {
    this.slowQueries = [];
  }
}

const queryMonitor = new QueryMonitor();

/**
 * Wrapper para monitorear consultas
 */
async function monitoredQuery(sql, params = []) {
  const queryId = Math.random().toString(36).substr(2, 9);
  
  try {
    queryMonitor.startQuery(queryId, sql);
    const result = await pool.query(sql, params);
    queryMonitor.endQuery(queryId);
    return result;
  } catch (error) {
    queryMonitor.endQuery(queryId);
    throw error;
  }
}

// =======================
// EXPORTAR FUNCIONES
// =======================

module.exports = {
  // Consultas optimizadas
  getDashboardMetrics,
  getInventarioOptimizado,
  getSolicitudesOptimizado,
  getCatalogosConCache,
  limpiarCacheCatalogos,
  
  // Optimización de base de datos
  aplicarIndicesOptimizacion,
  configurarPoolOptimizado,
  
  // Monitoreo
  queryMonitor,
  monitoredQuery,
  
  // Scripts SQL
  INDICES_OPTIMIZACION
};
