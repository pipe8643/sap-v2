/**
 * Script para limpiar solicitudes aprobadas antiguas SIN confirmación
 * Uso: node scripts/limpiar-solicitudes-aprobadas-forzado.js [user_id]
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

// Configuración de base de datos
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'sap',
  password: process.env.DB_PASSWORD || 'tu_password_seguro_aqui',
  database: process.env.DB_NAME || 'sap',
  waitForConnections: true,
  connectionLimit: 10
};

async function limpiarSolicitudesAprobadasForzado(userId = null) {
  let connection;
  
  try {
    console.log('🔄 Conectando a la base de datos...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conexión establecida\n');
    
    // Construir la consulta según si se proporciona user_id
    let query, params;
    if (userId) {
      query = `SELECT id, numero_inventario, user_id, estado, created_at, procesado_at 
               FROM solicitudes_items 
               WHERE user_id = ? AND estado = 'aprobada'
               ORDER BY created_at DESC`;
      params = [userId];
      console.log(`📊 Verificando solicitudes aprobadas del usuario ${userId}...\n`);
    } else {
      query = `SELECT id, numero_inventario, user_id, estado, created_at, procesado_at 
               FROM solicitudes_items 
               WHERE estado = 'aprobada'
               ORDER BY created_at DESC`;
      params = [];
      console.log('📊 Verificando TODAS las solicitudes aprobadas...\n');
    }
    
    const [solicitudesAprobadas] = await connection.query(query, params);
    
    console.log(`📋 Solicitudes aprobadas encontradas: ${solicitudesAprobadas.length}`);
    
    if (solicitudesAprobadas.length === 0) {
      console.log('✅ No hay solicitudes aprobadas para limpiar');
      return;
    }
    
    // Separar en antiguas (>7 días) y recientes
    const ahora = new Date();
    const solicitudesAntiguas = solicitudesAprobadas.filter(s => {
      const fecha = new Date(s.created_at);
      const diasAtras = (ahora - fecha) / (1000 * 60 * 60 * 24);
      return diasAtras > 7;
    });
    
    const solicitudesRecientes = solicitudesAprobadas.filter(s => {
      const fecha = new Date(s.created_at);
      const diasAtras = (ahora - fecha) / (1000 * 60 * 60 * 24);
      return diasAtras <= 7;
    });
    
    console.log(`📊 Resumen:`);
    console.log(`   - Solicitudes aprobadas recientes (≤7 días): ${solicitudesRecientes.length}`);
    console.log(`   - Solicitudes aprobadas antiguas (>7 días): ${solicitudesAntiguas.length}`);
    
    if (solicitudesAntiguas.length === 0) {
      console.log('\n✅ No hay solicitudes aprobadas antiguas para limpiar');
      return;
    }
    
    // Mostrar qué se va a eliminar
    console.log('\n📋 Solicitudes que se eliminarán:');
    solicitudesAntiguas.forEach((solicitud, index) => {
      const fecha = new Date(solicitud.created_at);
      const diasAtras = Math.floor((ahora - fecha) / (1000 * 60 * 60 * 24));
      console.log(`  ${index + 1}. ID: ${solicitud.id}, Inventario: ${solicitud.numero_inventario}, Usuario: ${solicitud.user_id}, Hace ${diasAtras} días`);
    });
    
    // Eliminar solicitudes aprobadas antiguas
    console.log('\n🗑️  Eliminando solicitudes aprobadas antiguas...');
    
    const idsAEliminar = solicitudesAntiguas.map(s => s.id);
    const placeholders = idsAEliminar.map(() => '?').join(',');
    
    const [result] = await connection.query(
      `DELETE FROM solicitudes_items WHERE id IN (${placeholders})`,
      idsAEliminar
    );
    
    console.log(`✅ ${result.affectedRows} solicitudes aprobadas antiguas eliminadas exitosamente`);
    
    // Verificar que se eliminaron
    const [verify] = await connection.query(
      userId 
        ? `SELECT COUNT(*) as total FROM solicitudes_items WHERE user_id = ? AND estado = 'aprobada'`
        : `SELECT COUNT(*) as total FROM solicitudes_items WHERE estado = 'aprobada'`,
      userId ? [userId] : []
    );
    
    const restantes = verify[0].total;
    console.log(`📊 Solicitudes aprobadas restantes: ${restantes}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
      console.log('\n🔌 Conexión cerrada');
    }
  }
}

// Obtener user_id de los argumentos de línea de comandos
const userId = process.argv[2] ? parseInt(process.argv[2]) : null;

// Ejecutar si se llama directamente
if (require.main === module) {
  limpiarSolicitudesAprobadasForzado(userId)
    .then(() => {
      console.log('\n✅ Script completado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error fatal:', error);
      process.exit(1);
    });
}

module.exports = limpiarSolicitudesAprobadasForzado;

