const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Función para validar tipo de archivo
function validateFileType(file) {
  const allowedTypes = ['application/pdf'];
  const allowedExtensions = ['.pdf'];
  
  const ext = path.extname(file.originalname).toLowerCase();
  const isValidType = allowedTypes.includes(file.mimetype);
  const isValidExt = allowedExtensions.includes(ext);
  
  return isValidType && isValidExt;
}

// Función para generar nombre de archivo seguro
function generateSecureFilename(req, file, cb) {
  const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
  const ext = path.extname(file.originalname).toLowerCase();
  const filename = `${unique}${ext}`;
  
  // Validar que el nombre no contenga caracteres peligrosos
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return cb(new Error('Nombre de archivo inválido'));
  }
  
  cb(null, filename);
}

// Configuración de almacenamiento para solicitudes
const storageSolicitud = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/solicitudes";
    ensureDirectoryExists(dir);
    cb(null, dir);
  },
  filename: generateSecureFilename
});

// Configuración de almacenamiento para evidencias
const storageEvidencia = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/evidencias";
    ensureDirectoryExists(dir);
    cb(null, dir);
  },
  filename: generateSecureFilename
});

// Función para asegurar que el directorio existe
function ensureDirectoryExists(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Filtro de archivos mejorado
function secureFileFilter(req, file, cb) {
  if (validateFileType(file)) {
    cb(null, true);
  } else {
    cb(new Error('Solo se permiten archivos PDF válidos'), false);
  }
}

// Middlewares de subida con configuración de seguridad
const uploadSolicitud = multer({
  storage: storageSolicitud,
  fileFilter: secureFileFilter,
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1 // Solo un archivo por vez
  }
});

const uploadEvidencia = multer({
  storage: storageEvidencia,
  fileFilter: secureFileFilter,
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1 // Solo un archivo por vez
  }
});

module.exports = {
  uploadSolicitud,
  uploadEvidencia,
  validateFileType,
  generateSecureFilename
};
