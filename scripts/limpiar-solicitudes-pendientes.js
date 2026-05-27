/**
 * Script para limpiar solicitudes pendientes antiguas
 * Uso: node scripts/limpiar-solicitudes-pendientes.js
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

async function limpiarSolicitudesPendientes() {
  let connection;
  
  try {
    console.log('🔄 Conectando a la base de datos...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conexión establecida');
    
    // Primero, ver cuántas solicitudes pendientes hay
    const [countResult] = await connection.query(
      'SELECT COUNT(*) as total FROM solicitudes_items WHERE estado = ?',
      ['pendiente']
    );
    const totalPendientes = countResult[0].total;
    console.log(`\n📊 Total de solicitudes pendientes: ${totalPendientes}`);
    
    if (totalPendientes === 0) {
      console.log('✅ No hay solicitudes pendientes para limpiar');
      return;
    }
    
    // Mostrar detalles de las solicitudes pendientes
    const [solicitudes] = await connection.query(
      `SELECT id, numero_inventario, user_id, estado, created_at 
       FROM solicitudes_items 
       WHERE estado = ? 
       ORDER BY created_at DESC`,
      ['pendiente']
    );
    
    console.log('\n📋 Solicitudes pendientes encontradas:');
    solicitudes.forEach((solicitud, index) => {
      console.log(`  ${index + 1}. ID: ${solicitud.id}, Inventario: ${solicitud.numero_inventario}, Usuario: ${solicitud.user_id}, Fecha: ${solicitud.created_at}`);
    });
    
    // Preguntar confirmación
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const respuesta = await new Promise((resolve) => {
      rl.question(`\n⚠️  ¿Deseas eliminar TODAS las ${totalPendientes} solicitudes pendientes? (s/n): `, (answer) => {
        rl.close();
        resolve(answer.toLowerCase().trim());
      });
    });
    
    if (respuesta !== 's' && respuesta !== 'si' && respuesta !== 'yes' && respuesta !== 'y') {
      console.log('❌ Operación cancelada');
      return;
    }
    
    // Eliminar solicitudes pendientes
    console.log('\n🗑️  Eliminando solicitudes pendientes...');
    const [result] = await connection.query(
      'DELETE FROM solicitudes_items WHERE estado = ?',
      ['pendiente']
    );
    
    console.log(`✅ ${result.affectedRows} solicitudes pendientes eliminadas exitosamente`);
    
    // Verificar que se eliminaron
    const [verifyResult] = await connection.query(
      'SELECT COUNT(*) as total FROM solicitudes_items WHERE estado = ?',
      ['pendiente']
    );
    const restantes = verifyResult[0].total;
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
  limpiarSolicitudesPendientes()
    .then(() => {
      console.log('\n✅ Script completado');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Error fatal:', error);
      process.exit(1);
    });
}

module.exports = limpiarSolicitudesPendientes;
