const pool = require("../config/db");

async function accessLogger(req, res, next) {
  try {
    // Guardamos datos de la petición
    const usuarioId = req.session?.user?.id || null;
    const ruta = req.originalUrl;
    const metodo = req.method;
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;

    await pool.query(
      "INSERT INTO access_logs (usuario_id, ruta, metodo, ip) VALUES (?, ?, ?, ?)",
      [usuarioId, ruta, metodo, ip]
    );
  } catch (err) {
    console.error("Error guardando log de acceso:", err);
    // ⚠️ Importante: no interrumpir el flujo aunque falle el log
  }
  next();
}

module.exports = accessLogger;
