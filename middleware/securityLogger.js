const fs = require('fs');
const path = require('path');

// Crear directorio de logs si no existe
const logDir = 'logs';
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Función para escribir logs de seguridad
const writeSecurityLog = (level, message, req = null) => {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    ip: req ? req.ip : 'unknown',
    userAgent: req ? req.get('User-Agent') : 'unknown',
    userId: req && req.session ? req.session.user?.id : null,
    username: req && req.session ? req.session.user?.username : null,
    url: req ? req.originalUrl : null,
    method: req ? req.method : null
  };

  const logLine = JSON.stringify(logEntry) + '\n';
  
  // Escribir a archivo de log
  fs.appendFileSync(path.join(logDir, 'security.log'), logLine);
  
  // También escribir a consola en desarrollo
  if (process.env.NODE_ENV === 'development') {
    console.log(`[${level.toUpperCase()}] ${message}`, {
      ip: logEntry.ip,
      user: logEntry.username,
      url: logEntry.url
    });
  }
};

// Middleware para logging de intentos de acceso
const logAccessAttempt = (req, res, next) => {
  const originalSend = res.send;
  
  res.send = function(data) {
    // Log basado en el código de respuesta
    if (res.statusCode >= 400) {
      writeSecurityLog('warn', `HTTP ${res.statusCode} - ${req.method} ${req.originalUrl}`, req);
    } else if (res.statusCode >= 200 && res.statusCode < 300) {
      writeSecurityLog('info', `HTTP ${res.statusCode} - ${req.method} ${req.originalUrl}`, req);
    }
    
    originalSend.call(this, data);
  };
  
  next();
};

// Middleware para logging de intentos de autenticación
const logAuthAttempt = (req, res, next) => {
  const originalSend = res.send;
  
  res.send = function(data) {
    if (req.originalUrl.includes('/login')) {
      if (res.statusCode === 200) {
        writeSecurityLog('info', 'Login exitoso', req);
      } else if (res.statusCode === 401) {
        writeSecurityLog('warn', 'Intento de login fallido', req);
      }
    }
    
    originalSend.call(this, data);
  };
  
  next();
};

// Middleware para logging de operaciones administrativas
const logAdminOperation = (req, res, next) => {
  const originalSend = res.send;
  
  res.send = function(data) {
    if (req.originalUrl.includes('/admin/')) {
      writeSecurityLog('info', `Operación administrativa: ${req.method} ${req.originalUrl}`, req);
    }
    
    originalSend.call(this, data);
  };
  
  next();
};

// Middleware para logging de errores de seguridad
const logSecurityError = (error, req, res, next) => {
  writeSecurityLog('error', `Error de seguridad: ${error.message}`, req);
  next(error);
};

// Función para limpiar logs antiguos
const cleanOldLogs = () => {
  const logFile = path.join(logDir, 'security.log');
  
  if (fs.existsSync(logFile)) {
    const stats = fs.statSync(logFile);
    const fileSizeInMB = stats.size / (1024 * 1024);
    
    // Si el archivo es mayor a 50MB, rotarlo
    if (fileSizeInMB > 50) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const rotatedFile = path.join(logDir, `security-${timestamp}.log`);
      
      fs.renameSync(logFile, rotatedFile);
      writeSecurityLog('info', 'Log rotado automáticamente');
    }
  }
};

// Ejecutar limpieza de logs cada hora
setInterval(cleanOldLogs, 60 * 60 * 1000);

module.exports = {
  writeSecurityLog,
  logAccessAttempt,
  logAuthAttempt,
  logAdminOperation,
  logSecurityError,
  cleanOldLogs
};
