// helpers/mfaSecret.js
// Cifra el secreto TOTP antes de guardarlo. Los secretos guardados en claro por
// versiones anteriores se siguen leyendo y se re-cifran en el siguiente login.

const crypto = require('crypto');

const PREFIJO = 'enc:v1:';
const ALGORITMO = 'aes-256-gcm';

function obtenerClave() {
  const valor = process.env.MFA_ENCRYPTION_KEY;
  if (!valor) return null;

  const clave = /^[0-9a-fA-F]{64}$/.test(valor)
    ? Buffer.from(valor, 'hex')
    : Buffer.from(valor, 'base64');

  if (clave.length !== 32) {
    throw new Error('MFA_ENCRYPTION_KEY debe ser de 32 bytes (64 caracteres hex o base64)');
  }
  return clave;
}

function hayClave() {
  return obtenerClave() !== null;
}

function estaCifrado(valor) {
  return typeof valor === 'string' && valor.startsWith(PREFIJO);
}

function cifrarSecreto(secretoEnClaro) {
  const clave = obtenerClave();
  if (!clave) return secretoEnClaro;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITMO, clave, iv);
  const cifrado = Buffer.concat([cipher.update(String(secretoEnClaro), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIJO}${iv.toString('base64')}:${tag.toString('base64')}:${cifrado.toString('base64')}`;
}

function descifrarSecreto(valorGuardado) {
  if (!estaCifrado(valorGuardado)) {
    return valorGuardado;
  }

  const clave = obtenerClave();
  if (!clave) {
    throw new Error('Falta MFA_ENCRYPTION_KEY para descifrar el secreto MFA');
  }

  const [ivB64, tagB64, datosB64] = valorGuardado.slice(PREFIJO.length).split(':');
  const decipher = crypto.createDecipheriv(ALGORITMO, clave, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));

  return Buffer.concat([
    decipher.update(Buffer.from(datosB64, 'base64')),
    decipher.final()
  ]).toString('utf8');
}

module.exports = {
  cifrarSecreto,
  descifrarSecreto,
  estaCifrado,
  hayClave
};
