const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { requirePresidente, requireAdmin, requirePoliticas } = require("../middleware/auth");
const { uploadSolicitud, uploadEvidencia, uploadActaRevista } = require("../middleware/upload");
const { paginationMiddleware, calculatePaginationInfo, generatePaginationUrls } = require('../middleware/pagination');
const { ensureTipoRequerimientoColumn } = require("../helpers/solicitudesSchema");
const { verificarCsrfMultipart } = require("../middleware/csrf");

// =======================
// Generar número inventario
// =======================
async function generarNumeroInventario(comision) {
  const prefijos = {
    Almacen: "ALM",
    Intendencia: "INT",
    Comunicaciones: "COM",
    Sanidad: "SAN",
    Transportes: "TRA",
  };

  const tabla = comision;
  const prefijo = prefijos[comision] || "GEN";

  const [rows] = await pool.query(
    `SELECT numero_inventario FROM ${tabla} ORDER BY id DESC LIMIT 1`
  );

  if (rows.length > 0) {
    const ultimo = rows[0].numero_inventario;
    const numero = parseInt(ultimo.replace(prefijo, ""), 10) + 1;
    return `${prefijo}${numero.toString().padStart(4, "0")}`;
  } else {
    return `${prefijo}0001`;
  }
}

// =======================
// Dashboard Presidente
// =======================
router.get("/dashboard", requirePresidente, requirePoliticas, paginationMiddleware, async (req, res) => {
  try {
    await ensureTipoRequerimientoColumn();

    const user = req.session.user;
    const comision = user.comision;
    
    // Validar nombre de tabla contra lista blanca (prevenir SQL injection)
    const TABLAS_PERMITIDAS = ['Almacen', 'Comunicaciones', 'Intendencia', 'Sanidad', 'Transportes'];
    const tabla = comision;
    if (!TABLAS_PERMITIDAS.includes(tabla)) {
      return res.status(400).send("Comisión inválida");
    }

    // Contar total de inventario
    const [inventarioCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM ${tabla} WHERE sucursal_id = ? AND activo = 1`,
      [user.sucursal_id]
    );
    const totalInventario = inventarioCount[0].total;

    const [inventario] = await pool.query(
      `
      SELECT i.id, i.numero_inventario, t.nombre AS tipo, m.nombre AS marca,
             mo.nombre AS modelo, i.serial, i.cantidad,
             r.nombre AS responsable, s.nombre AS sucursal, i.created_at
      FROM ${tabla} i
      LEFT JOIN tipo t ON i.tipo = t.id
      LEFT JOIN marca m ON i.marca = m.id
      LEFT JOIN modelo mo ON i.modelo = mo.id
      LEFT JOIN responsable r ON i.responsable = r.id
      LEFT JOIN sucursal s ON i.sucursal_id = s.id
      WHERE i.sucursal_id = ? AND i.activo = 1
      ORDER BY i.created_at DESC
      LIMIT ? OFFSET ?
    `,
      [user.sucursal_id, req.pagination.limit, req.pagination.offset]
    );

    // Filtrar tipos por comisión del presidente (SOLO los asociados a su comisión)
    
    const [tipos] = await pool.query(`
      SELECT t.* FROM tipo t 
      WHERE t.comision_id = ?
      ORDER BY t.nombre
    `, [user.comision_id]);
    
    // Filtrar marcas por tipos de la comisión (SOLO las asociadas a tipos de su comisión)
    // IMPORTANTE: Usamos GROUP_CONCAT para obtener todos los tipo_id asociados a cada marca
    const [marcas] = await pool.query(`
      SELECT m.*, 
             GROUP_CONCAT(DISTINCT mt.tipo_id) AS tipos_ids,
             GROUP_CONCAT(DISTINCT CONCAT(mt.tipo_id, '|', m.id)) AS tipo_marca_pairs
      FROM marca m 
      INNER JOIN marca_tipo mt ON m.id = mt.marca_id
      WHERE mt.tipo_id IN (
        SELECT t.id FROM tipo t 
        WHERE t.comision_id = ?
      )
      GROUP BY m.id
      ORDER BY m.nombre
    `, [user.comision_id]);
    
    // Filtrar modelos por marcas de la comisión (SOLO los asociados a marcas de su comisión)
    const [modelos] = await pool.query(`
      SELECT mo.* FROM modelo mo 
      WHERE mo.marca_id IN (
        SELECT DISTINCT m.id FROM marca m 
        INNER JOIN marca_tipo mt ON m.id = mt.marca_id
        WHERE mt.tipo_id IN (
          SELECT t.id FROM tipo t 
          WHERE t.comision_id = ?
        )
      )
      ORDER BY mo.nombre
    `, [user.comision_id]);
    
    // Filtrar responsables por sucursal del presidente (SOLO los asociados a su sucursal)
    const [responsables] = await pool.query(`
      SELECT r.* FROM responsable r 
      WHERE r.sucursal_id = ?
      ORDER BY r.nombre
    `, [user.sucursal_id]);

    // Histórico de solicitudes del presidente con paginación
    const [solicitudesCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes WHERE user_id = ?`,
      [user.id]
    );
    const totalSolicitudes = solicitudesCount[0].total;

    const [solicitudes] = await pool.query(
      `SELECT s.id, i.numero_inventario, s.estado, s.created_at, s.procesado_at,
              s.pdf_solicitud, s.pdf_destruccion, s.observaciones, s.tipo_requerimiento
       FROM solicitudes s
       LEFT JOIN ${tabla} i ON s.item_id = i.id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC
       LIMIT ? OFFSET ?`,
      [user.id, req.pagination.limit, req.pagination.offset]
    );

    const [actasRevista] = await pool.query(
      `SELECT id, anio, mes,
              CONCAT(anio, '-', LPAD(mes, 2, '0')) AS periodo,
              pdf_path, created_at
       FROM actas_revista_comision
       WHERE user_id = ? AND comision_id = ?
       ORDER BY anio DESC, mes DESC, created_at DESC`,
      [user.id, user.comision_id]
    );

    const nuevoNumeroInventario = await generarNumeroInventario(comision);

    // Verificar si hay solicitudes de ítems nuevos aprobadas para activar el botón Guardar
    const [solicitudesAprobadas] = await pool.query(
      `SELECT numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, created_at
       FROM solicitudes_items 
       WHERE user_id = ? AND estado = 'aprobada'
       ORDER BY created_at DESC`,
      [user.id]
    );
    
    // Solicitudes de nuevos items para métricas
    const [solicitudesNuevosPendientes] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes_items WHERE user_id = ? AND estado = 'pendiente'`,
      [user.id]
    );
    const [solicitudesNuevosAprobadas] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes_items WHERE user_id = ? AND estado = 'aprobada'`,
      [user.id]
    );
    const [solicitudesNuevosRechazadas] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes_items WHERE user_id = ? AND estado = 'rechazada'`,
      [user.id]
    );
    
    // Contar solicitudes de eliminación
    const [solicitudesPendientesCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes WHERE user_id = ? AND estado = 'pendiente'`,
      [user.id]
    );
    const [solicitudesAprobadasCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes 
       WHERE user_id = ? AND estado IN ('aprobada_en_espera_de_evidencia', 'finalizada', 'aprobado')`,
      [user.id]
    );
    const [solicitudesRechazadasCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM solicitudes WHERE user_id = ? AND estado IN ('rechazado', 'rechazada')`,
      [user.id]
    );
    
    // Totales combinados (eliminación + nuevos items)
    const totalPendientes = parseInt(solicitudesPendientesCount[0].total) + parseInt(solicitudesNuevosPendientes[0].total);
    const totalAprobadas = parseInt(solicitudesAprobadasCount[0].total) + parseInt(solicitudesNuevosAprobadas[0].total);
    const totalRechazadas = parseInt(solicitudesRechazadasCount[0].total) + parseInt(solicitudesNuevosRechazadas[0].total);

    // Calcular información de paginación
    const inventarioPagination = calculatePaginationInfo(totalInventario, req.pagination.page, req.pagination.limit);
    const solicitudesPagination = calculatePaginationInfo(totalSolicitudes, req.pagination.page, req.pagination.limit);
    
    // Generar URLs de paginación
    const baseUrl = '/solicitudes/dashboard';
    const inventarioUrls = generatePaginationUrls(
      baseUrl,
      req.pagination.page,
      inventarioPagination.totalPages,
      req.pagination.limit,
      { tab: "inventario" }
    );
    const solicitudesUrls = generatePaginationUrls(
      baseUrl,
      req.pagination.page,
      solicitudesPagination.totalPages,
      req.pagination.limit,
      { tab: "historico" }
    );

    res.render("dashboard", {
      user,
      inventario,
      totalInventario,
      inventarioPagination,
      inventarioUrls,
      tipos,
      marcas,
      modelos,
      responsables,
      solicitudes,
      solicitudesAprobadas,
      solicitudesPagination,
      solicitudesUrls,
      totalPendientes,
      totalAprobadas,
      totalRechazadas,
      solicitudesNuevosCount: parseInt(solicitudesNuevosPendientes[0].total) + parseInt(solicitudesNuevosAprobadas[0].total) + parseInt(solicitudesNuevosRechazadas[0].total),
      nuevoNumeroInventario,
      actasRevista,
      pagination: req.pagination
    });
  } catch (err) {
    console.error('Error en solicitudes.js:', err);
    res.status(500).send("Error cargando el dashboard");
  }
});

