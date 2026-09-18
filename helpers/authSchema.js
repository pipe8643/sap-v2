// helpers/authSchema.js
// Columnas que necesita el control de intentos de login y el anti-replay de MFA.

const pool = require("../config/db");

const COLUMNAS = [
  { nombre: "failed_login_attempts", definicion: "INT NOT NULL DEFAULT 0" },
  { nombre: "locked_until", definicion: "DATETIME NULL" },
  { nombre: "mfa_last_token", definicion: "VARCHAR(10) NULL" }
];

let asegurado = false;

async function ensureAuthColumns() {
  if (asegurado) {
    return;
  }

  for (const columna of COLUMNAS) {
    const [existentes] = await pool.query(
      "SHOW COLUMNS FROM usuario LIKE ?",
      [columna.nombre]
    );

    if (existentes.length === 0) {
      await pool.query(
        `ALTER TABLE usuario ADD COLUMN ${columna.nombre} ${columna.definicion}`
      );
    }
  }

  asegurado = true;
}

module.exports = {
  ensureAuthColumns
};
