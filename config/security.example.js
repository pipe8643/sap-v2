// Copiar a config/security.js: cp config/security.example.js config/security.js

const rateLimit = require('express-rate-limit');

// El rate limiting solo se desactiva con una variable explícita, nunca por NODE_ENV:
// así un despliegue que olvide NODE_ENV=production sigue protegido.
const rateLimitDesactivado = process.env.DISABLE_RATE_LIMIT === 'true';

const RUTAS_DE_POLLING = [
  '/solicitudes/api/',
  '/api/realtime/',
  '/api/dashboard/'
];

const esRutaDePolling = (ruta) => RUTAS_DE_POLLING.some((prefijo) => ruta.startsWith(prefijo));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    error: 'Demasiados intentos de login, intenta de nuevo en 15 minutos'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => rateLimitDesactivado
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: {
    error: 'Demasiadas solicitudes, intenta de nuevo más tarde'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => rateLimitDesactivado
});

// Los dashboards consultan estas rutas cada pocos segundos: límite alto, pero límite.
const pollingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3000,
  message: {
    error: 'Demasiadas consultas de actualización, espera un momento'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => rateLimitDesactivado
});

const adminLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 100,
  message: {
    error: 'Demasiadas operaciones administrativas, intenta de nuevo más tarde'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => rateLimitDesactivado
});

const mfaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    error: 'Demasiados intentos de MFA, intenta de nuevo más tarde'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const securityHeaders = (req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // 'unsafe-inline' sigue siendo necesario mientras las vistas tengan scripts y
  // estilos embebidos; sustituirlo por nonces requiere extraerlos a archivos.
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; " +
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; " +
    "img-src 'self' data:; " +
    "font-src 'self' https://cdn.jsdelivr.net; " +
    "connect-src 'self'; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self'; " +
    "frame-ancestors 'none';"
  );

  res.removeHeader('X-Powered-By');
  next();
};

const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((valor) => valor.trim())
      .filter(Boolean);

    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('No permitido por CORS'));
  },
  credentials: true
};

module.exports = {
  loginLimiter,
  generalLimiter,
  pollingLimiter,
  adminLimiter,
  mfaLimiter,
  esRutaDePolling,
  securityHeaders,
  corsOptions
};
