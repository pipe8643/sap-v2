const express = require("express");
const fs = require("fs");
const path = require("path");
const pool = require("../config/db");
const { requireAuth } = require("../middleware/auth");
const {
  buildTraceMetadata,
  applyPdfTraceability,
  sanitizeDownloadFilename
} = require("../helpers/downloadTraceability");

const router = express.Router();

function isAdminSession(req) {
  const rolId = Number(req.session?.user?.rol_id);
  const rolNombre = String(req.session?.user?.rol || "").toLowerCase();
  return rolId === 1 || rolNombre === "administrador" || rolNombre === "admin";
}

function resolveSafeAbsolutePath(relativeFilePath) {
  const normalizedRelative = String(relativeFilePath || "").replace(/\\/g, "/");
  const absolute = path.resolve(path.join(__dirname, "..", normalizedRelative));
  const uploadsRoot = path.resolve(path.join(__dirname, "..", "uploads"));
  if (!absolute.startsWith(uploadsRoot)) {
    return null;
  }
  return absolute;
}

router.get("/pdf/:kind/:id", requireAuth, async (req, res) => {
  try {
    const { kind } = req.params;
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).send("Identificador inválido");
    }

    const user = req.session.user;
    const isAdmin = isAdminSession(req);
    let record;

    if (kind === "solicitud") {
      const [rows] = await pool.query(
        `SELECT s.id, s.user_id, s.pdf_solicitud AS pdf_path, s.created_at AS uploaded_at,
                u.username AS uploaded_by
         FROM solicitudes s
         LEFT JOIN usuario u ON u.id = s.user_id
         WHERE s.id = ?`,
        [id]
      );
      record = rows[0];
      if (!record || !record.pdf_path) return res.status(404).send("PDF no encontrado");
      if (!isAdmin && Number(record.user_id) !== Number(user.id)) {
        return res.status(403).send("No autorizado");
      }
    } else if (kind === "evidencia") {
      const [rows] = await pool.query(
        `SELECT s.id, s.user_id, s.pdf_destruccion AS pdf_path,
                COALESCE(s.procesado_at, s.created_at) AS uploaded_at,
                u.username AS uploaded_by
         FROM solicitudes s
         LEFT JOIN usuario u ON u.id = s.user_id
         WHERE s.id = ?`,
        [id]
      );
      record = rows[0];
      if (!record || !record.pdf_path) return res.status(404).send("PDF no encontrado");
      if (!isAdmin && Number(record.user_id) !== Number(user.id)) {
        return res.status(403).send("No autorizado");
      }
    } else if (kind === "acta") {
      const [rows] = await pool.query(
        `SELECT a.id, a.user_id, a.comision_id, a.pdf_path, a.created_at AS uploaded_at,
                u.username AS uploaded_by
         FROM actas_revista_comision a
         LEFT JOIN usuario u ON u.id = a.user_id
         WHERE a.id = ?`,
        [id]
      );
      record = rows[0];
      if (!record || !record.pdf_path) return res.status(404).send("PDF no encontrado");
      if (!isAdmin && Number(record.user_id) !== Number(user.id)) {
        return res.status(403).send("No autorizado");
      }
    } else {
      return res.status(400).send("Tipo de documento inválido");
    }

    const absoluteFilePath = resolveSafeAbsolutePath(record.pdf_path);
    if (!absoluteFilePath || !fs.existsSync(absoluteFilePath)) {
      return res.status(404).send("Archivo no disponible");
    }

    const forceDownload = req.query.download === "1";
    const originalPdf = fs.readFileSync(absoluteFilePath);
    const originalFilename = path.basename(record.pdf_path);
    const downloadedAt = new Date().toISOString();

    const metadata = buildTraceMetadata({
      fileName: originalFilename,
      uploadedBy: record.uploaded_by || "N/A",
      uploadedAt: record.uploaded_at ? new Date(record.uploaded_at).toISOString() : "N/A",
      downloadedBy: user.username || `user_${user.id}`,
      downloadedAt,
      sourceType: kind
    });

    const tracedPdf = await applyPdfTraceability(originalPdf, metadata);
    const timestamp = downloadedAt.replace(/[:.]/g, "-");
    const tracedName = sanitizeDownloadFilename(
      `${path.parse(originalFilename).name}_trazado_${timestamp}.pdf`,
      ".pdf"
    );
    const inlineName = sanitizeDownloadFilename(originalFilename, ".pdf");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      forceDownload
        ? `attachment; filename="${tracedName}"`
        : `inline; filename="${inlineName}"`
    );
    return res.send(tracedPdf);
  } catch (err) {
    console.error('Error en downloads.js:', err);
    return res.status(500).send("Error preparando descarga segura");
  }
});

module.exports = router;
