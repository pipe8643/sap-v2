const express = require('express');
const session = require('express-session');
const path = require('path');

require('dotenv').config({ debug: false });

const { requireAuth } = require('./middleware/auth');
const { realtimeMiddleware, setupSSE } = require('./middleware/realtime');
const { csrfProtection } = require('./middleware/csrf');
const authRoutes = require('./routes/auth');
const solicitudesRoutes = require('./routes/solicitudes');
const adminRoutes = require('./routes/admin');
const catalogosRoutes = require('./routes/catalogos');
const inventarioRoutes = require("./routes/inventario");
const politicasRoutes = require("./routes/politicas");
const downloadsRoutes = require("./routes/downloads");
const accessLogger = require("./middleware/accessLogger");
const MySQLSessionStore = require('./config/sessionStore');
const { jsonParaVista } = require('./helpers/jsonParaVista');
const { getTableByComisionId } = require('./helpers/inventoryLog');
const { generalLimiter, pollingLimiter, adminLimiter, esRutaDePolling, securityHeaders } = require('./config/security');

// =======================
// Configuración obligatoria
// =======================
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.error('❌ Falta SESSION_SECRET (mínimo 32 caracteres) en las variables de entorno.');
  console.error('💡 Genera uno con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"');
  process.exit(1);
}

const esProduccion = process.env.NODE_ENV === 'production';

const app = express();

// Detrás de Nginx/proxy (necesario para cookies seguras con HTTPS)
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Cookie Secure: COOKIE_SECURE manda si está definida (útil en red local por HTTP).
// Si no se define: true en production, false en el resto.
const cookieSecure = process.env.COOKIE_SECURE === 'true'
  ? true
  : process.env.COOKIE_SECURE === 'false'
    ? false
    : esProduccion;
const sessionMaxAgeMs = (parseInt(process.env.SESSION_MAX_AGE_MINUTES, 10) || 480) * 60 * 1000;

// =======================
// Middlewares básicos
// =======================
app.use(express.urlencoded({ extended: true, limit: '200kb' }));
app.use(express.json({ limit: '200kb' }));

// =======================
// Middleware de tiempo real
// =======================
app.use(realtimeMiddleware);

// =======================
// Middlewares de seguridad
// =======================
app.use(securityHeaders);

// =======================
// Archivos estáticos
// =======================
// Se sirven antes de la sesión y del rate limiting: no necesitan identidad y así
// no generan sesiones ni consumen cupo de peticiones.
// Los PDF de uploads/ NO se publican como estáticos: se entregan por /descargas,
// que valida sesión, propiedad del documento y añade trazabilidad.
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'public')));

// Las rutas de polling tienen su propio límite, más holgado, en vez de quedar exentas.
app.use((req, res, next) => {
  if (esRutaDePolling(req.path)) {
    return pollingLimiter(req, res, next);
  }
  return generalLimiter(req, res, next);
});

// ⚠️ Sesión SIEMPRE antes de montar rutas
app.use(session({
  name: process.env.SESSION_COOKIE_NAME || 'sap.sid',
  store: new MySQLSessionStore(),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: cookieSecure,
    httpOnly: true,
    sameSite: 'strict',
    maxAge: sessionMaxAgeMs
  }
}));

// Token anti-CSRF disponible en todas las vistas y exigido en métodos de escritura.
app.use(csrfProtection);

// =======================
// Motor de vistas (EJS)
// =======================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serializador seguro para incrustar datos en bloques <script> de las vistas.
app.locals.jsonParaVista = jsonParaVista;

// =======================
// Middleware global de seguridad
// =======================
app.use((req, res, next) => {
  if (req.path.startsWith("/auth") || req.path.startsWith("/public")) {
    return next();
  }
  return requireAuth(req, res, next);
});

// =======================
// Middleware de logs
// =======================
app.use(accessLogger);

// =======================
// Rutas
// =======================
app.use('/auth', authRoutes);
app.use('/politicas', politicasRoutes);
app.use('/solicitudes', solicitudesRoutes);
app.use('/admin', adminLimiter, adminRoutes);
app.use('/catalogos', catalogosRoutes);
app.use("/inventario", inventarioRoutes);
app.use('/presidente', solicitudesRoutes);
app.use('/descargas', downloadsRoutes);

// =======================
// API de Tiempo Real
// =======================
app.get('/api/realtime/stream', requireAuth, setupSSE);