// =======================
// Crear ítem nuevo
// =======================
const { addInventarioLog } = require("../helpers/inventoryLog");

router.post("/items", requirePresidente, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { tipo, marca, modelo, serial, cantidad, responsable } = req.body;
    const user = req.session.user;
    const tabla = user.comision;

    const numero_inventario = await generarNumeroInventario(user.comision);

    const [result] = await conn.query(
      `INSERT INTO ${tabla} 
        (numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, activo, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, user.sucursal_id]
    );

    //  Guardar log en inventario_logs
    await addInventarioLog(conn, tabla, result.insertId, "INSERT", user.id, {
      new: { numero_inventario, tipo, marca, modelo, serial, cantidad, responsable }
    });

    await conn.commit();
    res.redirect("/solicitudes/dashboard");
  } catch (err) {
    await conn.rollback();
    res.status(500).send("Error agregando ítem");
  } finally {
    conn.release();
  }
});


// =======================
// Crear solicitud de eliminación
// =======================
router.post(
  "/eliminar",
  requirePresidente,
  uploadSolicitud.single("pdf_solicitud"),
  verificarCsrfMultipart,
  async (req, res) => {
    try {
      await ensureTipoRequerimientoColumn();

      const { item_id } = req.body;
      const tipoRequerimientoRaw = String(
        req.body.tipo_requerimiento || req.body.tipoRequerimiento || ""
      ).trim().toLowerCase();

      if (!["eliminacion", "traspaso"].includes(tipoRequerimientoRaw)) {
        return res.status(400).send("Debe seleccionar un tipo de requerimiento válido");
      }

      const tipoRequerimiento = tipoRequerimientoRaw;

      if (!req.file) {
        return res.status(400).send("Debes adjuntar el PDF de la solicitud");
      }

      const pdfPath = `uploads/solicitudes/${req.file.filename}`;

      await pool.query(
        `INSERT INTO solicitudes
          (user_id, comision_id, item_id, tipo_requerimiento, pdf_solicitud, estado)
         VALUES (?, ?, ?, ?, ?, 'pendiente')`,
        [req.session.user.id, req.session.user.comision_id, item_id, tipoRequerimiento, pdfPath]
      );

      res.redirect("/solicitudes/dashboard");
    } catch (err) {
      console.error('Error en solicitudes.js:', err);
      res.status(500).send("Error al crear la solicitud");
    }
  }
);

// =======================
// Cargar acta mensual de revista (Presidente)
// =======================
router.post(
  "/actas-revista",
  requirePresidente,
  uploadActaRevista.single("pdf_acta"),
  verificarCsrfMultipart,
  async (req, res) => {
    try {
      const mes = parseInt(req.body.mes, 10);
      const anio = parseInt(req.body.anio, 10);

      if (!req.file) {
        return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=Debes adjuntar el acta en formato PDF");
      }

      if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
        return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=Mes inválido");
      }

      if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
        return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=Año inválido");
      }

      const user = req.session.user;
      const pdfPath = `uploads/actas-revista/${req.file.filename}`;

      const [existente] = await pool.query(
        `SELECT id FROM actas_revista_comision
         WHERE comision_id = ? AND anio = ? AND mes = ?
         LIMIT 1`,
        [user.comision_id, anio, mes]
      );

      if (existente.length > 0) {
        await pool.query(
          `UPDATE actas_revista_comision
           SET user_id = ?, pdf_path = ?, updated_at = NOW()
           WHERE id = ?`,
          [user.id, pdfPath, existente[0].id]
        );
        return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-actualizada");
      } else {
        await pool.query(
          `INSERT INTO actas_revista_comision (user_id, comision_id, anio, mes, pdf_path)
           VALUES (?, ?, ?, ?, ?)`,
          [user.id, user.comision_id, anio, mes, pdfPath]
        );
        return res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-cargada");
      }
    } catch (err) {
      console.error('Error en solicitudes.js:', err);
      res.redirect("/solicitudes/dashboard?tab=actas-revista&toast=acta-error&msg=No fue posible cargar el acta mensual");
    }
  }
);

// =======================
// API: Verificar solicitudes aprobadas
// =======================
router.get("/api/solicitudes-aprobadas", requirePresidente, async (req, res) => {
  try {
    const userId = req.session.user.id;
    
    // Solo devolver solicitudes aprobadas que AÚN NO han sido guardadas
    const [solicitudesAprobadas] = await pool.query(
      `SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, created_at, procesado_at
       FROM solicitudes_items 
       WHERE user_id = ? AND estado = 'aprobada'
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      solicitudesAprobadas: solicitudesAprobadas
    });
  } catch (err) {
    console.error('Error en solicitudes.js:', err);
    res.status(500).json({
      success: false,
      message: "Error verificando solicitudes aprobadas"
    });
  }
});

