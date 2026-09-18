// middleware/csrf.js
// Doble control anti-CSRF: token sincronizado en sesión y validación de origen.
// Las peticiones multipart no traen el body parseado cuando corre el middleware
// global, así que allí solo se valida el origen y el token se comprueba con
// verificarCsrfMultipart después de multer.

const crypto = require('crypto');

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

function generarToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function comparacionSegura(a, b) {
  const bufferA = Buffer.from(String(a || ''));
  const bufferB = Buffer.from(String(b || ''));
  if (bufferA.length !== bufferB.length || bufferA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufferA, bufferB);
}

function esMultipart(req) {
  return String(req.headers['content-type'] || '').toLowerCase().startsWith('multipart/form-data');
}

function origenEsperado(req) {
  const host = req.get('x-forwarded-host') || req.get('host');
  if (!host) return null;
  const protocolo = req.protocol === 'https' ? 'https' : 'http';
  return `${protocolo}://${host}`;
}

function origenValido(req) {
  const esperado = origenEsperado(req);
  const origin = req.get('origin');
  const referer = req.get('referer');

  const permitidos = new Set([esperado].filter(Boolean));
  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',')
      .map((valor) => valor.trim())
      .filter(Boolean)
      .forEach((valor) => permitidos.add(valor));
  }

  const candidato = origin || referer;
  if (!candidato) {
    // Sin Origin ni Referer no hay forma de saber quién envía la petición.
    return false;
  }

  try {
    const url = new URL(candidato);
    return permitidos.has(`${url.protocol}//${url.host}`);
  } catch (err) {
    return false;
  }
}

function tokenRecibido(req) {
  return req.get('x-csrf-token') ||
    req.get('x-xsrf-token') ||
    (req.body && req.body._csrf) ||
    null;
}

function rechazar(req, res, motivo) {
  console.warn(`CSRF rechazado (${motivo}): ${req.method} ${req.originalUrl} desde ${req.ip}`);
  if (req.xhr || req.accepts(['html', 'json']) === 'json') {
    return res.status(403).json({ error: 'Petición no válida: token de seguridad ausente o incorrecto.' });
  }
  return res.status(403).send('Petición no válida: recarga la página e inténtalo de nuevo.');
}

function csrfProtection(req, res, next) {
  if (!req.session) {
    return next(new Error('CSRF requiere sesión inicializada'));
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = generarToken();
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (METODOS_SEGUROS.has(req.method)) {
    return next();
  }

  if (!origenValido(req)) {
    return rechazar(req, res, 'origen no permitido');
  }

  if (esMultipart(req)) {
    // El token se valida tras multer con verificarCsrfMultipart.
    return next();
  }

  if (!comparacionSegura(tokenRecibido(req), req.session.csrfToken)) {
    return rechazar(req, res, 'token inválido');
  }

  return next();
}

function verificarCsrfMultipart(req, res, next) {
  if (METODOS_SEGUROS.has(req.method)) {
    return next();
  }
  if (!comparacionSegura(tokenRecibido(req), req.session?.csrfToken)) {
    return rechazar(req, res, 'token inválido en formulario con archivos');
  }
  return next();
}

// Tras regenerar la sesión el token anterior deja de existir: hay que emitir uno
// nuevo antes de renderizar la siguiente vista.
function rotarTokenCsrf(req, res) {
  const token = generarToken();
  req.session.csrfToken = token;
  if (res) {
    res.locals.csrfToken = token;
  }
  return token;
}

module.exports = {
  csrfProtection,
  verificarCsrfMultipart,
  rotarTokenCsrf
};
