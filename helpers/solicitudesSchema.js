const pool = require("../config/db");

let ensuredTipoRequerimiento = false;

async function ensureTipoRequerimientoColumn() {
  if (ensuredTipoRequerimiento) {
    return;
  }

  const [columns] = await pool.query(
    "SHOW COLUMNS FROM solicitudes LIKE 'tipo_requerimiento'"
  );

  if (columns.length === 0) {
    await pool.query(`
      ALTER TABLE solicitudes
      ADD COLUMN tipo_requerimiento ENUM('eliminacion', 'traspaso')
      NOT NULL DEFAULT 'eliminacion'
      AFTER item_id
    `);
  }

  ensuredTipoRequerimiento = true;
}

module.exports = {
  ensureTipoRequerimientoColumn
};
