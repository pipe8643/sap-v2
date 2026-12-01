const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const { loginValidator, mfaValidator, sanitizeInput } = require('../validators/securityValidator');
const { loginLimiter, mfaLimiter } = require('../config/security');
const { rotarTokenCsrf } = require('../middleware/csrf');
const { ensureAuthColumns } = require('../helpers/authSchema');
const { cifrarSecreto, descifrarSecreto, estaCifrado, hayClave } = require('../helpers/mfaSecret');
const { BCRYPT_ROUNDS } = require('../helpers/passwordPolicy');

// Mensaje único para cualquier fallo de credenciales: no revela si el usuario existe.
const ERROR_CREDENCIALES = 'Usuario o contraseña incorrectos';

const MAX_INTENTOS_FALLIDOS = parseInt(process.env.MAX_LOGIN_ATTEMPTS, 10) || 5;
const MINUTOS_BLOQUEO = parseInt(process.env.LOGIN_LOCK_MINUTES, 10) || 15;

// Hash descartable para gastar el mismo tiempo cuando el usuario no existe.
const HASH_SENUELO = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.eTaDSZjVBXfmwuMWIqLFBFMwzYKKl3W';

let columnasAuthDisponibles = null;

async function asegurarColumnasAuth() {
  if (columnasAuthDisponibles !== null) {
    return columnasAuthDisponibles;
  }
  try {
    await ensureAuthColumns();
    columnasAuthDisponibles = true;
  } catch (err) {
    console.error('⚠️  No se pudieron preparar las columnas de control de acceso:', err.message);
    console.error('⚠️  El bloqueo por intentos fallidos y el anti-replay de MFA quedan desactivados.');
    columnasAuthDisponibles = false;
  }
  return columnasAuthDisponibles;
}

// Regenera el identificador de sesión (evita fijación de sesión) conservando los
// datos que ya se habían guardado y emitiendo un token CSRF nuevo.
function regenerarSesion(req, res) {
  return new Promise((resolve, reject) => {
    const datosPrevios = { user: req.session.user, isAuthenticated: req.session.isAuthenticated };
    req.session.regenerate((err) => {
      if (err) return reject(err);
      if (datosPrevios.user) req.session.user = datosPrevios.user;
      if (datosPrevios.isAuthenticated) req.session.isAuthenticated = datosPrevios.isAuthenticated;
      rotarTokenCsrf(req, res);
      resolve();
    });
  });
}

