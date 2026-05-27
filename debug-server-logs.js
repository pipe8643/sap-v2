const express = require('express');
const mysql = require('mysql2/promise');
require('dotenv').config();

// Simular el middleware de autenticación
const requireAdmin = (req, res, next) => {
  req.session = { user: { id: 3, rol_id: 1 } }; // Simular usuario admin
  next();
};

const requirePoliticas = (req, res, next) => {
  next();
};

const paginationMiddleware = (req, res, next) => {
  req.pagination = { page: 1, limit: 10, offset: 0 };
  next();
};

async function testDashboardLogic() {
  const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'sap',
    password: process.env.DB_PASSWORD || 'password_seguro',
    database: process.env.DB_NAME || 'sap'
  });

  try {
    console.log('🔍 Simulando la lógica del dashboard...\n');

    // Simular req y res
    const req = {
      pagination: { page: 1, limit: 10, offset: 0 }
    };

    console.log('1️⃣ Ejecutando consultas del dashboard...');

    // Total de usuarios
    const [usuarios] = await db.query('SELECT COUNT(*) AS total FROM usuario');
    const totalUsuarios = usuarios[0].total;
    console.log(`✅ Total usuarios: ${totalUsuarios}`);

    // Listado de usuarios con paginación
    const [usersCount] = await db.query('SELECT COUNT(*) AS total FROM usuario');
    const totalUsers = usersCount[0].total;
    console.log(`✅ Total users: ${totalUsers}`);

    const [users] = await db.query(`
      SELECT u.id, u.username, u.email, r.nombre AS rol, c.nombre AS comision, s.nombre AS sucursal
      FROM usuario u
      LEFT JOIN rol r ON u.rol_id = r.id
      LEFT JOIN comision c ON u.comision_id = c.id
      LEFT JOIN sucursal s ON u.sucursal_id = s.id
      ORDER BY u.id DESC
      LIMIT ? OFFSET ?
    `, [req.pagination.limit, req.pagination.offset]);
    console.log(`✅ Users consultados: ${users.length}`);

    // Solicitudes con paginación
    const [solicitudesCount] = await db.query('SELECT COUNT(*) AS total FROM solicitudes');
    const totalSolicitudes = solicitudesCount[0].total;
    console.log(`✅ Total solicitudes: ${totalSolicitudes}`);

    // Logs de inventario (últimos 10 para el dashboard)
    console.log('\n2️⃣ Ejecutando consulta de logs de inventario...');
    const [inventarioLogs] = await db.query(`
      SELECT l.id, l.tabla, l.inventario_id, l.accion, 
             l.usuario_id, u.username, l.detalle, l.fecha
      FROM inventario_logs l
      LEFT JOIN usuario u ON l.usuario_id = u.id
      ORDER BY l.fecha DESC
      LIMIT 10
    `);
    console.log(`✅ Logs de inventario consultados: ${inventarioLogs.length}`);

    // Verificar que los datos están correctos
    console.log('\n3️⃣ Verificando datos de logs...');
    if (inventarioLogs.length > 0) {
      console.log('Primer log:', {
        id: inventarioLogs[0].id,
        tabla: inventarioLogs[0].tabla,
        accion: inventarioLogs[0].accion,
        username: inventarioLogs[0].username
      });
    }

    // Simular el objeto que se pasaría al template
    const templateData = {
      inventarioLogs,
      // ... otros datos
    };

    console.log('\n4️⃣ Verificando datos del template...');
    console.log(`inventarioLogs en template: ${templateData.inventarioLogs ? '✅ Presente' : '❌ Ausente'}`);
    console.log(`Cantidad de logs: ${templateData.inventarioLogs ? templateData.inventarioLogs.length : 'N/A'}`);

    console.log('\n✅ La lógica del dashboard funciona correctamente');

  } catch (error) {
    console.error('❌ Error en la lógica del dashboard:', error);
  } finally {
    await db.end();
  }
}

testDashboardLogic();
