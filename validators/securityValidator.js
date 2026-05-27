const { body, param, query } = require('express-validator');
const { escape } = require('html-escaper');

// Sanitización básica de entrada
const sanitizeInput = (req, res, next) => {
  // Sanitizar strings en el body
  if (req.body) {
    for (let key in req.body) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = escape(req.body[key].trim());
      }
    }
  }
  
  // Sanitizar query parameters
  if (req.query) {
    for (let key in req.query) {
      if (typeof req.query[key] === 'string') {
        req.query[key] = escape(req.query[key].trim());
      }
    }
  }
  
  next();
};

// Validaciones de autenticación
const loginValidator = [
  body('username')
    .isLength({ min: 3, max: 50 })
    .withMessage('El usuario debe tener entre 3 y 50 caracteres')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('El usuario solo puede contener letras, números y guiones bajos'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('La contraseña debe tener al menos 6 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('La contraseña debe contener al menos una mayúscula, una minúscula y un número')
];

// Validaciones de MFA
const mfaValidator = [
  body('token')
    .isLength({ min: 6, max: 6 })
    .withMessage('El código MFA debe tener 6 dígitos')
    .isNumeric()
    .withMessage('El código MFA debe contener solo números')
];

// Validaciones de inventario mejoradas
const inventarioSecurityValidator = [
  body('numero_inventario')
    .isLength({ min: 1, max: 50 })
    .withMessage('El número de inventario es obligatorio y no puede exceder 50 caracteres')
    .matches(/^[A-Z0-9_-]+$/)
    .withMessage('El número de inventario solo puede contener letras mayúsculas, números, guiones y guiones bajos'),
  
  body('tipo')
    .isInt({ min: 1 })
    .withMessage('El tipo debe ser un ID válido')
    .toInt(),
  
  body('marca')
    .isInt({ min: 1 })
    .withMessage('La marca debe ser un ID válido')
    .toInt(),
  
  body('modelo')
    .isInt({ min: 1 })
    .withMessage('El modelo debe ser un ID válido')
    .toInt(),
  
  body('cantidad')
    .isInt({ min: 1, max: 999999 })
    .withMessage('La cantidad debe ser un número entero entre 1 y 999999')
    .toInt(),
  
  body('responsable')
    .isInt({ min: 1 })
    .withMessage('El responsable debe ser un ID válido')
    .toInt(),
  
  body('serial')
    .optional()
    .isLength({ max: 100 })
    .withMessage('El serial no puede exceder 100 caracteres')
    .matches(/^[A-Za-z0-9\s\-_]+$/)
    .withMessage('El serial contiene caracteres no válidos')
];

// Validaciones de parámetros de ruta
const idValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('El ID debe ser un número entero positivo')
    .toInt()
];

// Validaciones de consultas
const queryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('La página debe ser un número entero positivo')
    .toInt(),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('El límite debe ser un número entre 1 y 100')
    .toInt()
];

// Validaciones de archivos
const fileValidator = (req, res, next) => {
  if (req.file) {
    // Verificar tipo MIME
    if (req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ error: 'Solo se permiten archivos PDF' });
    }
    
    // Verificar tamaño (10MB máximo)
    if (req.file.size > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'El archivo excede el tamaño máximo de 10MB' });
    }
    
    // Verificar nombre del archivo
    if (!/^[a-zA-Z0-9_-]+\.pdf$/.test(req.file.filename)) {
      return res.status(400).json({ error: 'Nombre de archivo inválido' });
    }
  }
  
  next();
};

module.exports = {
  sanitizeInput,
  loginValidator,
  mfaValidator,
  inventarioSecurityValidator,
  idValidator,
  queryValidator,
  fileValidator
};