// Con almacén externo (MySQL) hay que persistir antes de un redirect: si no,
// la siguiente petición puede llegar antes de que el SET termine y la sesión
// aparece vacía → vuelta al login.
function guardarSesion(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

async function autenticarTrasMfa(req, res, dbUser) {
  await regenerarSesion(req, res);
  req.session.isAuthenticated = true;
  req.session.user.acepto_politicas = Number(dbUser.acepto_politicas) === 1 ? 1 : 0;
  await guardarSesion(req);

  if (req.session.user.acepto_politicas === 0) {
    return res.redirect('/politicas');
  }
  if (dbUser.rol_id === 1) {
    return res.redirect('/admin/dashboard');
  }
  if (dbUser.rol_id === 2) {
    return res.redirect('/presidente/dashboard');
  }
  return res.redirect('/auth/login');
}

async function registrarFalloDeLogin(userId, username) {
  if (!(await asegurarColumnasAuth())) return;

  await db.execute(
    'UPDATE usuario SET failed_login_attempts = failed_login_attempts + 1 WHERE id = ?',
    [userId]
  );

  // Al bloquear se reinicia el contador: el siguiente ciclo vuelve a exigir el
  // número completo de fallos en lugar de bloquear en cada intento posterior.
  const [resultado] = await db.execute(
    `UPDATE usuario
     SET locked_until = DATE_ADD(NOW(), INTERVAL ? MINUTE),
         failed_login_attempts = 0
     WHERE id = ? AND failed_login_attempts >= ?`,
    [MINUTOS_BLOQUEO, userId, MAX_INTENTOS_FALLIDOS]
  );

  if (resultado.affectedRows > 0) {
    console.warn(`Cuenta ${username} bloqueada ${MINUTOS_BLOQUEO} minutos tras ${MAX_INTENTOS_FALLIDOS} intentos fallidos`);
  }
}

async function limpiarFallosDeLogin(userId) {
  if (!(await asegurarColumnasAuth())) return;
  await db.execute(
    'UPDATE usuario SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
    [userId]
  );
}

function estaBloqueado(user) {
  return user.locked_until && new Date(user.locked_until) > new Date();
}

// Devuelve el secreto en claro y lo migra a formato cifrado si aún estaba en texto plano.
async function obtenerSecretoMfa(dbUser) {
  const secreto = descifrarSecreto(dbUser.mfa_secret);

  if (hayClave() && !estaCifrado(dbUser.mfa_secret)) {
    await db.execute('UPDATE usuario SET mfa_secret = ? WHERE id = ?', [
      cifrarSecreto(secreto),
      dbUser.id
    ]);
  }

  return secreto;
}

// =======================
// GET Login form
// =======================
router.get('/login', (req, res) => {
  res.render('login'); // views/login.ejs
});

// =======================
// POST Login
// =======================
router.post('/login', loginLimiter, sanitizeInput, loginValidator, async (req, res) => {
  const { username, password } = req.body;

  // Verificar errores de validación
  const errors = require('express-validator').validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).render('login', { error: ERROR_CREDENCIALES });
  }

  try {
    await asegurarColumnasAuth();

    const [rows] = await db.execute(
      `SELECT u.*, 
              r.nombre AS rol_nombre, 
              c.nombre AS comision_nombre, 
              s.nombre AS sucursal_nombre
       FROM usuario u
       LEFT JOIN rol r ON u.rol_id = r.id
       LEFT JOIN comision c ON u.comision_id = c.id
       LEFT JOIN sucursal s ON u.sucursal_id = s.id
       WHERE u.username = ?`,
      [username]
    );

    if (rows.length === 0) {
      // Se compara contra un hash señuelo para que el tiempo de respuesta no
      // delate si el usuario existe.
      await bcrypt.compare(password, HASH_SENUELO);
      console.warn(`Login fallido (usuario inexistente) desde ${req.ip}`);
      return res.status(401).render('login', { error: ERROR_CREDENCIALES });
    }

    const user = rows[0];

    if (estaBloqueado(user)) {
      console.warn(`Login rechazado: cuenta ${user.username} bloqueada temporalmente (IP ${req.ip})`);
      return res.status(401).render('login', { error: ERROR_CREDENCIALES });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      await registrarFalloDeLogin(user.id, user.username);
      console.warn(`Login fallido para ${user.username} desde ${req.ip}`);
      return res.status(401).render('login', { error: ERROR_CREDENCIALES });
    }

    await limpiarFallosDeLogin(user.id);

    // Sesión nueva en cuanto se acredita la contraseña.
    await regenerarSesion(req, res);

    // Guardar datos en sesión
    req.session.user = {
      id: user.id,
      username: user.username,
      rol_id: user.rol_id,
      rol: user.rol_nombre,
      comision_id: user.comision_id,
      comision: user.comision_nombre,
      sucursal_id: user.sucursal_id,
      sucursal: user.sucursal_nombre,
      acepto_politicas: user.acepto_politicas || 0
    };

    // MFA pendiente o ausente → pantalla de alta.
    // Si ya hay secreto guardado pero aún no confirmado, se REUTILIZA: generar uno
    // nuevo en cada login invalidaba el QR ya escaneado en el teléfono.
    if (!user.mfa_enabled) {
      let otpauthUrl;

      if (user.mfa_secret) {
        const secretoExistente = await obtenerSecretoMfa(user);
        otpauthUrl = speakeasy.otpauthURL({
          secret: secretoExistente,
          encoding: 'base32',
          label: `Sap COEEJ (${user.username})`
        });
      } else {
        const secret = speakeasy.generateSecret({
          name: `Sap COEEJ (${user.username})`
        });
        await db.execute(
          'UPDATE usuario SET mfa_secret = ? WHERE id = ?',
          [cifrarSecreto(secret.base32), user.id]
        );
        otpauthUrl = secret.otpauth_url;
      }

      const qr = await qrcode.toDataURL(otpauthUrl);
      return res.render('mfa-setup', { qr, error: null });
    }

    return res.render('mfa', { error: null });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).send('Error al iniciar sesión');
  }
});

