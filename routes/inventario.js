const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { validationResult } = require("express-validator");
const inventarioValidator = require("../validators/inventarioValidator");
const { addInventarioLog, getTableByComisionId } = require("../helpers/inventoryLog");
const { requirePresidente, requireAdmin } = require("../middleware/auth");

// Diccionario de áreas → nombre de tabla real
const tablas = {
  almacen: "Almacen",
  comunicaciones: "Comunicaciones",
  intendencia: "Intendencia",
  sanidad: "Sanidad",
  transportes: "Transportes"
};

// ========================
// CONSULTAR INVENTARIO
// ========================
router.get("/", requireAdmin, async (req, res) => {
  try {
    const { area, tipo, marca, responsable, sucursal } = req.query;

    const tableName = tablas[area];
    if (!tableName) {
      return res.status(400).json({ error: "Área no válida" });
    }

    let query = `
      SELECT c.id, c.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             c.serial, c.cantidad,
             r.nombre AS responsable, s.nombre AS sucursal
      FROM ${tableName} c
      LEFT JOIN tipo t ON c.tipo = t.id
      LEFT JOIN marca m ON c.marca = m.id
      LEFT JOIN modelo mo ON c.modelo = mo.id
      LEFT JOIN responsable r ON c.responsable = r.id
      LEFT JOIN sucursal s ON c.sucursal_id = s.id
      WHERE 1=1
    `;

    const params = [];

    if (tipo) {
      query += " AND c.tipo = ?";
      params.push(tipo);
    }
    if (marca) {
      query += " AND c.marca = ?";
      params.push(marca);
    }
    if (responsable) {
      query += " AND c.responsable = ?";
      params.push(responsable);
    }
    if (sucursal) {
      query += " AND c.sucursal_id = ?";
      params.push(sucursal);
    }

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error en inventario.js:', err);
    res.status(500).json({ error: "Error consultando inventario" });
  }
});

// ========================
// CREAR INVENTARIO
// ========================
router.post("/inventario/:tabla/nuevo", requireAdmin, inventarioValidator, async (req, res) => {
  const { tabla } = req.params;
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  // Validar tabla
  const tablasPermitidas = ["Transportes", "Sanidad", "Intendencia", "Comunicaciones", "Almacen"];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).json({ error: "Tabla inválida" });
  }

  try {
    const [result] = await pool.query("INSERT INTO ?? SET ?", [tabla, req.body]);
    const newId = result.insertId;

    // Guardar log
    await pool.query(
      "INSERT INTO inventario_logs (tabla, inventario_id, accion, usuario_id, detalle) VALUES (?, ?, 'INSERT', ?, ?)",
      [tabla, newId, req.user?.id || null, JSON.stringify(req.body)]
    );

    res.json({ success: true, message: `Inventario agregado a ${tabla} con éxito` });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ error: "El número de inventario ya existe" });
    }
    res.status(500).json({ error: "Error al insertar inventario" });
  }
});

