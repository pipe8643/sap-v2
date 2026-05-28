const express = require('express');
const session = require('express-session');
const path = require('path');

// Cargar configuración de prueba si no existe .env
if (require('fs').existsSync('.env')) {
  require('dotenv').config({ debug: false });
} else {
  require('./config-test.js');
}
const { requireAuth } = require('./middleware/auth');
const { realtimeMiddleware, setupSSE } = require('./middleware/realtime');
const authRoutes = require('./routes/auth');
const solicitudesRoutes = require('./routes/solicitudes');
const adminRoutes = require('./routes/admin');
const catalogosRoutes = require('./routes/catalogos');
const inventarioRoutes = require("./routes/inventario");
const politicasRoutes = require("./routes/politicas");
const downloadsRoutes = require("./routes/downloads");
const accessLogger = require("./middleware/accessLogger");
const { generalLimiter, adminLimiter, securityHeaders } = require('./config/security');

const app = express();

// Detrás de Nginx/proxy (necesario para cookies seguras con HTTPS)
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Cookie Secure solo si hay HTTPS (por defecto false para acceso HTTP directo)
const cookieSecure = process.env.COOKIE_SECURE === 'true';

// =======================
// Middlewares básicos
// =======================
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// =======================
// Middleware de tiempo real
// =======================
app.use(realtimeMiddleware);

// =======================
// Middlewares de seguridad
// =======================
app.use(securityHeaders);

// Aplicar rate limiting general, pero excluir rutas de polling y dashboards
// Las rutas de API de polling se excluyen en la configuración de security.js
app.use((req, res, next) => {
  // Excluir rutas de polling, APIs y dashboards del rate limiting general
  if (req.path.startsWith('/solicitudes/api/') || 
      req.path.startsWith('/api/realtime/') ||
      req.path.startsWith('/api/dashboard/') ||
      req.path.startsWith('/solicitudes/dashboard') ||
      req.path.startsWith('/presidente/dashboard') ||
      req.path.startsWith('/admin/dashboard')) {
    return next();
  }
  // Aplicar rate limiting para otras rutas
  return generalLimiter(req, res, next);
});

// ⚠️ Sesión SIEMPRE antes de montar rutas
app.use(session({
  secret: process.env.SESSION_SECRET || 'mi_secreto_super_seguro_y_largo_para_el_sistema_sap_2024',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: cookieSecure,
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000 // 24 horas
  }
}));

// =======================
// Motor de vistas (EJS)
// =======================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// =======================
// Archivos estáticos
// =======================
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/public', express.static(path.join(__dirname, 'public')));

// =======================
// Middleware global de seguridad
// =======================
app.use((req, res, next) => {
  if (req.path.startsWith("/auth") || req.path.startsWith("/public") || req.path.startsWith("/uploads")) {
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
    
    // Obtener métricas básicas
    const [inventarioCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM ${user.comision} WHERE sucursal_id = ? AND activo = 1`,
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

app.use(express.static(path.join(__dirname, "public")));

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

//============================
// Manejador de Errores Multer
//============================
app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes("File too large")) {
    if (req.path === "/solicitudes/actas-revista" || req.path === "/presidente/actas-revista") {
      return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=El PDF excede el tamaño permitido (10MB)");
    }
    return res.status(400).send("El PDF excede el tamaño permitido (10MB).");
  }
  if (err && err.message && err.message.includes("Solo se permiten archivos PDF")) {
    if (req.path === "/solicitudes/actas-revista" || req.path === "/presidente/actas-revista") {
      return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=Formato inválido: solo PDF");
    }
    return res.status(400).send("Formato inválido: solo PDF.");
  }
  next(err);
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
  console.log(`🌍 Accesible desde: http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') {
    console.log(`🌐 Accesible desde red: http://[tu-ip]:${PORT}`);
  }
  console.log(`📊 Entorno: ${process.env.NODE_ENV || 'development'}`);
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
