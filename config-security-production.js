// Configuración de seguridad para producción
const crypto = require('crypto');

// Generar secretos seguros si no existen
const generateSecret = (length = 64) => {
  return crypto.randomBytes(length).toString('hex');
};

// Configuración de seguridad mejorada
const securityConfig = {
  // Configuración de sesiones
  session: {
    secret: process.env.SESSION_SECRET || generateSecret(32),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000 // 24 horas
    }
  },

  // Configuración de rate limiting
  rateLimits: {
    general: {
      windowMs: 15 * 60 * 1000, // 15 minutos
      max: 100, // máximo 100 requests por IP
      message: 'Demasiadas solicitudes, intenta de nuevo más tarde'
    },
    login: {
      windowMs: 15 * 60 * 1000, // 15 minutos
      max: 5, // máximo 5 intentos por IP
      message: 'Demasiados intentos de login, intenta de nuevo en 15 minutos'
    },
    admin: {
      windowMs: 5 * 60 * 1000, // 5 minutos
      max: 20, // máximo 20 operaciones admin por IP
      message: 'Demasiadas operaciones administrativas, intenta de nuevo más tarde'
    }
  },

  // Headers de seguridad
  securityHeaders: {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      "font-src 'self' https://cdn.jsdelivr.net",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  },

  // Configuración de CORS
  cors: {
    origin: function (origin, callback) {
      // En desarrollo permitir localhost
      if (process.env.NODE_ENV === 'development') {
        return callback(null, true);
      }
      
      // En producción, definir dominios permitidos
      const allowedOrigins = process.env.ALLOWED_ORIGINS ? 
        process.env.ALLOWED_ORIGINS.split(',') : 
        ['https://tu-dominio.com'];
      
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('No permitido por CORS'));
      }
    },
    credentials: true,
    optionsSuccessStatus: 200
  },

  // Configuración de validación
  validation: {
    password: {
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: true
    },
    username: {
      minLength: 3,
      maxLength: 50,
      pattern: /^[a-zA-Z0-9_]+$/
    }
  },

  // Configuración de logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log',
    maxSize: '10m',
    maxFiles: 5
  },

  // Configuración de archivos
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
    allowedTypes: ['application/pdf'],
    uploadPath: process.env.UPLOAD_PATH || 'uploads'
  }
};

module.exports = securityConfig;
