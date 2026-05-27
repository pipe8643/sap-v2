const { body } = require("express-validator");

const inventarioValidator = [
  body("numero_inventario")
    .notEmpty().withMessage("Número de inventario es obligatorio"),

  body("tipo")
    .isInt({ min: 1 }).withMessage("Tipo debe ser un ID válido"),

  body("marca")
    .isInt({ min: 1 }).withMessage("Marca debe ser un ID válido"),

  body("modelo")
    .isInt({ min: 1 }).withMessage("Modelo debe ser un ID válido"),

  body("cantidad")
    .isInt({ min: 1 }).withMessage("Cantidad debe ser un entero positivo"),

  body("responsable")
    .isInt({ min: 1 }).withMessage("Responsable debe ser un ID válido"),

  body("sucursal_id")
    .isInt({ min: 1 }).withMessage("Sucursal debe ser un ID válido"),
];

module.exports = inventarioValidator;