// API para métricas del dashboard
app.get('/api/dashboard/metrics', requireAuth, async (req, res) => {
  try {
    const pool = require('./config/db');
    const user = req.session.user;

    // El nombre de tabla proviene de una lista blanca, nunca de datos de la petición.
    const tablaInventario = getTableByComisionId(user.comision_id);
    if (!tablaInventario) {
      return res.status(400).json({ success: false, error: 'Comisión no válida' });
    }

    const [inventarioCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM \`${tablaInventario}\` WHERE sucursal_id = ? AND activo = 1`,
      [user.sucursal_id]
    );

    const [solicitudesCount] = await pool.query(
      `SELECT 
        COUNT(CASE WHEN estado = 'pendiente' THEN 1 END) AS pendientes,
        COUNT(CASE WHEN estado IN ('aprobada_en_espera_de_evidencia', 'finalizada', 'aprobado') THEN 1 END) AS aprobadas,
        COUNT(CASE WHEN estado IN ('rechazado', 'rechazada') THEN 1 END) AS rechazadas
       FROM solicitudes WHERE user_id = ?`,
      [user.id]
    );

    res.json({
      success: true,
      totalInventario: inventarioCount[0].total,
      pendientes: solicitudesCount[0].pendientes,
      aprobadas: solicitudesCount[0].aprobadas,
      rechazadas: solicitudesCount[0].rechazadas
    });
  } catch (error) {
    console.error('Error obteniendo métricas:', error);
    res.status(500).json({ success: false, error: 'Error interno' });
  }
});

// Página de inicio
app.get('/', requireAuth, (req, res) => {
  const user = req.session.user;
  if (!user) return res.redirect('/auth/login');

  if (user.acepto_politicas === 0) {
    return res.redirect('/politicas');
  }

  if (user.rol === 'admin' || user.rol_id === 1) {
    return res.redirect('/admin/dashboard');
  } else if (user.rol === 'Presidente' || user.rol_id === 2) {
    return res.redirect('/solicitudes/dashboard');
  } else {
    return res.redirect('/auth/login');
  }
});

// =======================
// Recurso no encontrado
// =======================
app.use((req, res) => {
  if (req.accepts(['html', 'json']) === 'json') {
    return res.status(404).json({ error: 'Recurso no encontrado' });
  }
  return res.status(404).send('Recurso no encontrado');
});

//============================
// Manejador central de errores
//============================
app.use((err, req, res, next) => {
  const mensaje = err?.message || '';

  if (mensaje.includes('File too large')) {
    if (req.path === "/solicitudes/actas-revista" || req.path === "/presidente/actas-revista") {
      return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=El PDF excede el tamaño permitido (10MB)");
    }
    return res.status(400).send("El PDF excede el tamaño permitido (10MB).");
  }

  if (mensaje.includes("Solo se permiten archivos PDF")) {
    if (req.path === "/solicitudes/actas-revista" || req.path === "/presidente/actas-revista") {
      return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=Formato inválido: solo PDF");
    }
    return res.status(400).send("Formato inválido: solo PDF.");
  }

  // Todo lo demás se registra con contexto, pero el cliente solo recibe un mensaje genérico.
  console.error(`Error no controlado en ${req.method} ${req.originalUrl}:`, err);

  if (res.headersSent) {
    return next(err);
  }

  if (req.accepts(['html', 'json']) === 'json') {
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
  return res.status(500).send('Error interno del servidor');
});

// =======================
// Arranque del servidor
// =======================
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0'; // Escuchar en todas las interfaces

app.listen(PORT, HOST, () => {
  console.log('='.repeat(50));
  console.log(`🚀 Servidor iniciado exitosamente`);
  console.log(`📡 Escuchando en: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (HOST === '0.0.0.0') {
    console.log(`🌐 Accesible desde red: http://[tu-ip]:${PORT}`);
  }
  console.log(`📊 Entorno: ${process.env.NODE_ENV || 'development'}`);
  if (!process.env.MFA_ENCRYPTION_KEY) {
    console.warn('⚠️  MFA_ENCRYPTION_KEY no definida: los secretos TOTP se guardarán sin cifrar.');
  }
  console.log('='.repeat(50));

  // Verificar conexión a base de datos
  const pool = require('./config/db');
  pool.getConnection()
    .then(conn => {
      console.log('✅ Conexión a base de datos establecida');
      conn.release();
    })
    .catch(err => {
      console.error('❌ Error conectando a la base de datos:', err.message);
      console.error('⚠️  El servidor continuará, pero algunas funcionalidades pueden no funcionar');
      console.error('💡 Verifica las variables de entorno: DB_HOST, DB_USER, DB_PASSWORD, DB_NAME');
    });
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ Error: El puerto ${PORT} ya está en uso`);
    console.error(`💡 Solución: Cambia el puerto en .env o cierra el proceso que usa el puerto ${PORT}`);
    process.exit(1);
  } else {
    console.error('❌ Error al iniciar el servidor:', err);
    process.exit(1);
  }
});
