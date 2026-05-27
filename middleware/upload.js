const multer = require("multer");
const path = require("path");
const fs = require("fs");

// ========================
// Función para validar tipo de archivo
// ========================
function validateFileType(file) {
  const allowedTypes = ['application/pdf'];
  const allowedExtensions = ['.pdf'];
  
  const ext = path.extname(file.originalname).toLowerCase();
  const isValidType = allowedTypes.includes(file.mimetype);
  const isValidExt = allowedExtensions.includes(ext);
  
  return isValidType && isValidExt;
}

// ========================
// Función para generar nombre de archivo seguro
// ========================
function sanitizeBaseName(originalName) {
  const withoutExt = path.parse(String(originalName || "")).name || "documento";
  const normalized = withoutExt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_\.\-]+|[_\.\-]+$/g, "");

  const safe = normalized || "documento";
  return safe.slice(0, 80);
}

function getUploadDirectoryByFieldName(fieldName) {
  if (fieldName === "pdf_solicitud") return "uploads/solicitudes";
  if (fieldName === "pdf_destruccion") return "uploads/evidencias";
  if (fieldName === "pdf_acta") return "uploads/actas-revista";
  return "uploads";
}

function getProcessLabelByFieldName(fieldName) {
  if (fieldName === "pdf_solicitud") return "solicitud";
  if (fieldName === "pdf_destruccion") return "evidencia";
  if (fieldName === "pdf_acta") return "acta";
  return "archivo";
}

function buildVersionedFilename(directory, safeBaseName, ext, processLabel, userId, comisionId) {
  let version = 2;
  while (version <= 9999) {
    const candidate = `${safeBaseName}_proc-${processLabel}_u${userId}_c${comisionId}_v${version}${ext}`;
    if (!fs.existsSync(path.join(directory, candidate))) {
      return candidate;
    }
    version += 1;
  }
  return `${safeBaseName}_proc-${processLabel}_u${userId}_c${comisionId}_vmax${ext}`;
}

function generateSecureFilename(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const safeBaseName = sanitizeBaseName(file.originalname);
  const directory = getUploadDirectoryByFieldName(file.fieldname);
  const processLabel = getProcessLabelByFieldName(file.fieldname);
  ensureDirectoryExists(directory);

  let filename = `${safeBaseName}${ext}`;
  const candidatePath = path.join(directory, filename);

  // Si ya existe un archivo con ese nombre, agrega identificador del proceso.
  if (fs.existsSync(candidatePath)) {
    const userId = req?.session?.user?.id || 0;
    const comisionId = req?.session?.user?.comision_id || 0;
    filename = buildVersionedFilename(
      directory,
      safeBaseName,
      ext,
      processLabel,
      userId,
      comisionId
    );
  }
  
  // Validar que el nombre no contenga caracteres peligrosos
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return cb(new Error('Nombre de archivo inválido'));
  }
  
  cb(null, filename);
}

// ========================
// Función para asegurar que el directorio existe
// ========================
function ensureDirectoryExists(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// ========================
// Almacenamiento: Solicitudes
// ========================
const storageSolicitud = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/solicitudes";
    ensureDirectoryExists(dir);
    cb(null, dir);
  },
  filename: generateSecureFilename
});

// ========================
// Almacenamiento: Evidencias
// ========================
const storageEvidencia = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/evidencias";
    ensureDirectoryExists(dir);
    cb(null, dir);
  },
  filename: generateSecureFilename
});

// ========================
// Almacenamiento: Actas de revista
// ========================
const storageActaRevista = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "uploads/actas-revista";
    ensureDirectoryExists(dir);
    cb(null, dir);
  },
  filename: generateSecureFilename
});

// ========================
// Filtro de archivos mejorado
// ========================
function secureFileFilter(req, file, cb) {
  if (validateFileType(file)) {
    cb(null, true);
  } else {
    cb(new Error('Solo se permiten archivos PDF válidos'), false);
  }
}

// ========================
// Middlewares de subida con configuración de seguridad
// ========================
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

const uploadActaRevista = multer({
  storage: storageActaRevista,
  fileFilter: secureFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1 // Solo un archivo por vez
  }
});

// ========================
// Exportar
// ========================
module.exports = {
  uploadSolicitud,
  uploadEvidencia,
  uploadActaRevista,
  validateFileType,
  generateSecureFilename
};