// ========================
// ACTUALIZAR INVENTARIO
// ========================
router.put("/inventario/:tabla/:id", requireAdmin, async (req, res) => {
  const { tabla, id } = req.params;
  const { numero_inventario, cantidad, ...resto } = req.body;

  // Validar ID
  if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
    return res.status(400).json({ error: "ID inválido" });
  }

  // Validar tabla
  const tablasPermitidas = ["Transportes", "Sanidad", "Intendencia", "Comunicaciones", "Almacen"];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).json({ error: "Tabla inválida" });
  }

  try {
    const [rows] = await pool.query("SELECT numero_inventario FROM ?? WHERE id = ?", [tabla, parseInt(id)]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Inventario no encontrado" });
    }

    if (numero_inventario && numero_inventario !== rows[0].numero_inventario) {
      return res.status(400).json({ error: "El número de inventario no se puede modificar" });
    }

    if (cantidad !== undefined && cantidad < 0) {
      return res.status(400).json({ error: "La cantidad no puede ser negativa" });
    }

    await pool.query("UPDATE ?? SET ? WHERE id = ?", [tabla, resto, parseInt(id)]);

    await pool.query(
      "INSERT INTO inventario_logs (tabla, inventario_id, accion, usuario_id, detalle) VALUES (?, ?, 'UPDATE', ?, ?)",
      [tabla, parseInt(id), req.user?.id || null, JSON.stringify(req.body)]
    );

    res.json({ success: true, message: "Inventario actualizado con éxito" });
  } catch (err) {
    console.error('Error en inventario.js:', err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// ========================
// ELIMINAR INVENTARIO
// ========================
router.delete("/inventario/:tabla/:id", requireAdmin, async (req, res) => {
  const { tabla, id } = req.params;

  // Validar ID
  if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
    return res.status(400).json({ error: "ID inválido" });
  }

  // Validar tabla
  const tablasPermitidas = ["Transportes", "Sanidad", "Intendencia", "Comunicaciones", "Almacen"];
  if (!tablasPermitidas.includes(tabla)) {
    return res.status(400).json({ error: "Tabla inválida" });
  }

  try {
    const [rows] = await pool.query("SELECT * FROM ?? WHERE id = ?", [tabla, parseInt(id)]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Inventario no encontrado" });
    }

    await pool.query("DELETE FROM ?? WHERE id = ?", [tabla, parseInt(id)]);

    await pool.query(
      "INSERT INTO inventario_logs (tabla, inventario_id, accion, usuario_id, detalle) VALUES (?, ?, 'DELETE', ?, ?)",
      [tabla, parseInt(id), req.user?.id || null, JSON.stringify(rows[0])]
    );

    res.json({ success: true, message: "Inventario eliminado con éxito" });
  } catch (err) {
    console.error('Error en inventario.js:', err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

//========================
//Agregar un item Log
//========================
router.post("/agregar", requirePresidente, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const user = req.session.user;
    const tableName = getTableByComisionId(user.comision_id);
    if (!tableName) throw new Error("Comisión inválida");

    const { numero_inventario, tipo, marca, modelo, serial, cantidad } = req.body;

    const [result] = await conn.query(
      `INSERT INTO \`${tableName}\` (numero_inventario, tipo, marca, modelo, serial, cantidad)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [numero_inventario, tipo, marca, modelo, serial, cantidad]
    );

    // Log de la acción
    await addInventarioLog(conn, tableName, result.insertId, "INSERT", user.id, {
      new: { numero_inventario, tipo, marca, modelo, serial, cantidad }
    });

    await conn.commit();
    res.redirect("/inventario");
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Error al agregar item");
  } finally {
    conn.release();
  }
});
//==========================
//Editar un Item Log
//==========================
router.post("/:id/editar", requirePresidente, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const user = req.session.user;
    const { id } = req.params;
    const tableName = getTableByComisionId(user.comision_id);

    const [rows] = await conn.query(`SELECT * FROM \`${tableName}\` WHERE id = ? FOR UPDATE`, [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).send("Ítem no encontrado");
    }
    const before = rows[0];

    const { numero_inventario, tipo, marca, modelo, serial, cantidad } = req.body;

    await conn.query(
      `UPDATE \`${tableName}\`
       SET numero_inventario = ?, tipo = ?, marca = ?, modelo = ?, serial = ?, cantidad = ?
       WHERE id = ?`,
      [numero_inventario, tipo, marca, modelo, serial, cantidad, id]
    );

    const [afterRows] = await conn.query(`SELECT * FROM \`${tableName}\` WHERE id = ?`, [id]);
    const after = afterRows[0];

    // Log de la acción
    await addInventarioLog(conn, tableName, id, "UPDATE", user.id, { before, after });

    await conn.commit();
    res.redirect("/inventario");
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Error al editar item");
  } finally {
    conn.release();
  }
});
//=========================
//Eliminar un item con Log
//=========================
router.post("/:id/eliminar", requireAdmin, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const admin = req.session.user;
    const { id } = req.params;
    const tableName = getTableByComisionId(admin.comision_id);

    const [rows] = await conn.query(`SELECT * FROM \`${tableName}\` WHERE id = ? FOR UPDATE`, [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).send("Ítem no encontrado");
    }
    const before = rows[0];

    await conn.query(`UPDATE \`${tableName}\` SET activo = 0 WHERE id = ?`, [id]);

    // Log de la acción
    await addInventarioLog(conn, tableName, id, "DELETE", admin.id, { before });

    await conn.commit();
    res.redirect("/inventario");
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Error al eliminar item");
  } finally {
    conn.release();
  }
});


module.exports = router;
