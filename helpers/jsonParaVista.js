// helpers/jsonParaVista.js
// Serializa datos para incrustarlos dentro de <script> sin permitir que un valor
// de la base de datos cierre la etiqueta e inyecte HTML.

function jsonParaVista(valor) {
  return JSON.stringify(valor === undefined ? null : valor)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

module.exports = {
  jsonParaVista
};
