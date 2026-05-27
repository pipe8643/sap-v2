// helpers/inventoryLog.js
const pool = require("../config/db");

// Mapa de comision_id -> tabla real
const TABLAS_COMISION = {
  5: "Almacen",
  4: "Comunicaciones",
  3: "Intendencia",
  2: "Sanidad",
  1: "Transportes"
};

// Función para registrar log en inventario_logs
async function addInventarioLog(conn, tabla, inventarioId, accion, usuarioId, detalle = null) {
  const sql = `
    INSERT INTO inventario_logs (tabla, inventario_id, accion, usuario_id, detalle)
    VALUES (?, ?, ?, ?, ?)
  `;
  const detalleJson = detalle ? JSON.stringify(detalle) : null;
  await conn.query(sql, [tabla, inventarioId, accion, usuarioId, detalleJson]);
}

// Obtener nombre de tabla desde comision_id
function getTableByComisionId(comisionId) {
  return TABLAS_COMISION[comisionId] || null;
}

module.exports = {
  addInventarioLog,
  getTableByComisionId
};
