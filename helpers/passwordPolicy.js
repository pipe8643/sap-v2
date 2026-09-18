// helpers/passwordPolicy.js
// Política de contraseñas y coste de hashing compartidos por los módulos que crean usuarios.

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

function esPasswordFuerte(password) {
  const valor = String(password || '');

  if (valor.length < MIN_PASSWORD_LENGTH || valor.length > MAX_PASSWORD_LENGTH) {
    return false;
  }

  return /[a-z]/.test(valor) &&
    /[A-Z]/.test(valor) &&
    /\d/.test(valor) &&
    /[^A-Za-z0-9]/.test(valor);
}

module.exports = {
  BCRYPT_ROUNDS,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  esPasswordFuerte
};
