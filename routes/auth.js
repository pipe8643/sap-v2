const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const { loginValidator, mfaValidator, sanitizeInput } = require('../validators/securityValidator');
const { loginLimiter, mfaLimiter } = require('../config/security');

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
    return res.render('login', { 
      error: 'Datos de entrada inválidos: ' + errors.array().map(e => e.msg).join(', ')
    });
  }

  try {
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
      return res.render('login', { error: 'Usuario no encontrado' });
    }

    const user = rows[0];

    // Verificar password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.render('login', { error: 'Contraseña incorrecta' });
    }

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

    // Si no tiene MFA configurado → iniciar setup
    if (!user.mfa_enabled || !user.mfa_secret) {
      const secret = speakeasy.generateSecret({
        name: `Sap COEEJ (${user.username})`
      });

      await db.execute(
        'UPDATE usuario SET mfa_secret = ? WHERE id = ?',
        [secret.base32, user.id]
      );

      qrcode.toDataURL(secret.otpauth_url, (err, data_url) => {
        if (err) return res.status(500).send('Error generando QR');
        return res.render('mfa-setup', { qr: data_url, error: null });
      });
    } else {
      return res.render('mfa', { error: null });
    }
  } catch (err) {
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

    const verified = speakeasy.totp.verify({
      secret: dbUser.mfa_secret,
      encoding: 'base32',
      token,
      window: 1
    });

    if (!verified) {
      const otpauthUrl = speakeasy.otpauthURL({
        secret: dbUser.mfa_secret,
        encoding: 'base32',
        label: `Sap COEEJ (${dbUser.username})`
      });
      const qr = await qrcode.toDataURL(otpauthUrl);
      return res.render('mfa-setup', { qr, error: 'Código inválido, intenta de nuevo.' });
    }

    // Activar MFA en BD
    await db.execute('UPDATE usuario SET mfa_enabled = 1 WHERE id = ?', [dbUser.id]);

    req.session.isAuthenticated = true;
    req.session.user.acepto_politicas = Number(dbUser.acepto_politicas) === 1 ? 1 : 0;

    // ✅ Verificar políticas
    if (req.session.user.acepto_politicas === 0) {
      return res.redirect('/politicas');
    }

    // ✅ Redirigir según rol
    if (dbUser.rol_id === 1) {
      return res.redirect('/admin/dashboard');
    } else if (dbUser.rol_id === 2) {
      return res.redirect('/presidente/dashboard');
    } else {
      return res.redirect('/auth/login');
    }
  } catch (err) {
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

    const verified = speakeasy.totp.verify({
      secret: dbUser.mfa_secret,
      encoding: 'base32',
      token,
      window: 1
    });

    if (!verified) {
      return res.render('mfa', { error: 'Código MFA inválido' });
    }

    req.session.isAuthenticated = true;
    req.session.user.acepto_politicas = Number(dbUser.acepto_politicas) === 1 ? 1 : 0;

    // ✅ Verificar políticas
    if (req.session.user.acepto_politicas === 0) {
      return res.redirect('/politicas');
    }

    // ✅ Redirigir según rol
    if (dbUser.rol_id === 1) {
      return res.redirect('/admin/dashboard');
    } else if (dbUser.rol_id === 2) {
      return res.redirect('/presidente/dashboard');
    } else {
      return res.redirect('/auth/login');
    }
  } catch (err) {
    res.status(500).send('Error verificando MFA');
  }
});


// =======================
// Logout
// =======================
// Cerrar sesión
router.get('/logout', async (req, res) => {
  try {
    if (req.session) {
      if (req.session.user && req.session.user.id) {
        const userId = req.session.user.id;

        // ✅ Aquí actualizamos acepto_politicas a 0
        await db.query('UPDATE usuario SET acepto_politicas = 0 WHERE id = ?', [userId]);
      }

      req.session.destroy((err) => {
        if (err) {
          }
        res.clearCookie('connect.sid');
        res.redirect('/login');
      });
    } else {
      res.redirect('/login');
    }
  } catch (err) {
    res.status(500).send("Error al cerrar sesión");
  }
});


module.exports = router;
