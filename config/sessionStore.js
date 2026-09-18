// config/sessionStore.js
// Almacén de sesiones en MySQL: las sesiones sobreviven a reinicios y funcionan
// con varias instancias de PM2. Si la tabla no puede crearse, degrada a memoria
// para no dejar la aplicación sin login, avisando por consola.

const session = require('express-session');
const pool = require('./db');

const TABLA = 'sessions';
const INTERVALO_LIMPIEZA_MS = 15 * 60 * 1000;
// Los dashboards consultan el servidor cada pocos segundos: refrescar la caducidad
// en cada petición saturaría la tabla sin aportar nada.
const INTERVALO_MINIMO_TOUCH_MS = 60 * 1000;

class MySQLSessionStore extends session.Store {
  constructor() {
    super();
    this.listo = false;
    this.respaldoEnMemoria = new session.MemoryStore();
    this.ultimoTouch = new Map();
    this.inicializacion = this.inicializar();
  }

  async inicializar() {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ${TABLA} (
          session_id VARCHAR(128) NOT NULL PRIMARY KEY,
          expires DATETIME NOT NULL,
          data MEDIUMTEXT NOT NULL,
          INDEX idx_sessions_expires (expires)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      this.listo = true;

      const limpieza = setInterval(() => {
        this.ultimoTouch.clear();
        pool.query(`DELETE FROM ${TABLA} WHERE expires < NOW()`).catch((err) => {
          console.error('Error limpiando sesiones expiradas:', err.message);
        });
      }, INTERVALO_LIMPIEZA_MS);
      limpieza.unref();
    } catch (err) {
      console.error('⚠️  No se pudo preparar la tabla de sesiones:', err.message);
      console.error('⚠️  Las sesiones se guardarán en memoria: se perderán al reiniciar.');
    }
  }

  fechaDeExpiracion(sessionData) {
    const expiracion = sessionData?.cookie?.expires;
    if (expiracion) {
      return new Date(expiracion);
    }
    const maxAge = sessionData?.cookie?.originalMaxAge || 24 * 60 * 60 * 1000;
    return new Date(Date.now() + maxAge);
  }

  async get(sid, callback) {
    await this.inicializacion;
    if (!this.listo) return this.respaldoEnMemoria.get(sid, callback);

    try {
      const [rows] = await pool.query(
        `SELECT data FROM ${TABLA} WHERE session_id = ? AND expires > NOW()`,
        [sid]
      );
      if (rows.length === 0) return callback(null, null);
      return callback(null, JSON.parse(rows[0].data));
    } catch (err) {
      return callback(err);
    }
  }

  async set(sid, sessionData, callback) {
    await this.inicializacion;
    if (!this.listo) return this.respaldoEnMemoria.set(sid, sessionData, callback);

    try {
      await pool.query(
        `INSERT INTO ${TABLA} (session_id, expires, data) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
        [sid, this.fechaDeExpiracion(sessionData), JSON.stringify(sessionData)]
      );
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  async touch(sid, sessionData, callback) {
    await this.inicializacion;
    if (!this.listo) return this.respaldoEnMemoria.touch(sid, sessionData, callback);

    const ahora = Date.now();
    if (ahora - (this.ultimoTouch.get(sid) || 0) < INTERVALO_MINIMO_TOUCH_MS) {
      return callback(null);
    }
    this.ultimoTouch.set(sid, ahora);

    try {
      await pool.query(
        `UPDATE ${TABLA} SET expires = ? WHERE session_id = ?`,
        [this.fechaDeExpiracion(sessionData), sid]
      );
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  async destroy(sid, callback) {
    await this.inicializacion;
    if (!this.listo) return this.respaldoEnMemoria.destroy(sid, callback);

    try {
      this.ultimoTouch.delete(sid);
      await pool.query(`DELETE FROM ${TABLA} WHERE session_id = ?`, [sid]);
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }
}

module.exports = MySQLSessionStore;
