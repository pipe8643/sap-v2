/**
 * Script para limpiar solicitudes aprobadas antiguas que no han sido guardadas
 * Uso: node scripts/limpiar-solicitudes-aprobadas-antiguas.js [user_id]
 */

require('dotenv').config();
const mysql = require('mysql2/promise');
const readline = require('readline');

// Configuración de base de datos
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'sap',
  password: process.env.DB_PASSWORD || 'tu_password_seguro_aqui',
  database: process.env.DB_NAME || 'sap',
  waitForConnections: true,
  connectionLimit: 10
};

async function limpiarSolicitudesAprobadasAntiguas(userId = null) {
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
    
    // Mostrar detalles
    console.log('\n📋 Detalles de las solicitudes aprobadas:');
    solicitudesAprobadas.forEach((solicitud, index) => {
      const fecha = new Date(solicitud.created_at);
      const diasAtras = Math.floor((new Date() - fecha) / (1000 * 60 * 60 * 24));
      console.log(`  ${index + 1}. ID: ${solicitud.id}, Inventario: ${solicitud.numero_inventario}, Usuario: ${solicitud.user_id}, Fecha: ${fecha.toLocaleDateString()}, Hace ${diasAtras} días`);
    });
    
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
    
    console.log(`\n📊 Resumen:`);
    console.log(`   - Solicitudes aprobadas recientes (≤7 días): ${solicitudesRecientes.length}`);
    console.log(`   - Solicitudes aprobadas antiguas (>7 días): ${solicitudesAntiguas.length}`);
    
    if (solicitudesAntiguas.length === 0) {
      console.log('\n✅ No hay solicitudes aprobadas antiguas para limpiar');
      return;
    }
    
    // Preguntar confirmación
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const respuesta = await new Promise((resolve) => {
      rl.question(`\n⚠️  ¿Deseas eliminar las ${solicitudesAntiguas.length} solicitudes aprobadas antiguas (>7 días)? (s/n): `, (answer) => {
        rl.close();
        resolve(answer.toLowerCase().trim());
      });
    });
    
    if (respuesta !== 's' && respuesta !== 'si' && respuesta !== 'yes' && respuesta !== 'y') {
      console.log('❌ Operación cancelada');
      return;
    }
    
    // Eliminar solicitudes aprobadas antiguas
    console.log('\n🗑️  Eliminando solicitudes aprobadas antiguas...');
    
    const idsAEliminar = solicitudesAntiguas.map(s => s.id);
    const placeholders = idsAEliminar.map(() => '?').join(',');
    
    const [result] = await connection.query(
      `DELETE FROM solicitudes_items WHERE id IN (${placeholders})`,
      idsAEliminar
    );
    
    console.log(`✅ ${result.affectedRows} solicitudes aprobadas antiguas eliminadas`);
    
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
  limpiarSolicitudesAprobadasAntiguas(userId)
    .then(() => {
      console.log('\n✅ Script completado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error fatal:', error);
      process.exit(1);
    });
}

module.exports = limpiarSolicitudesAprobadasAntiguas;