// =======================
// API: Verificar solicitudes pendientes
// =======================
router.get("/api/solicitudes-pendientes", requirePresidente, async (req, res) => {
  try {
    const userId = req.session.user.id;
    
    const [solicitudesPendientes] = await pool.query(
      `SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, created_at
       FROM solicitudes_items 
       WHERE user_id = ? AND estado = 'pendiente'
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      solicitudesPendientes: solicitudesPendientes
    });
  } catch (err) {
    console.error('Error en solicitudes.js:', err);
    res.status(500).json({
      success: false,
      message: "Error verificando solicitudes pendientes"
    });
  }
});

// =======================
// API: Obtener total de inventario
// =======================
router.get("/api/total-inventario", requirePresidente, async (req, res) => {
  try {
    const user = req.session.user;
    const comision = user.comision;
    
    // Validar nombre de tabla contra lista blanca
    const TABLAS_PERMITIDAS = ['Almacen', 'Comunicaciones', 'Intendencia', 'Sanidad', 'Transportes'];
    if (!TABLAS_PERMITIDAS.includes(comision)) {
      return res.status(400).json({
        success: false,
        message: "Comisión inválida"
      });
    }

    // Contar total de inventario
    const [inventarioCount] = await pool.query(
      `SELECT COUNT(*) AS total FROM ${comision} WHERE sucursal_id = ? AND activo = 1`,
      [user.sucursal_id]
    );
    const totalInventario = inventarioCount[0].total;

    res.json({
      success: true,
      total: totalInventario
    });
  } catch (err) {
    console.error('Error en solicitudes.js:', err);
    res.status(500).json({
      success: false,
      message: "Error obteniendo total de inventario"
    });
  }
});

// =======================
// API: Verificar solicitudes rechazadas
// =======================
router.get("/api/solicitudes-rechazadas", requirePresidente, async (req, res) => {
  try {
    const userId = req.session.user.id;
    
    // IMPORTANTE: Incluir el campo 'id' para identificar únicamente cada solicitud rechazada
    const [solicitudesRechazadas] = await pool.query(
      `SELECT si.id, si.numero_inventario, si.tipo, si.marca, si.modelo, si.serial, si.cantidad, 
              si.responsable, si.observaciones, si.estado, si.created_at, si.procesado_at,
              t.nombre AS tipo_nombre, m.nombre AS marca_nombre, mo.nombre AS modelo_nombre,
              r.nombre AS responsable_nombre
       FROM solicitudes_items si
       LEFT JOIN tipo t ON si.tipo = t.id
       LEFT JOIN marca m ON si.marca = m.id
       LEFT JOIN modelo mo ON si.modelo = mo.id
       LEFT JOIN responsable r ON si.responsable = r.id
       WHERE si.user_id = ? AND si.estado = 'rechazada'
       ORDER BY si.procesado_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      solicitudesRechazadas: solicitudesRechazadas
    });
  } catch (err) {
    console.error('Error en solicitudes.js:', err);
    res.status(500).json({
      success: false,
      message: "Error verificando solicitudes rechazadas"
    });
  }
});

