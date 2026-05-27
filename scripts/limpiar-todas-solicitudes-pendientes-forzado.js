/**
 * Script para limpiar TODAS las solicitudes pendientes sin importar el usuario
 * Uso: node scripts/limpiar-todas-solicitudes-pendientes-forzado.js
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

async function limpiarTodasSolicitudesPendientesForzado() {
  let connection;
  
  try {
    console.log('🔄 Conectando a la base de datos...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conexión establecida\n');
    
    // Verificar solicitudes pendientes en solicitudes_items (TODAS, sin importar usuario)
    const [countItems] = await connection.query(
      'SELECT COUNT(*) as total FROM solicitudes_items WHERE estado = ?',
      ['pendiente']
    );
    const totalPendientesItems = countItems[0].total;
    
    // Verificar solicitudes pendientes en solicitudes (TODAS, sin importar usuario)
    const [countSolicitudes] = await connection.query(
      "SELECT COUNT(*) as total FROM solicitudes WHERE estado = ?",
      ['pendiente']
    );
    const totalPendientesSolicitudes = countSolicitudes[0].total;
    
    const totalPendientes = totalPendientesItems + totalPendientesSolicitudes;
    console.log('📊 RESUMEN:');
    console.log(`   - Solicitudes pendientes en solicitudes_items: ${totalPendientesItems}`);
    console.log(`   - Solicitudes pendientes en solicitudes: ${totalPendientesSolicitudes}`);
    console.log(`   - TOTAL: ${totalPendientes}\n`);
    
    if (totalPendientes === 0) {
      console.log('✅ No hay solicitudes pendientes para limpiar');
      return;
    }
    
    // Mostrar detalles
    if (totalPendientesItems > 0) {
      const [solicitudesItems] = await connection.query(
        `SELECT id, numero_inventario, user_id, estado, created_at 
         FROM solicitudes_items 
         WHERE estado = 'pendiente' 
         ORDER BY created_at DESC`,
        []
      );
      
      console.log('📋 Solicitudes pendientes en solicitudes_items:');
      solicitudesItems.forEach((solicitud, index) => {
        console.log(`  ${index + 1}. ID: ${solicitud.id}, Inventario: ${solicitud.numero_inventario}, Usuario: ${solicitud.user_id}, Fecha: ${solicitud.created_at}`);
      });
    }
    
    if (totalPendientesSolicitudes > 0) {
      const [solicitudes] = await connection.query(
        `SELECT id, user_id, estado, created_at 
         FROM solicitudes 
         WHERE estado = 'pendiente' 
         ORDER BY created_at DESC`,
        []
      );
      
      console.log('\n📋 Solicitudes pendientes en solicitudes:');
      solicitudes.forEach((solicitud, index) => {
        console.log(`  ${index + 1}. ID: ${solicitud.id}, Usuario: ${solicitud.user_id}, Fecha: ${solicitud.created_at}`);
      });
    }
    
    console.log('\n⚠️  ELIMINANDO TODAS LAS SOLICITUDES PENDIENTES...\n');
    
    // Eliminar solicitudes pendientes
    let eliminadasItems = 0;
    let eliminadasSolicitudes = 0;
    
    if (totalPendientesItems > 0) {
      const [resultItems] = await connection.query(
        'DELETE FROM solicitudes_items WHERE estado = ?',
        ['pendiente']
      );
      eliminadasItems = resultItems.affectedRows;
      console.log(`✅ ${eliminadasItems} solicitudes eliminadas de solicitudes_items`);
    }
    
    if (totalPendientesSolicitudes > 0) {
      const [resultSolicitudes] = await connection.query(
        "DELETE FROM solicitudes WHERE estado = ?",
        ['pendiente']
      );
      eliminadasSolicitudes = resultSolicitudes.affectedRows;
      console.log(`✅ ${eliminadasSolicitudes} solicitudes eliminadas de solicitudes`);
    }
    
    console.log(`\n✅ Total eliminado: ${eliminadasItems + eliminadasSolicitudes} solicitudes pendientes`);
    
    // Verificar que se eliminaron
    const [verifyItems] = await connection.query(
      'SELECT COUNT(*) as total FROM solicitudes_items WHERE estado = ?',
      ['pendiente']
    );
    const [verifySolicitudes] = await connection.query(
      "SELECT COUNT(*) as total FROM solicitudes WHERE estado = ?",
      ['pendiente']
    );
    
    const restantes = verifyItems[0].total + verifySolicitudes[0].total;
    console.log(`📊 Solicitudes pendientes restantes: ${restantes}`);
    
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

// Ejecutar si se llama directamente
if (require.main === module) {
  limpiarTodasSolicitudesPendientesForzado()
    .then(() => {
      console.log('\n✅ Script completado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error fatal:', error);
      process.exit(1);
    });
}

module.exports = limpiarTodasSolicitudesPendientesForzado;

