const express = require('express');
const db = require('../config/db');
const router = express.Router();

router.get('/:nombre', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  
  const nombre = req.params.nombre;
  res.render('comision-dashboard', { user: req.session.user, comision: nombre });
});
const tablasValidas = ['Almacen', 'Intendencia', 'Comunicaciones', 'Transportes', 'Sanidad'];

router.get('/:nombre', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const nombre = req.params.nombre;

  if (!tablasValidas.includes(nombre)) {
    return res.status(404).send('Comisión no encontrada');
  }

  try {
    const [rows] = await db.query(`SELECT * FROM ${nombre}`);
    res.render('comision-dashboard', { 
      user: req.session.user, 
      comision: nombre, 
      items: rows 
    });
  } catch (err) {
    // Error silencioso para seguridad
    res.status(500).send('Error al cargar datos de la comisión');
  }
});
module.exports = router;
// Mostrar lista (ya lo tienes)
router.get('/:nombre', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const nombre = req.params.nombre;
  if (!tablasValidas.includes(nombre)) return res.status(404).send('Comisión no encontrada');

  try {
    const [rows] = await db.query(`SELECT * FROM ${nombre}`);
    res.render('comision-dashboard', { 
      user: req.session.user, 
      comision: nombre, 
      items: rows 
    });
  } catch (err) {
    // Error silencioso para seguridad
    res.status(500).send('Error al cargar datos de la comisión');
  }
});

// Crear nuevo item
const { addInventarioLog } = require("../helpers/inventoryLog");

router.post('/:nombre/add', async (req, res) => {
  const nombre = req.params.nombre;
  if (!tablasValidas.includes(nombre)) return res.status(404).send('Comisión no encontrada');

  const { numero_inventario, tipo, marca, modelo, serial, cantidad, responsable } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO ${nombre} (numero_inventario, tipo, marca, modelo, serial, cantidad, responsable) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [numero_inventario, tipo, marca, modelo, serial, cantidad, responsable]
    );

    // 🔹 Guardar log
    await addInventarioLog(conn, nombre, result.insertId, "INSERT", req.session.user?.id || null, {
      new: { numero_inventario, tipo, marca, modelo, serial, cantidad, responsable }
    });

    await conn.commit();
    res.redirect(`/comision/${nombre}`);
  } catch (err) {
    await conn.rollback();
    // Error silencioso para seguridad
    res.status(500).send('Error al insertar el registro');
  } finally {
    conn.release();
  }
});


// Eliminar item
router.post('/:nombre/delete/:id', async (req, res) => {
  const nombre = req.params.nombre;
  const id = req.params.id;

  if (!tablasValidas.includes(nombre)) return res.status(404).send('Comisión no encontrada');

  try {
    await db.query(`DELETE FROM ${nombre} WHERE id = ?`, [id]);
    res.redirect(`/comision/${nombre}`);
  } catch (err) {
    // Error silencioso para seguridad
    res.status(500).send('Error al eliminar el registro');
  }
});
