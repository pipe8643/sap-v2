const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAdmin } = require('../middleware/auth');
const { paginationMiddleware, calculatePaginationInfo, generatePaginationUrls } = require('../middleware/pagination');

const parseAssociationIds = (input) => {
  const values = Array.isArray(input) ? input : (input ? [input] : []);
  return [...new Set(values
    .map(v => parseInt(v, 10))
    .filter(v => Number.isInteger(v) && v > 0))];
};

const ensureMarcaTipoTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS marca_tipo (
      id INT AUTO_INCREMENT PRIMARY KEY,
      marca_id INT NOT NULL,
      tipo_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY unique_marca_tipo (marca_id, tipo_id),
      INDEX idx_marca_tipo_marca (marca_id),
      INDEX idx_marca_tipo_tipo (tipo_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Sincroniza datos existentes (compatibilidad con esquema antiguo marca.tipo_id)
  await db.query(`
    INSERT IGNORE INTO marca_tipo (marca_id, tipo_id)
    SELECT id, tipo_id
    FROM marca
    WHERE tipo_id IS NOT NULL
  `);
};

// Función segura para construir consultas SQL
const buildSafeQuery = (tabla, tipo) => {
  const tablasPermitidas = ['tipo', 'marca', 'modelo', 'responsable'];
  if (!tablasPermitidas.includes(tabla)) {
    throw new Error('Tabla no permitida');
  }
  
  switch (tipo) {
    case 'select':
      return `SELECT * FROM ${tabla} ORDER BY nombre`;
    case 'insert':
      return `INSERT INTO ${tabla} (nombre) VALUES (?)`;
    case 'update':
      return `UPDATE ${tabla} SET nombre = ? WHERE id = ?`;
    case 'delete':
      return `DELETE FROM ${tabla} WHERE id = ?`;
    default:
      throw new Error('Tipo de consulta no válido');
  }
};

// 📌 Índice de catálogos
router.get('/', requireAdmin, async (req, res) => {
  res.render('catalogos-index', { 
    user: req.session.user,
    catalogos: [
      { nombre: 'Tipos', ruta: '/catalogos/tipo', descripcion: 'Gestionar tipos de inventario' },
      { nombre: 'Marcas', ruta: '/catalogos/marca', descripcion: 'Gestionar marcas de inventario' },
      { nombre: 'Modelos', ruta: '/catalogos/modelo', descripcion: 'Gestionar modelos de inventario' },
      { nombre: 'Responsables', ruta: '/catalogos/responsable', descripcion: 'Gestionar responsables de inventario' }
    ]
  });
});

// 📌 Dashboard de catálogo genérico
router.get('/:tabla', requireAdmin, paginationMiddleware, async (req, res) => {
  const tabla = req.params.tabla;

  const tablasPermitidas = ['tipo', 'marca', 'modelo', 'responsable'];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).send('Tabla no permitida');
  }

  try {
    let query, asociaciones = {};
    
    // Verificar si las columnas de asociación existen
    const [columnas] = await db.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = ?
    `, [tabla]);
    
    const tieneAsociaciones = columnas.some(col => 
      ['comision_id', 'tipo_id', 'marca_id', 'sucursal_id'].includes(col.COLUMN_NAME)
    );
    
    if (tieneAsociaciones) {
      switch (tabla) {
        case 'tipo':
          // Tipos con sus comisiones asociadas
          query = `
            SELECT t.*, c.nombre as comision_nombre 
            FROM tipo t 
            LEFT JOIN comision c ON t.comision_id = c.id
            ORDER BY t.nombre
          `;
          // Obtener comisiones para el formulario
          try {
            const [comisiones] = await db.query('SELECT * FROM comision ORDER BY nombre');
            asociaciones.comisiones = comisiones;
          } catch (e) {
            asociaciones.comisiones = [];
          }
          break;
          
        case 'marca':
          // Marcas con sus tipos asociados (muchos a muchos)
          await ensureMarcaTipoTable();
          query = `
            SELECT m.id, m.nombre, m.tipo_id,
                   GROUP_CONCAT(DISTINCT t.nombre ORDER BY t.nombre SEPARATOR ', ') AS tipos_nombres,
                   GROUP_CONCAT(DISTINCT t.id ORDER BY t.id SEPARATOR ',') AS tipos_ids
            FROM marca m 
            LEFT JOIN marca_tipo mt ON m.id = mt.marca_id
            LEFT JOIN tipo t ON mt.tipo_id = t.id
            GROUP BY m.id, m.nombre, m.tipo_id
            ORDER BY m.nombre
          `;
          // Obtener tipos para el formulario
          try {
            const [tipos] = await db.query('SELECT * FROM tipo ORDER BY nombre');
            asociaciones.tipos = tipos;
          } catch (e) {
            asociaciones.tipos = [];
          }
          break;
          
        case 'modelo':
          // Modelos con sus marcas asociadas
          query = `
            SELECT mo.*, m.nombre as marca_nombre 
            FROM modelo mo 
            LEFT JOIN marca m ON mo.marca_id = m.id
            ORDER BY mo.nombre
          `;
          // Obtener marcas para el formulario
          try {
            const [marcas] = await db.query('SELECT * FROM marca ORDER BY nombre');
            asociaciones.marcas = marcas;
          } catch (e) {
            asociaciones.marcas = [];
          }
          break;
          
        case 'responsable':
          // Responsables con sus sucursales asociadas
          query = `
            SELECT r.*, s.nombre as sucursal_nombre 
            FROM responsable r 
            LEFT JOIN sucursal s ON r.sucursal_id = s.id
            ORDER BY r.nombre
          `;
          // Obtener sucursales para el formulario
          try {
            const [sucursales] = await db.query('SELECT * FROM sucursal ORDER BY nombre');
            asociaciones.sucursales = sucursales;
          } catch (e) {
            asociaciones.sucursales = [];
          }
          break;
          
        default:
          query = buildSafeQuery(tabla, 'select');
      }
    } else {
      // Si no tiene columnas de asociación, usar consulta simple
      query = buildSafeQuery(tabla, 'select');
    }
    
    // Contar total de registros
    let countQuery;
    if (tieneAsociaciones) {
      // Para consultas con JOINs, usar una subconsulta
      countQuery = `SELECT COUNT(*) as total FROM (${query}) as count_table`;
    } else {
      // Para consultas simples, reemplazar SELECT
      countQuery = query.replace(/SELECT \* FROM/, 'SELECT COUNT(*) as total FROM').replace(/ORDER BY.*$/, '');
    }
    
    const [countResult] = await db.query(countQuery);
    const totalItems = parseInt(countResult[0].total) || 0;

    // Aplicar paginación a la consulta principal
    const paginatedQuery = query + ` LIMIT ? OFFSET ?`;
    const [rows] = await db.query(paginatedQuery, [req.pagination.limit, req.pagination.offset]);
    
    // Agregar campo asociacion_id para simplificar el frontend
    const datosConAsociacion = rows.map(row => ({
      ...row,
      asociacion_id: row.tipo_id || row.comision_id || row.marca_id || row.sucursal_id || '',
      asociacion_ids: row.tipos_ids || ''
    }));

    // Calcular información de paginación
    const pagination = calculatePaginationInfo(totalItems, req.pagination.page, req.pagination.limit);
    const baseUrl = `/catalogos/${tabla}`;
    const urls = generatePaginationUrls(baseUrl, req.pagination.page, pagination.totalPages, req.pagination.limit);

    res.render('catalogo', { 
      tabla, 
      datos: datosConAsociacion, 
      asociaciones,
      pagination,
      urls,
      user: req.session.user 
    });
  } catch (err) {
    // Error silencioso para seguridad
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Error cargando catálogo' 
      : `Error cargando catálogo: ${err.message}`;
    res.status(500).send(errorMessage);
  }
});

// 📌 Insertar nuevo registro
router.post('/:tabla', requireAdmin, async (req, res) => {
  const tabla = req.params.tabla;
  const { nombre, asociacion_id, asociacion_ids } = req.body;

  const tablasPermitidas = ['tipo', 'marca', 'modelo', 'responsable'];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).send('Tabla no permitida');
  }

  try {
    let query, params;
    
    switch (tabla) {
      case 'tipo':
        query = `INSERT INTO tipo (nombre, comision_id) VALUES (?, ?)`;
        params = [nombre, asociacion_id || null];
        break;
        
      case 'marca':
        await ensureMarcaTipoTable();
        {
          const tipoIds = parseAssociationIds(asociacion_ids);
          if (tipoIds.length === 0) {
            return res.status(400).send('Debe seleccionar al menos un tipo para la marca');
          }

          const conn = await db.getConnection();
          try {
            await conn.beginTransaction();
            const [insertResult] = await conn.query(
              `INSERT INTO marca (nombre, tipo_id) VALUES (?, ?)`,
              [nombre, tipoIds[0]]
            );

            const marcaId = insertResult.insertId;
            const valuesSql = tipoIds.map(() => '(?, ?)').join(', ');
            const valuesParams = tipoIds.flatMap(tipoId => [marcaId, tipoId]);
            await conn.query(
              `INSERT INTO marca_tipo (marca_id, tipo_id) VALUES ${valuesSql}`,
              valuesParams
            );

            await conn.commit();
            return res.redirect(`/catalogos/${tabla}`);
          } catch (error) {
            await conn.rollback();
            throw error;
          } finally {
            conn.release();
          }
        }
        break;
        
      case 'modelo':
        query = `INSERT INTO modelo (nombre, marca_id) VALUES (?, ?)`;
        params = [nombre, asociacion_id || null];
        break;
        
      case 'responsable':
        query = `INSERT INTO responsable (nombre, sucursal_id) VALUES (?, ?)`;
        params = [nombre, asociacion_id || null];
        break;
        
      default:
        query = buildSafeQuery(tabla, 'insert');
        params = [nombre];
    }
    
    const [result] = await db.query(query, params);
    res.redirect(`/catalogos/${tabla}`);
  } catch (err) {
    console.error('Error en catalogos.js:', err);
    res.status(500).send('Error insertando en catálogo');
  }
});

// 📌 Editar registro
router.post('/:tabla/:id/editar', requireAdmin, async (req, res) => {
  const tabla = req.params.tabla;
  const id = req.params.id;
  const { nombre, asociacion_id, asociacion_ids } = req.body;

  const tablasPermitidas = ['tipo', 'marca', 'modelo', 'responsable'];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).send('Tabla no permitida');
  }

  try {
    let query, params;
    
    switch (tabla) {
      case 'tipo':
        query = `UPDATE tipo SET nombre = ?, comision_id = ? WHERE id = ?`;
        params = [nombre, asociacion_id || null, id];
        break;
        
      case 'marca':
        await ensureMarcaTipoTable();
        {
          const tipoIds = parseAssociationIds(asociacion_ids);
          if (tipoIds.length === 0) {
            return res.status(400).send('Debe seleccionar al menos un tipo para la marca');
          }

          const conn = await db.getConnection();
          try {
            await conn.beginTransaction();
            await conn.query(
              `UPDATE marca SET nombre = ?, tipo_id = ? WHERE id = ?`,
              [nombre, tipoIds[0], id]
            );

            await conn.query(`DELETE FROM marca_tipo WHERE marca_id = ?`, [id]);
            const valuesSql = tipoIds.map(() => '(?, ?)').join(', ');
            const valuesParams = tipoIds.flatMap(tipoId => [id, tipoId]);
            await conn.query(
              `INSERT INTO marca_tipo (marca_id, tipo_id) VALUES ${valuesSql}`,
              valuesParams
            );

            await conn.commit();
            return res.redirect(`/catalogos/${tabla}`);
          } catch (error) {
            await conn.rollback();
            throw error;
          } finally {
            conn.release();
          }
        }
        break;
        
      case 'modelo':
        query = `UPDATE modelo SET nombre = ?, marca_id = ? WHERE id = ?`;
        params = [nombre, asociacion_id || null, id];
        break;
        
      case 'responsable':
        query = `UPDATE responsable SET nombre = ?, sucursal_id = ? WHERE id = ?`;
        params = [nombre, asociacion_id || null, id];
        break;
        
      default:
        query = buildSafeQuery(tabla, 'update');
        params = [nombre, id];
    }
    
    await db.query(query, params);
    res.redirect(`/catalogos/${tabla}`);
  } catch (err) {
    console.error('Error en catalogos.js:', err);
    res.status(500).send('Error actualizando catálogo');
  }
});

// 📌 Eliminar registro
router.delete('/:tabla/:id/eliminar', requireAdmin, async (req, res) => {
  
  const tabla = req.params.tabla;
  const id = req.params.id;

  const tablasPermitidas = ['tipo', 'marca', 'modelo', 'responsable'];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).json({ error: 'Tabla no permitida' });
  }

  try {
    if (tabla === 'marca') {
      await ensureMarcaTipoTable();
      await db.query('DELETE FROM marca_tipo WHERE marca_id = ?', [id]);
    }
    // Eliminar registro
    const deleteQuery = buildSafeQuery(tabla, 'delete');
    const [result] = await db.query(deleteQuery, [id]);
    
    if (result.affectedRows > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Registro no encontrado' });
    }
  } catch (err) {
    console.error('Error en catalogos.js:', err);
    res.status(500).json({ error: 'Error eliminando del catálogo: ' + err.message });
  }
});

module.exports = router;
