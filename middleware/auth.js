// middleware/auth.js

function requireAuth(req, res, next) {
  if (!req.session || !req.session.isAuthenticated) {
    return res.redirect("/auth/login");
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.isAuthenticated) {
    return res.redirect("/auth/login");
  }

  const rolId = Number(req.session.user?.rol_id);
  const rolNombre = (req.session.user?.rol || "").trim().toLowerCase();

  if (rolId === 1 || rolNombre === "administrador") {
    return next();
  }

  console.warn(`Bloqueado acceso ADMIN desde IP: ${req.ip || 'desconocida'}, usuario: ${req.session.user?.username || 'desconocido'}`);
  return res.status(403).send("Acceso denegado: se requiere rol de administrador");
}

function requirePresidente(req, res, next) {
  if (!req.session || !req.session.isAuthenticated) {
    return res.redirect("/auth/login");
  }

  const rolId = Number(req.session.user?.rol_id);
  const rolNombre = (req.session.user?.rol || "").trim().toLowerCase();

  if (rolId === 2 || rolNombre === "presidente") {
    return next();
  }

  console.warn(`Bloqueado acceso PRESIDENTE desde IP: ${req.ip || 'desconocida'}, usuario: ${req.session.user?.username || 'desconocido'}`);
  return res.status(403).send("Acceso denegado: se requiere rol de presidente");
}

function requirePoliticas(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect("/auth/login");
  }

  const acepto = Number(req.session.user.acepto_politicas) || 0;
  if (acepto === 0) {
    return res.redirect("/politicas");
  }

  next();
}


module.exports = {
  requireAuth,
  requireAdmin,
  requirePresidente,
  requirePoliticas
};