// =======================
// Subir evidencia de destrucción
// =======================
router.post(
  "/:id/evidencia",
  requirePresidente,
  uploadEvidencia.single("pdf_destruccion"),
  verificarCsrfMultipart,
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!req.file) {
        return res.status(400).send("Debes adjuntar el PDF de destrucción");
      }

      const [[solicitud]] = await pool.query(
        "SELECT user_id, estado FROM solicitudes WHERE id = ?",
        [id]
      );

      if (!solicitud) {
        return res.status(404).send("Solicitud no encontrada");
      }
      if (solicitud.user_id !== req.session.user.id) {
        return res.status(403).send("No puedes modificar esta solicitud");
      }
      if (solicitud.estado !== "aprobada_en_espera_de_evidencia") {
        return res.status(400).send("La solicitud no está lista para evidencia");
      }

      const pdfPath = `uploads/evidencias/${req.file.filename}`;

      await pool.query(
        "UPDATE solicitudes SET pdf_destruccion = ?, estado = 'finalizada', procesado_at = NOW() WHERE id = ?",
        [pdfPath, id]
      );

      res.redirect("/solicitudes/dashboard");
    } catch (err) {
      console.error('Error en solicitudes.js:', err);
      res.status(500).send("Error subiendo evidencia");
    }
  }
);

