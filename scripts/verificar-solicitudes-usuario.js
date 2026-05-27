/**
 * Script para verificar todas las solicitudes de un usuario específico
 * Uso: node scripts/verificar-solicitudes-usuario.js [user_id]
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

async function verificarSolicitudesUsuario(userId = null) {
  let connection;
  
  try {
    console.log('🔄 Conectando a la base de datos...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conexión establecida\n');
    
    // Si no se proporciona user_id, mostrar todas las solicitudes
    if (!userId) {
      console.log('📊 Verificando TODAS las solicitudes en la base de datos...\n');
      
      // Solicitudes en solicitudes_items
      const [allItems] = await connection.query(
        'SELECT id, user_id, numero_inventario, estado, created_at FROM solicitudes_items ORDER BY created_at DESC LIMIT 50'
      );
      
      console.log(`📋 Solicitudes en solicitudes_items (últimas 50):`);
      console.log(`   Total: ${allItems.length}`);
      allItems.forEach((s, index) => {
        console.log(`   ${index + 1}. ID: ${s.id}, Usuario: ${s.user_id}, Inventario: ${s.numero_inventario}, Estado: ${s.estado}, Fecha: ${s.created_at}`);
      });
      
      // Solicitudes en solicitudes
      const [allSolicitudes] = await connection.query(
        'SELECT id, user_id, estado, created_at FROM solicitudes ORDER BY created_at DESC LIMIT 50'
      );
      
      console.log(`\n📋 Solicitudes en solicitudes (últimas 50):`);
      console.log(`   Total: ${allSolicitudes.length}`);
      allSolicitudes.forEach((s, index) => {
        console.log(`   ${index + 1}. ID: ${s.id}, Usuario: ${s.user_id}, Estado: ${s.estado}, Fecha: ${s.created_at}`);
      });
      
      // Contar por estado
      const [countByEstadoItems] = await connection.query(
        'SELECT estado, COUNT(*) as total FROM solicitudes_items GROUP BY estado'
      );
      
      const [countByEstadoSolicitudes] = await connection.query(
        'SELECT estado, COUNT(*) as total FROM solicitudes GROUP BY estado'
      );
      
      console.log('\n📊 Conteo por estado en solicitudes_items:');
      countByEstadoItems.forEach(row => {
        console.log(`   ${row.estado}: ${row.total}`);
      });
      
      console.log('\n📊 Conteo por estado en solicitudes:');
      countByEstadoSolicitudes.forEach(row => {
        console.log(`   ${row.estado}: ${row.total}`);
      });
      
    } else {
      // Verificar solicitudes de un usuario específico
      console.log(`📊 Verificando solicitudes del usuario ${userId}...\n`);
      
      const [solicitudesItems] = await connection.query(
        'SELECT id, numero_inventario, estado, created_at FROM solicitudes_items WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
      );
      
      const [solicitudes] = await connection.query(
        'SELECT id, estado, created_at FROM solicitudes WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
      );
      
      console.log(`📋 Solicitudes del usuario ${userId}:`);
      console.log(`   En solicitudes_items: ${solicitudesItems.length}`);
      solicitudesItems.forEach((s, index) => {
        console.log(`   ${index + 1}. ID: ${s.id}, Inventario: ${s.numero_inventario}, Estado: ${s.estado}, Fecha: ${s.created_at}`);
      });
      
      console.log(`\n   En solicitudes: ${solicitudes.length}`);
      solicitudes.forEach((s, index) => {
        console.log(`   ${index + 1}. ID: ${s.id}, Estado: ${s.estado}, Fecha: ${s.created_at}`);
      });
      
      // Contar por estado
      const pendientesItems = solicitudesItems.filter(s => s.estado === 'pendiente').length;
      const pendientesSolicitudes = solicitudes.filter(s => s.estado === 'pendiente').length;
      const totalPendientes = pendientesItems + pendientesSolicitudes;
      
      console.log(`\n📊 Total pendientes del usuario ${userId}: ${totalPendientes}`);
      console.log(`   - En solicitudes_items: ${pendientesItems}`);
      console.log(`   - En solicitudes: ${pendientesSolicitudes}`);
    }
    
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
  verificarSolicitudesUsuario(userId)
    .then(() => {
      console.log('\n✅ Script completado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error fatal:', error);
      process.exit(1);
    });
}

module.exports = verificarSolicitudesUsuario;