// =======================
// POST Setup MFA (primer código tras escanear QR)
// =======================
router.post('/setup-mfa', mfaLimiter, sanitizeInput, mfaValidator, async (req, res) => {
  const { token } = req.body;
  const userSession = req.session.user;

  if (!userSession) return res.status(401).send('Sesión expirada');

  try {
    const [rows] = await db.execute('SELECT * FROM usuario WHERE id = ?', [
      userSession.id
    ]);
    const dbUser = rows[0];
    if (!dbUser) return res.status(401).send('Sesión expirada');

    const secreto = await obtenerSecretoMfa(dbUser);

    const verified = speakeasy.totp.verify({
      secret: secreto,
      encoding: 'base32',
      token,
      window: 1
    });

    if (!verified) {
      const otpauthUrl = speakeasy.otpauthURL({
        secret: secreto,
        encoding: 'base32',
        label: `Sap COEEJ (${dbUser.username})`
      });
      const qr = await qrcode.toDataURL(otpauthUrl);
      console.warn(`Alta de MFA fallida para ${dbUser.username} desde ${req.ip}`);
      return res.status(401).render('mfa-setup', { qr, error: 'Código inválido, intenta de nuevo.' });
    }

    // Activar MFA en BD
    await db.execute('UPDATE usuario SET mfa_enabled = 1 WHERE id = ?', [dbUser.id]);
    if (await asegurarColumnasAuth()) {
      await db.execute('UPDATE usuario SET mfa_last_token = ? WHERE id = ?', [token, dbUser.id]);
    }

    return autenticarTrasMfa(req, res, dbUser);
  } catch (err) {
    console.error('Error configurando MFA:', err);
    res.status(500).send('Error configurando MFA');
  }
});

// =======================
// POST Verify MFA (login recurrente)
// =======================
router.post('/verify-mfa', mfaLimiter, sanitizeInput, mfaValidator, async (req, res) => {
  const { token } = req.body;
  const userSession = req.session.user;

  if (!userSession) return res.status(401).send('Sesión expirada');

  try {
    const [rows] = await db.execute('SELECT * FROM usuario WHERE id = ?', [
      userSession.id
    ]);
    const dbUser = rows[0];
    if (!dbUser) return res.status(401).send('Sesión expirada');

    const secreto = await obtenerSecretoMfa(dbUser);

    // Un código TOTP sigue siendo válido durante su ventana: no se acepta dos veces.
    if (dbUser.mfa_last_token && dbUser.mfa_last_token === token) {
      console.warn(`Código MFA reutilizado para ${dbUser.username} desde ${req.ip}`);
      return res.status(401).render('mfa', { error: 'Código MFA ya utilizado, espera el siguiente' });
    }

    const verified = speakeasy.totp.verify({
      secret: secreto,
      encoding: 'base32',
      token,
      window: 1
    });

    if (!verified) {
      console.warn(`Código MFA inválido para ${dbUser.username} desde ${req.ip}`);
      return res.status(401).render('mfa', { error: 'Código MFA inválido' });
    }

    if (await asegurarColumnasAuth()) {
      await db.execute('UPDATE usuario SET mfa_last_token = ? WHERE id = ?', [token, dbUser.id]);
    }

    return autenticarTrasMfa(req, res, dbUser);
  } catch (err) {
    console.error('Error verificando MFA:', err);
    res.status(500).send('Error verificando MFA');
  }
});


// =======================
// Logout
// =======================
// Solo por POST: un GET puede dispararse desde cualquier sitio y cerrar la sesión.
router.post('/logout', async (req, res) => {
  try {
    if (!req.session) {
      return res.redirect('/auth/login');
    }

    const userId = req.session.user?.id;
    if (userId) {
      // Las políticas se vuelven a aceptar en cada inicio de sesión.
      await db.query('UPDATE usuario SET acepto_politicas = 0 WHERE id = ?', [userId]);
    }

    req.session.destroy((err) => {
      if (err) {
        console.error('Error destruyendo la sesión:', err);
      }
      res.clearCookie(process.env.SESSION_COOKIE_NAME || 'sap.sid');
      res.redirect('/auth/login');
    });
  } catch (err) {
    console.error('Error al cerrar sesión:', err);
    res.status(500).send("Error al cerrar sesión");
  }
});


module.exports = router;
