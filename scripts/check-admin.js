const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

(async () => {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'sap',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'sap'
    });

    // Verificar si existe el usuario admin
    const [users] = await conn.execute('SELECT id, username, email, rol_id, acepto_politicas, mfa_enabled FROM usuario WHERE username = ?', ['admin']);
    console.log('Usuarios admin encontrados:', users);

    if (users.length === 0) {
      console.log('Creando usuario admin...');
      const hashed = await bcrypt.hash('S3cur1ty2025', 10);
      
      // Asegurar que existan las tablas de referencia
      await conn.execute('INSERT IGNORE INTO rol (id, nombre) VALUES (1, "Admin")');
      await conn.execute('INSERT IGNORE INTO comision (id, nombre) VALUES (1, "General")');
      await conn.execute('INSERT IGNORE INTO sucursal (id, nombre) VALUES (1, "Central")');
      
      await conn.execute(
        'INSERT INTO usuario (username, email, password, rol_id, comision_id, sucursal_id, acepto_politicas, mfa_enabled) VALUES (?, ?, ?, 1, 1, 1, 1, 0)',
        ['admin', 'admin@example.com', hashed]
      );
      console.log('✅ Usuario admin creado exitosamente');
    } else {
      console.log('✅ Usuario admin ya existe');
    }

    await conn.end();
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
})();




