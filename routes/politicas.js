const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Mostrar políticas
router.get("/", (req, res) => {
  if (!req.session.user) return res.redirect("/auth/login");
  res.render("politicas", { user: req.session.user });
});

// Guardar aceptación
router.post("/aceptar", async (req, res) => {
  if (!req.session.user) return res.redirect("/auth/login");

  try {
    // ✅ Aseguramos que use la misma tabla que auth.js
    await db.execute("UPDATE usuario SET acepto_politicas = 1 WHERE id = ?", [
      req.session.user.id
    ]);

    // La sesión ya viene autenticada desde el MFA: aquí no se elevan privilegios.
    req.session.user.acepto_politicas = 1;

    await new Promise((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });

    // ✅ Redirigir al dashboard según rol
    const rolId = Number(req.session.user.rol_id);
    if (rolId === 1) return res.redirect("/admin/dashboard");
    if (rolId === 2) return res.redirect("/solicitudes/dashboard");

    return res.redirect("/");
  } catch (error) {
    console.error("Error guardando políticas:", error);
    res.status(500).send("No se pudieron guardar las políticas.");
  }
});

module.exports = router;
