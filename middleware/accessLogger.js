const pool = require("../config/db");

const LONGITUD_MAXIMA_RUTA = 255;

function accessLogger(req, res, next) {
  const usuarioId = req.session?.user?.id || null;
  // Sin la cadena de consulta: puede llevar identificadores o mensajes de estado.
  const ruta = String(req.originalUrl || '').split('?')[0].slice(0, LONGITUD_MAXIMA_RUTA);
  const metodo = req.method;
  // req.ip respeta trust proxy; leer X-Forwarded-For a mano permite falsear el origen.
  const ip = req.ip;

  // El registro no debe retrasar la respuesta ni romperla si la base de datos falla.
  pool.query(
    "INSERT INTO access_logs (usuario_id, ruta, metodo, ip) VALUES (?, ?, ?, ?)",
    [usuarioId, ruta, metodo, ip]
  ).catch((err) => {
    console.error("Error guardando log de acceso:", err.message);
  });

  next();
}

module.exports = accessLogger;