// =======================
// Solicitar aprobación de ítem nuevo
// =======================
router.post("/items/solicitar", requirePresidente, async (req, res) => {
  try {
    // Validar que req.body existe
    if (!req.body) {
      return res.status(400).json({
        success: false,
        message: "Error: No se recibieron datos del formulario"
      });
    }

    // Datos recibidos del formulario

    const { numero_inventario, tipo, marca, modelo, serial, cantidad, responsable } = req.body;
    const userId = req.session.user.id;
    const comisionId = req.session.user.comision_id;
    const sucursalId = req.session.user.sucursal_id;

    // Validar campos requeridos
    if (!numero_inventario || !tipo || !marca || !modelo || !serial || !cantidad || !responsable) {
      return res.status(400).json({
        success: false,
        message: "Todos los campos son requeridos"
      });
    }
    
    // Validar tipos de datos y formatos
    const cantidadNum = parseInt(cantidad);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "La cantidad debe ser un número positivo"
      });
    }
    
    // Validar IDs son números
    const tipoId = parseInt(tipo);
    const marcaId = parseInt(marca);
    const modeloId = parseInt(modelo);
    const responsableId = parseInt(responsable);
    
    if (isNaN(tipoId) || isNaN(marcaId) || isNaN(modeloId) || isNaN(responsableId)) {
      return res.status(400).json({
        success: false,
        message: "Los IDs deben ser números válidos"
      });
    }
    
    // Validar longitud de serial
    if (typeof serial !== 'string' || serial.length > 255) {
      return res.status(400).json({
        success: false,
        message: "El serial no puede exceder 255 caracteres"
      });
    }

    // Insertar solicitud de ítem nuevo
    const [result] = await pool.query(
      `INSERT INTO solicitudes_items 
       (user_id, comision_id, sucursal_id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, estado) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')`,
      [userId, comisionId, sucursalId, numero_inventario, tipoId, marcaId, modeloId, serial.trim(), cantidadNum, responsableId]
    );

    res.json({
      success: true,
      message: "Solicitud de ítem enviada exitosamente",
      solicitudId: result.insertId
    });

  } catch (err) {
    // Error silencioso para seguridad
    
    // Determinar el tipo de error
    let errorMessage = "Error interno del servidor";
    if (err.code === 'ER_NO_SUCH_TABLE') {
      errorMessage = "Tabla solicitudes_items no existe. Ejecute el script SQL para crearla.";
    } else if (err.code === 'ER_BAD_FIELD_ERROR') {
      errorMessage = "Campo no encontrado en la tabla. Verifique la estructura de la base de datos.";
    } else if (err.code === 'ER_DUP_ENTRY') {
      errorMessage = "Ya existe una solicitud con este número de inventario.";
    }
    
    res.status(500).json({
      success: false,
      message: errorMessage,
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

// =======================
// Guardar ítem aprobado
// =======================
router.post("/items/guardar", requirePresidente, async (req, res) => {
  try {
    // Validar que req.body existe
    if (!req.body) {
      console.error("❌ req.body es undefined en /items/guardar");
      return res.status(400).json({
        success: false,
        message: "Error: No se recibieron datos del formulario"
      });
    }

    const { numero_inventario, tipo, marca, modelo, serial, cantidad, responsable } = req.body;
    const userId = req.session.user.id;
    const comision = req.session.user.comision;

    // Validar campos requeridos
    if (!numero_inventario || !tipo || !marca || !modelo || !serial || !cantidad || !responsable) {
      return res.status(400).json({
        success: false,
        message: "Todos los campos son requeridos"
      });
    }
    
    // Validar tipos de datos y formatos
    const cantidadNum = parseInt(cantidad);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "La cantidad debe ser un número positivo"
      });
    }
    
    // Validar IDs son números
    const tipoId = parseInt(tipo);
    const marcaId = parseInt(marca);
    const modeloId = parseInt(modelo);
    const responsableId = parseInt(responsable);
    
    if (isNaN(tipoId) || isNaN(marcaId) || isNaN(modeloId) || isNaN(responsableId)) {
      return res.status(400).json({
        success: false,
        message: "Los IDs deben ser números válidos"
      });
    }
    
    // Validar longitud de serial
    if (typeof serial !== 'string' || serial.length > 255) {
      return res.status(400).json({
        success: false,
        message: "El serial no puede exceder 255 caracteres"
      });
    }

    // Verificar que existe una solicitud aprobada para este ítem
    const [solicitud] = await pool.query(
      `SELECT * FROM solicitudes_items 
       WHERE user_id = ? AND numero_inventario = ? AND estado = 'aprobada'`,
      [userId, numero_inventario]
    );

    if (solicitud.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No hay una solicitud aprobada para este ítem"
      });
    }

    // Insertar en la tabla correspondiente según la comisión
    const TABLAS_COMISION = {
      'Almacen': 'Almacen',
      'Comunicaciones': 'Comunicaciones', 
      'Intendencia': 'Intendencia',
      'Sanidad': 'Sanidad',
      'Transportes': 'Transportes'
    };

    const tableName = TABLAS_COMISION[comision];
    if (!tableName) {
      return res.status(400).json({
        success: false,
        message: "Comisión inválida"
      });
    }

    const [result] = await pool.query(
      `INSERT INTO \`${tableName}\` 
       (numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, activo) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [numero_inventario, tipoId, marcaId, modeloId, serial.trim(), cantidadNum, responsableId, req.session.user.sucursal_id]
    );

    // Actualizar estado de la solicitud a 'finalizada'
    await pool.query(
      `UPDATE solicitudes_items SET estado = 'finalizada' WHERE id = ?`,
      [solicitud[0].id]
    );

    res.json({
      success: true,
      message: "Ítem guardado exitosamente en el inventario",
      itemId: result.insertId
    });

  } catch (err) {
    // Error silencioso para seguridad
    
    res.status(500).json({
      success: false,
      message: "Error interno del servidor",
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

module.exports = router;
