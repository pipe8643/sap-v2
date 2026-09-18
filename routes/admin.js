const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db'); // conexión mysql
const { requireAdmin, requirePoliticas } = require("../middleware/auth");
const { addInventarioLog } = require('../helpers/inventoryLog');
const { paginationMiddleware, calculatePaginationInfo, generatePaginationUrls } = require('../middleware/pagination');
const { buildTraceMetadata, addExcelTraceability, sanitizeDownloadFilename } = require('../helpers/downloadTraceability');
const { ensureTipoRequerimientoColumn } = require('../helpers/solicitudesSchema');
const { BCRYPT_ROUNDS, esPasswordFuerte } = require('../helpers/passwordPolicy');

// =======================
// Dashboard de administrador (con métricas + datos completos + inventarios)
// =======================
router.get('/dashboard', requirePoliticas, requireAdmin, paginationMiddleware, async (req, res) => {
  try {
    await ensureTipoRequerimientoColumn();
    const activeTab = String(req.query.tab || 'usuarios');
    const activeInventarioTab = String(req.query.inventario_tab || 'almacen');
    const defaultLimit = 10;
    const activePage = req.pagination.page;
    const activeLimit = req.pagination.limit;
    const buildSectionPagination = (isActive) => {
      const page = isActive ? activePage : 1;
      const limit = isActive ? activeLimit : defaultLimit;
      return { page, limit, offset: (page - 1) * limit };
    };

    const usersPageCfg = buildSectionPagination(activeTab === 'usuarios');
    const solicitudesPageCfg = buildSectionPagination(activeTab === 'solicitudes');
    const itemsNuevosPageCfg = buildSectionPagination(activeTab === 'items-nuevos');
    const itemsProcesoPageCfg = buildSectionPagination(activeTab === 'items');
    const almacenPageCfg = buildSectionPagination(activeTab === 'inventarios' && activeInventarioTab === 'almacen');
    const comunicacionesPageCfg = buildSectionPagination(activeTab === 'inventarios' && activeInventarioTab === 'comunicaciones');
    const intendenciaPageCfg = buildSectionPagination(activeTab === 'inventarios' && activeInventarioTab === 'intendencia');
    const sanidadPageCfg = buildSectionPagination(activeTab === 'inventarios' && activeInventarioTab === 'sanidad');
    const transportesPageCfg = buildSectionPagination(activeTab === 'inventarios' && activeInventarioTab === 'transportes');

    let actasPorComision = [];
    let actasRevistaAdmin = [];
    let actasPeriodos = [];

    // Optimización: Una sola consulta para contar usuarios
    const [usuariosCount] = await pool.query('SELECT COUNT(*) AS total FROM usuario');
    const totalUsuarios = usuariosCount[0].total;
    
    const [users] = await pool.query(`
      SELECT u.id, u.username, u.email, r.nombre AS rol, c.nombre AS comision, s.nombre AS sucursal
      FROM usuario u
      LEFT JOIN rol r ON u.rol_id = r.id
      LEFT JOIN comision c ON u.comision_id = c.id
      LEFT JOIN sucursal s ON u.sucursal_id = s.id
      ORDER BY u.id DESC
      LIMIT ? OFFSET ?
    `, [usersPageCfg.limit, usersPageCfg.offset]);

    // Solicitudes de eliminación con paginación
    const [solicitudesCount] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes');
    const totalSolicitudes = solicitudesCount[0].total;
    
    const [solicitudes] = await pool.query(`
      SELECT s.*, u.username AS usuario, c.nombre AS comision
      FROM solicitudes s
      LEFT JOIN usuario u ON s.user_id = u.id
      LEFT JOIN comision c ON s.comision_id = c.id
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?
    `, [solicitudesPageCfg.limit, solicitudesPageCfg.offset]);
    
    // Solicitudes de nuevos items (para métricas)
    const [solicitudesNuevosCount] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes_items');
    const [solicitudesNuevosPendientes] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes_items WHERE estado = "pendiente"');
    const [solicitudesNuevosAprobadas] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes_items WHERE estado = "aprobada"');
    const [solicitudesNuevosRechazadas] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes_items WHERE estado = "rechazada"');
    
    // Totales combinados (eliminación + nuevos items)
    const totalSolicitudesPendientes = parseInt(solicitudes.filter(s => s.estado === 'pendiente').length) + parseInt(solicitudesNuevosPendientes[0].total);
    const totalSolicitudesAprobadas = parseInt(
      solicitudes.filter(s => ['aprobada_en_espera_de_evidencia', 'finalizada', 'aprobado'].includes(s.estado)).length
    ) + parseInt(solicitudesNuevosAprobadas[0].total);
    const totalSolicitudesRechazadas = parseInt(
      solicitudes.filter(s => ['rechazado', 'rechazada'].includes(s.estado)).length
    ) + parseInt(solicitudesNuevosRechazadas[0].total);

    // Solicitudes en proceso (items desactivados por aprobación de solicitud)
    const [itemsEliminadosCount] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM (
        SELECT id, 5 AS comision_id, activo FROM Almacen
        UNION ALL
        SELECT id, 4 AS comision_id, activo FROM Comunicaciones
        UNION ALL
        SELECT id, 3 AS comision_id, activo FROM Intendencia
        UNION ALL
        SELECT id, 2 AS comision_id, activo FROM Sanidad
        UNION ALL
        SELECT id, 1 AS comision_id, activo FROM Transportes
      ) inv
      INNER JOIN (
        SELECT s1.id, s1.item_id, s1.comision_id, s1.estado, s1.tipo_requerimiento, s1.pdf_destruccion
        FROM solicitudes s1
        INNER JOIN (
          SELECT item_id, comision_id, MAX(id) AS last_id
          FROM solicitudes
          GROUP BY item_id, comision_id
        ) s2 ON s2.last_id = s1.id
      ) sol ON sol.item_id = inv.id AND sol.comision_id = inv.comision_id
      WHERE sol.tipo_requerimiento = 'traspaso'
        AND sol.estado IN ('aprobada_en_espera_de_evidencia', 'finalizada')
    `);
    const totalItemsEliminados = itemsEliminadosCount[0].total;
    
    const [itemsEliminados] = await pool.query(`
      SELECT 
        inv.id, 
        inv.numero_inventario, 
        t.nombre AS tipo_nombre,
        m.nombre AS marca_nombre, 
        mo.nombre AS modelo_nombre, 
        inv.serial, 
        inv.cantidad, 
        r.nombre AS responsable_nombre,
        s.nombre AS sucursal_nombre,
        inv.comision_id,
        sol.id AS solicitud_id,
        sol.tipo_requerimiento,
        sol.estado AS solicitud_estado,
        sol.pdf_destruccion
      FROM (
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 5 AS comision_id, activo FROM Almacen
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 4 AS comision_id, activo FROM Comunicaciones
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 3 AS comision_id, activo FROM Intendencia
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 2 AS comision_id, activo FROM Sanidad
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 1 AS comision_id, activo FROM Transportes
      ) inv
      LEFT JOIN tipo t ON inv.tipo = t.id
      LEFT JOIN marca m ON inv.marca = m.id
      LEFT JOIN modelo mo ON inv.modelo = mo.id
      LEFT JOIN responsable r ON inv.responsable = r.id
      LEFT JOIN sucursal s ON inv.sucursal_id = s.id
      INNER JOIN (
        SELECT s1.id, s1.item_id, s1.comision_id, s1.estado, s1.tipo_requerimiento, s1.pdf_destruccion
        FROM solicitudes s1
        INNER JOIN (
          SELECT item_id, comision_id, MAX(id) AS last_id
          FROM solicitudes
          GROUP BY item_id, comision_id
        ) s2 ON s2.last_id = s1.id
      ) sol ON sol.item_id = inv.id AND sol.comision_id = inv.comision_id
      WHERE sol.tipo_requerimiento = 'traspaso'
        AND sol.estado IN ('aprobada_en_espera_de_evidencia', 'finalizada')
      ORDER BY inv.id DESC
      LIMIT ? OFFSET ?
    `, [itemsProcesoPageCfg.limit, itemsProcesoPageCfg.offset]);

    // Inventarios activos de cada comisión con paginación
    // Almacén
    const [almacenCount] = await pool.query('SELECT COUNT(*) AS total FROM Almacen WHERE activo = 1');
    const totalAlmacen = almacenCount[0].total;
    const [almacen] = await pool.query(`
      SELECT a.id, a.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             a.serial, a.cantidad, s.nombre AS sucursal, 'Almacén' AS comision
      FROM Almacen a
      LEFT JOIN tipo t ON a.tipo = t.id
      LEFT JOIN marca m ON a.marca = m.id
      LEFT JOIN modelo mo ON a.modelo = mo.id
      LEFT JOIN sucursal s ON a.sucursal_id = s.id
      WHERE a.activo = 1
      ORDER BY a.id DESC
      LIMIT ? OFFSET ?
    `, [almacenPageCfg.limit, almacenPageCfg.offset]);

    // Comunicaciones
    const [comunicacionesCount] = await pool.query('SELECT COUNT(*) AS total FROM Comunicaciones WHERE activo = 1');
    const totalComunicaciones = comunicacionesCount[0].total;
    const [comunicaciones] = await pool.query(`
      SELECT c.id, c.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             c.serial, c.cantidad, s.nombre AS sucursal, 'Comunicaciones' AS comision
      FROM Comunicaciones c
      LEFT JOIN tipo t ON c.tipo = t.id
      LEFT JOIN marca m ON c.marca = m.id
      LEFT JOIN modelo mo ON c.modelo = mo.id
      LEFT JOIN sucursal s ON c.sucursal_id = s.id
      WHERE c.activo = 1
      ORDER BY c.id DESC
      LIMIT ? OFFSET ?
    `, [comunicacionesPageCfg.limit, comunicacionesPageCfg.offset]);

    // Intendencia
    const [intendenciaCount] = await pool.query('SELECT COUNT(*) AS total FROM Intendencia WHERE activo = 1');
    const totalIntendencia = intendenciaCount[0].total;
    const [intendencia] = await pool.query(`
      SELECT i.id, i.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             i.serial, i.cantidad, s.nombre AS sucursal, 'Intendencia' AS comision
      FROM Intendencia i
      LEFT JOIN tipo t ON i.tipo = t.id
      LEFT JOIN marca m ON i.marca = m.id
      LEFT JOIN modelo mo ON i.modelo = mo.id
      LEFT JOIN sucursal s ON i.sucursal_id = s.id
      WHERE i.activo = 1
      ORDER BY i.id DESC
      LIMIT ? OFFSET ?
    `, [intendenciaPageCfg.limit, intendenciaPageCfg.offset]);

    // Sanidad
    const [sanidadCount] = await pool.query('SELECT COUNT(*) AS total FROM Sanidad WHERE activo = 1');
    const totalSanidad = sanidadCount[0].total;
    const [sanidad] = await pool.query(`
      SELECT sa.id, sa.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             sa.serial, sa.cantidad, s.nombre AS sucursal, 'Sanidad' AS comision
      FROM Sanidad sa
      LEFT JOIN tipo t ON sa.tipo = t.id
      LEFT JOIN marca m ON sa.marca = m.id
      LEFT JOIN modelo mo ON sa.modelo = mo.id
      LEFT JOIN sucursal s ON sa.sucursal_id = s.id
      WHERE sa.activo = 1
      ORDER BY sa.id DESC
      LIMIT ? OFFSET ?
    `, [sanidadPageCfg.limit, sanidadPageCfg.offset]);

    // Transportes
    const [transportesCount] = await pool.query('SELECT COUNT(*) AS total FROM Transportes WHERE activo = 1');
    const totalTransportes = transportesCount[0].total;
    const [transportes] = await pool.query(`
      SELECT tr.id, tr.numero_inventario,
             t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
             tr.serial, tr.cantidad, s.nombre AS sucursal, 'Transportes' AS comision
      FROM Transportes tr
      LEFT JOIN tipo t ON tr.tipo = t.id
      LEFT JOIN marca m ON tr.marca = m.id
      LEFT JOIN modelo mo ON tr.modelo = mo.id
      LEFT JOIN sucursal s ON tr.sucursal_id = s.id
      WHERE tr.activo = 1
      ORDER BY tr.id DESC
      LIMIT ? OFFSET ?
    `, [transportesPageCfg.limit, transportesPageCfg.offset]);
// Previo: consultar en la BD las opciones de filtros
    const [tipos] = await pool.query("SELECT id, nombre FROM tipo");
    const [marcas] = await pool.query("SELECT id, nombre FROM marca");
    const [responsables] = await pool.query("SELECT id, nombre, sucursal_id FROM responsable");
    const [sucursales] = await pool.query("SELECT id, nombre FROM sucursal");
    const [comisiones] = await pool.query('SELECT * FROM comision');
    try {
      const [actasPorComisionRows] = await pool.query(`
        SELECT comision_id,
               COUNT(*) AS total_actas,
               MAX(CONCAT(anio, '-', LPAD(mes, 2, '0'))) AS ultimo_periodo
        FROM actas_revista_comision
        GROUP BY comision_id
      `);
      actasPorComision = actasPorComisionRows || [];

      const [actasRevistaAdminRows] = await pool.query(`
        SELECT a.id, a.comision_id, c.nombre AS comision_nombre, a.anio, a.mes,
               CONCAT(a.anio, '-', LPAD(a.mes, 2, '0')) AS periodo,
               a.pdf_path, a.created_at, a.updated_at, u.username AS cargado_por
        FROM actas_revista_comision a
        INNER JOIN comision c ON c.id = a.comision_id
        LEFT JOIN usuario u ON u.id = a.user_id
        ORDER BY a.anio DESC, a.mes DESC, a.created_at DESC
        LIMIT 1000
      `);
      actasRevistaAdmin = actasRevistaAdminRows || [];

      const [actasPeriodosRows] = await pool.query(`
        SELECT DISTINCT CONCAT(anio, '-', LPAD(mes, 2, '0')) AS periodo
        FROM actas_revista_comision
        ORDER BY periodo DESC
        LIMIT 120
      `);
      actasPeriodos = actasPeriodosRows || [];
    } catch (actasErr) {
      // Si falla la lectura de actas, el dashboard sigue funcionando.
      actasPorComision = [];
      actasRevistaAdmin = [];
      actasPeriodos = [];
    }

    // Unir todos los inventarios activos en un solo array
    const inventariosTodos = [
      ...almacen,
      ...comunicaciones,
      ...intendencia,
      ...sanidad,
      ...transportes
    ];
    // Logs de inventario (últimos 10 para el dashboard)
    const [inventarioLogs] = await pool.query(`
      SELECT l.id, l.tabla, l.inventario_id, l.accion, 
             l.usuario_id, u.username, l.detalle, l.fecha,
             COALESCE(
               (SELECT numero_inventario FROM Almacen WHERE id = l.inventario_id AND l.tabla = 'Almacen'),
               (SELECT numero_inventario FROM Comunicaciones WHERE id = l.inventario_id AND l.tabla = 'Comunicaciones'),
               (SELECT numero_inventario FROM Intendencia WHERE id = l.inventario_id AND l.tabla = 'Intendencia'),
               (SELECT numero_inventario FROM Sanidad WHERE id = l.inventario_id AND l.tabla = 'Sanidad'),
               (SELECT numero_inventario FROM Transportes WHERE id = l.inventario_id AND l.tabla = 'Transportes'),
               CONCAT('ID:', l.inventario_id)
             ) AS numero_inventario
      FROM inventario_logs l
      LEFT JOIN usuario u ON l.usuario_id = u.id
      ORDER BY l.fecha DESC
      LIMIT 10
    `);

    // Calcular información de paginación
    const usersPagination = calculatePaginationInfo(totalUsuarios, usersPageCfg.page, usersPageCfg.limit);
    const solicitudesPagination = calculatePaginationInfo(totalSolicitudes, solicitudesPageCfg.page, solicitudesPageCfg.limit);
    const itemsEliminadosPagination = calculatePaginationInfo(totalItemsEliminados, itemsProcesoPageCfg.page, itemsProcesoPageCfg.limit);
    
    // Calcular información de paginación para inventarios
    const almacenPagination = calculatePaginationInfo(totalAlmacen, almacenPageCfg.page, almacenPageCfg.limit);
    const comunicacionesPagination = calculatePaginationInfo(totalComunicaciones, comunicacionesPageCfg.page, comunicacionesPageCfg.limit);
    const intendenciaPagination = calculatePaginationInfo(totalIntendencia, intendenciaPageCfg.page, intendenciaPageCfg.limit);
    const sanidadPagination = calculatePaginationInfo(totalSanidad, sanidadPageCfg.page, sanidadPageCfg.limit);
    const transportesPagination = calculatePaginationInfo(totalTransportes, transportesPageCfg.page, transportesPageCfg.limit);
    
    // Generar URLs de paginación
    const baseUrl = '/admin/dashboard';
    const usersUrls = generatePaginationUrls(
      baseUrl,
      usersPageCfg.page,
      usersPagination.totalPages,
      usersPageCfg.limit,
      { tab: "usuarios" }
    );
    const solicitudesUrls = generatePaginationUrls(
      baseUrl,
      solicitudesPageCfg.page,
      solicitudesPagination.totalPages,
      solicitudesPageCfg.limit,
      { tab: "solicitudes" }
    );
    const itemsEliminadosUrls = generatePaginationUrls(
      baseUrl,
      itemsProcesoPageCfg.page,
      itemsEliminadosPagination.totalPages,
      itemsProcesoPageCfg.limit,
      { tab: "items" }
    );
    
    // URLs de paginación para inventarios
    const almacenUrls = generatePaginationUrls(
      baseUrl,
      almacenPageCfg.page,
      almacenPagination.totalPages,
      almacenPageCfg.limit,
      { tab: "inventarios", inventario_tab: "almacen" }
    );
    const comunicacionesUrls = generatePaginationUrls(
      baseUrl,
      comunicacionesPageCfg.page,
      comunicacionesPagination.totalPages,
      comunicacionesPageCfg.limit,
      { tab: "inventarios", inventario_tab: "comunicaciones" }
    );
    const intendenciaUrls = generatePaginationUrls(
      baseUrl,
      intendenciaPageCfg.page,
      intendenciaPagination.totalPages,
      intendenciaPageCfg.limit,
      { tab: "inventarios", inventario_tab: "intendencia" }
    );
    const sanidadUrls = generatePaginationUrls(
      baseUrl,
      sanidadPageCfg.page,
      sanidadPagination.totalPages,
      sanidadPageCfg.limit,
      { tab: "inventarios", inventario_tab: "sanidad" }
    );
    const transportesUrls = generatePaginationUrls(
      baseUrl,
      transportesPageCfg.page,
      transportesPagination.totalPages,
      transportesPageCfg.limit,
      { tab: "inventarios", inventario_tab: "transportes" }
    );

    // Ítems nuevos con paginación
    const [itemsNuevosCount] = await pool.query('SELECT COUNT(*) AS total FROM solicitudes_items');
    const totalItemsNuevos = itemsNuevosCount[0].total;
    
    const [itemsNuevos] = await pool.query(`
      SELECT 
        si.id,
        u.username AS usuario,
        si.numero_inventario,
        t.nombre AS tipo_nombre,
        m.nombre AS marca_nombre,
        mo.nombre AS modelo_nombre,
        si.serial,
        si.cantidad,
        si.estado,
        si.observaciones,
        si.created_at
      FROM solicitudes_items si
      LEFT JOIN usuario u ON si.user_id = u.id
      LEFT JOIN tipo t ON si.tipo = t.id
      LEFT JOIN marca m ON si.marca = m.id
      LEFT JOIN modelo mo ON si.modelo = mo.id
      ORDER BY si.created_at DESC
      LIMIT ? OFFSET ?
    `, [itemsNuevosPageCfg.limit, itemsNuevosPageCfg.offset]);

    // Calcular información de paginación para ítems nuevos
    const itemsNuevosPagination = calculatePaginationInfo(
      totalItemsNuevos,
      itemsNuevosPageCfg.page,
      itemsNuevosPageCfg.limit
    );
    const itemsNuevosUrls = generatePaginationUrls(
      baseUrl,
      itemsNuevosPageCfg.page,
      itemsNuevosPagination.totalPages,
      itemsNuevosPageCfg.limit,
      { tab: "items-nuevos" }
    );

    // Renderizar vista
    res.render('admin/dashboard', {
      user: req.session.user,
      totalUsuarios,
      users,
      usersPagination,
      usersUrls,
      solicitudes,
      solicitudesPagination,
      solicitudesUrls,
      solicitudesNuevosCount: solicitudesNuevosPendientes[0].total,
      totalSolicitudesPendientes,
      totalSolicitudesAprobadas,
      totalSolicitudesRechazadas,
      itemsEliminados,
      itemsEliminadosPagination,
      itemsEliminadosUrls,
      inventarioLogs,
      comisiones,
      almacen,
      almacenPagination,
      almacenUrls,
      comunicaciones,
      comunicacionesPagination,
      comunicacionesUrls,
      intendencia,
      intendenciaPagination,
      intendenciaUrls,
      sanidad,
      sanidadPagination,
      sanidadUrls,
      transportes,
      transportesPagination,
      transportesUrls,
      itemsNuevos,
      itemsNuevosPagination,
      itemsNuevosUrls,
      tipos,
      marcas,
      responsables,
      sucursales,
      actasPorComision,
      actasRevistaAdmin,
      actasPeriodos,
      inventariosTodos,
      pagination: req.pagination
    });

  } catch (err) {
    // Error silencioso para seguridad
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Error cargando dashboard admin' 
      : `Error cargando dashboard admin: ${err.message}`;
    res.status(500).send(errorMessage);
  }
});

// =======================
// API: Actas por comisión y mes (Admin)
// =======================
router.get("/api/actas-revista", requireAdmin, async (req, res) => {
  try {
    const comisionId = parseInt(req.query.comisionId, 10);
    const periodo = (req.query.periodo || "").trim();

    if (!Number.isInteger(comisionId) || comisionId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Comisión inválida"
      });
    }

    let query = `
      SELECT a.id, a.comision_id, c.nombre AS comision_nombre, a.anio, a.mes,
             CONCAT(a.anio, '-', LPAD(a.mes, 2, '0')) AS periodo,
             a.pdf_path, a.created_at, a.updated_at, u.username AS cargado_por
      FROM actas_revista_comision a
      INNER JOIN comision c ON c.id = a.comision_id
      LEFT JOIN usuario u ON u.id = a.user_id
      WHERE a.comision_id = ?
    `;
    const params = [comisionId];

    if (periodo) {
      const [anioStr, mesStr] = periodo.split("-");
      const anio = parseInt(anioStr, 10);
      const mes = parseInt(mesStr, 10);

      if (Number.isInteger(anio) && Number.isInteger(mes) && mes >= 1 && mes <= 12) {
        query += " AND a.anio = ? AND a.mes = ?";
        params.push(anio, mes);
      }
    }

    query += " ORDER BY a.anio DESC, a.mes DESC, a.created_at DESC";

    const [actas] = await pool.query(query, params);

    res.json({
      success: true,
      actas
    });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).json({
      success: false,
      message: "Error consultando actas"
    });
  }
});

// =======================
// Exportar actas mensuales consolidadas (Admin)
// =======================
router.get("/actas-revista/export", requireAdmin, async (req, res) => {
  try {
    const comisionId = parseInt(req.query.comisionId, 10);
    const periodo = (req.query.periodo || "").trim();

    let query = `
      SELECT c.nombre AS comision, CONCAT(a.anio, '-', LPAD(a.mes, 2, '0')) AS periodo,
             u.username AS cargado_por, a.created_at, a.pdf_path
      FROM actas_revista_comision a
      INNER JOIN comision c ON c.id = a.comision_id
      LEFT JOIN usuario u ON u.id = a.user_id
      WHERE 1=1
    `;
    const params = [];

    if (Number.isInteger(comisionId) && comisionId > 0) {
      query += " AND a.comision_id = ?";
      params.push(comisionId);
    }

    if (periodo) {
      const [anioStr, mesStr] = periodo.split("-");
      const anio = parseInt(anioStr, 10);
      const mes = parseInt(mesStr, 10);
      if (Number.isInteger(anio) && Number.isInteger(mes) && mes >= 1 && mes <= 12) {
        query += " AND a.anio = ? AND a.mes = ?";
        params.push(anio, mes);
      }
    }

    query += " ORDER BY a.anio DESC, a.mes DESC, a.created_at DESC";
    const [rows] = await pool.query(query, params);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Actas Mensuales");

    worksheet.columns = [
      { header: "Comisión", key: "comision", width: 20 },
      { header: "Periodo", key: "periodo", width: 14 },
      { header: "Cargado por", key: "cargado_por", width: 22 },
      { header: "Fecha de carga", key: "fecha_carga", width: 24 },
      { header: "Ruta PDF", key: "pdf_path", width: 45 }
    ];

    rows.forEach((row) => {
      worksheet.addRow({
        comision: row.comision,
        periodo: row.periodo,
        cargado_por: row.cargado_por || "N/A",
        fecha_carga: row.created_at ? new Date(row.created_at).toLocaleString() : "",
        pdf_path: row.pdf_path
      });
    });

    worksheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "1F4E78" }
      };
    });

    const uploaders = [...new Set(rows.map((r) => r.cargado_por).filter(Boolean))];
    const metadata = buildTraceMetadata({
      fileName: "actas_mensuales_comisiones.xlsx",
      uploadedBy: uploaders.length > 0 ? uploaders.slice(0, 5).join(", ") : "N/A",
      uploadedAt: rows.length > 0 && rows[0].created_at ? new Date(rows[0].created_at).toISOString() : "N/A",
      downloadedBy: req.session.user?.username || `user_${req.session.user?.id || "unknown"}`,
      downloadedAt: new Date().toISOString(),
      sourceType: "excel_actas_mensuales"
    });
    await addExcelTraceability({ workbook, metadata });

    const fileName = sanitizeDownloadFilename("actas_mensuales_comisiones.xlsx", ".xlsx");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error exportando actas mensuales");
  }
});

//===================================
// Traspaso sucursal y responsable (con mensaje detallado)
//===================================
router.post("/inventario/:area/:id/traspasar", requireAdmin, async (req, res) => {
  try {
    const { area, id } = req.params;
    const { nueva_sucursal, nuevo_responsable } = req.body;

    // Validar ID
    if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
      return res.status(400).send("ID inválido");
    }

    // Validar parámetros requeridos
    if (!nueva_sucursal || !nuevo_responsable) {
      return res.status(400).send("Parámetros requeridos faltantes");
    }

    // Lista blanca (minúsculas)
    const areasPermitidas = ["almacen", "comunicaciones", "intendencia", "sanidad", "transportes"];
    if (!areasPermitidas.includes(area)) {
      return res.status(400).send("Área inválida");
    }

    // IMPORTANTE: el nombre real de las tablas en BD tiene mayúscula inicial
    const areaTabla = {
      almacen: "Almacen",
      comunicaciones: "Comunicaciones",
      intendencia: "Intendencia",
      sanidad: "Sanidad",
      transportes: "Transportes"
    }[area];

    // 📌 Obtener sucursal actual usando prepared statement
    const [[sucursalAnterior]] = await pool.query(
      "SELECT s.nombre FROM ?? a LEFT JOIN sucursal s ON a.sucursal_id = s.id WHERE a.id = ?", 
      [areaTabla, parseInt(id)]
    );

    // 📌 Obtener nueva sucursal
    const [[sucursalNueva]] = await pool.query(
      "SELECT nombre FROM sucursal WHERE id = ?", 
      [parseInt(nueva_sucursal)]
    );

    // ✅ Actualizar registro usando prepared statement
    await pool.query(
      "UPDATE ?? SET sucursal_id = ?, responsable = ? WHERE id = ?",
      [areaTabla, parseInt(nueva_sucursal), parseInt(nuevo_responsable), parseInt(id)]
    );

    // Guardar en logs
    await pool.query(
      "INSERT INTO inventario_logs (tabla, inventario_id, accion, usuario_id, detalle) VALUES (?, ?, 'UPDATE', ?, ?)",
      [
        areaTabla,
        id,
        req.session.user.id,
        JSON.stringify({
          traspaso: true,
          sucursalAnterior: sucursalAnterior ? sucursalAnterior.nombre : "Desconocida",
          nuevaSucursal: sucursalNueva ? sucursalNueva.nombre : "Desconocida",
          nuevo_responsable
        })
      ]
    );

    // 📢 Redirigir con mensaje en query string
    res.redirect(
      `/admin/dashboard?msg=El ítem pasó de ${sucursalAnterior?.nombre || "desconocida"} a ${sucursalNueva?.nombre || "desconocida"}`
    );
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error al realizar el traspaso");
  }
});

// ===========================
// Inventario - Editar Ítem
// ===========================
const tablasPermitidas = ["Transportes", "Sanidad", "Intendencia", "Comunicaciones", "Almacen"];
// Mostrar formulario de edición
router.get("/inventario/:id/editar", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { tabla } = req.query;

    // Validar ID
    if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
      return res.status(400).send("ID inválido");
    }

    // Validar tabla
    if (!tabla || !tablasPermitidas.includes(tabla)) {
      return res.status(400).send("Tabla inválida");
    }

    // Validar ID antes de usar
    const itemId = parseInt(id);
    if (isNaN(itemId) || itemId <= 0) {
      return res.status(400).send("ID inválido");
    }
    
    // Traer el item específico usando nombre de tabla validado
    const [rows] = await pool.query(`SELECT * FROM ${tabla} WHERE id = ?`, [itemId]);
    if (rows.length === 0) {
      return res.status(404).send("Ítem no encontrado");
    }

    // Traer catálogos
    const [tipos] = await pool.query("SELECT id, nombre FROM tipo");
    const [marcas] = await pool.query("SELECT id, nombre FROM marca");
    const [modelos] = await pool.query("SELECT id, nombre FROM modelo");
    const [responsables] = await pool.query("SELECT id, nombre FROM responsable");

    // Render con catálogos incluidos
    res.render("inventario_edit", { 
      item: rows[0], 
      tabla, 
      tipos, 
      marcas, 
      modelos, 
      responsables 
    });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error cargando ítem");
  }
});


// Guardar cambios del ítem
router.post("/inventario/:id/editar", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { tabla, tipo, marca, modelo, serial, cantidad, responsable } = req.body;

    // Validar ID
    if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
      return res.status(400).send("ID inválido");
    }

    // Validar tabla
    if (!tabla || !tablasPermitidas.includes(tabla)) {
      return res.status(400).send("Tabla inválida");
    }

    // Validar datos de entrada
    if (!tipo || !marca || !modelo || cantidad === undefined || !responsable) {
      return res.status(400).send("Datos requeridos faltantes");
    }

    // Usar prepared statement para UPDATE
    await pool.query(
      "UPDATE ?? SET tipo=?, marca=?, modelo=?, serial=?, cantidad=?, responsable=? WHERE id=?",
      [tabla, parseInt(tipo), parseInt(marca), parseInt(modelo), serial || null, parseInt(cantidad), parseInt(responsable), parseInt(id)]
    );

    res.redirect("/admin/dashboard#inventario");
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error actualizando ítem");
  }
});

//constante de exceljs

const ExcelJS = require('exceljs');

// =======================
// Exportar inventario a Excel (con encabezado y títulos)
// =======================
router.get('/export/:comisionId', requireAdmin, async (req, res) => {
  try {
    const { comisionId } = req.params;

    let query = '';
    switch (parseInt(comisionId)) {
     //Almacen
      case 5:
        query = `
          SELECT a.id, a.numero_inventario,
                 t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
                 a.serial, a.cantidad,
                 r.nombre AS responsable, s.nombre AS sucursal
          FROM Almacen a
          LEFT JOIN tipo t ON a.tipo = t.id
          LEFT JOIN marca m ON a.marca = m.id
          LEFT JOIN modelo mo ON a.modelo = mo.id
          LEFT JOIN responsable r ON a.responsable = r.id
          LEFT JOIN sucursal s ON a.sucursal_id = s.id
          WHERE a.activo = 1
        `;
        break;
      //Comunicaciones
      case 4:
        query = `
          SELECT c.id, c.numero_inventario,
                 t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
                 c.serial, c.cantidad,
                 r.nombre AS responsable, s.nombre AS sucursal
          FROM Comunicaciones c
          LEFT JOIN tipo t ON c.tipo = t.id
          LEFT JOIN marca m ON c.marca = m.id
          LEFT JOIN modelo mo ON c.modelo = mo.id
          LEFT JOIN responsable r ON c.responsable = r.id
          LEFT JOIN sucursal s ON c.sucursal_id = s.id
          WHERE c.activo = 1
        `;
        break;
       //Intendencia
      case 3:
        query = `
          SELECT i.id, i.numero_inventario,
                 t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
                 i.serial, i.cantidad,
                 r.nombre AS responsable, s.nombre AS sucursal
          FROM Intendencia i
          LEFT JOIN tipo t ON i.tipo = t.id
          LEFT JOIN marca m ON i.marca = m.id
          LEFT JOIN modelo mo ON i.modelo = mo.id
          LEFT JOIN responsable r ON i.responsable = r.id
          LEFT JOIN sucursal s ON i.sucursal_id = s.id
          WHERE i.activo = 1
        `;
        break;
        //sanidad
      case 2:
        query = `
          SELECT s.id, s.numero_inventario,
                 t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
                 s.serial, s.cantidad,
                 r.nombre AS responsable, su.nombre AS sucursal
          FROM Sanidad s
          LEFT JOIN tipo t ON s.tipo = t.id
          LEFT JOIN marca m ON s.marca = m.id
          LEFT JOIN modelo mo ON s.modelo = mo.id
          LEFT JOIN responsable r ON s.responsable = r.id
          LEFT JOIN sucursal su ON s.sucursal_id = su.id
          WHERE s.activo = 1
        `;
        break;
       //Transportes
      case 1:
        query = `
          SELECT tr.id, tr.numero_inventario,
                 t.nombre AS tipo, m.nombre AS marca, mo.nombre AS modelo,
                 tr.serial, tr.cantidad,
                 r.nombre AS responsable, s.nombre AS sucursal
          FROM Transportes tr
          LEFT JOIN tipo t ON tr.tipo = t.id
          LEFT JOIN marca m ON tr.marca = m.id
          LEFT JOIN modelo mo ON tr.modelo = mo.id
          LEFT JOIN responsable r ON tr.responsable = r.id
          LEFT JOIN sucursal s ON tr.sucursal_id = s.id
          WHERE tr.activo = 1
        `;
        break;
      default:
        return res.status(400).send('Comisión inválida');
    }

    const [rows] = await pool.query(query);
    const comisionNombre = ({
      1: "Transportes",
      2: "Sanidad",
      3: "Intendencia",
      4: "Comunicaciones",
      5: "Almacen"
    })[parseInt(comisionId)] || "Comision";

    // Crear Excel con estilo
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Inventario');

    // Encabezado principal
    worksheet.mergeCells('A1:I1');
    worksheet.getCell('A1').value = 'Inventario de Comisión';
    worksheet.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getCell('A1').font = { size: 16, bold: true };

    // Fecha
    worksheet.mergeCells('A2:I2');
    worksheet.getCell('A2').value = `Generado el: ${new Date().toLocaleDateString()}`;
    worksheet.getCell('A2').alignment = { horizontal: 'center' };

    worksheet.addRow([]);

    // Columnas con títulos
    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Número Inventario', key: 'numero_inventario', width: 20 },
      { header: 'Tipo', key: 'tipo', width: 20 },
      { header: 'Marca', key: 'marca', width: 20 },
      { header: 'Modelo', key: 'modelo', width: 20 },
      { header: 'Serial', key: 'serial', width: 20 },
      { header: 'Cantidad', key: 'cantidad', width: 10 },
      { header: 'Responsable', key: 'responsable', width: 25 },
      { header: 'Sucursal', key: 'sucursal', width: 15 }
    ];

    // 🔹 Insertar primero los encabezados en la fila
    worksheet.addRow(worksheet.columns.map(col => col.header));

    // 🔹 Luego los datos
    rows.forEach(row => {
      worksheet.addRow(row);
    });

    // Estilo para la fila de títulos
    worksheet.getRow(5).eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '4472C4' }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    // Bordes para los registros
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 5) {
        row.eachCell(cell => {
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
        });
      }
    });

    // Espacio para firmas
    worksheet.addRow([]);
    worksheet.addRow([]);
    worksheet.mergeCells(`B${worksheet.lastRow.number + 1}:C${worksheet.lastRow.number + 1}`);
    worksheet.getCell(`B${worksheet.lastRow.number}`).value = '_________________________';
    worksheet.mergeCells(`F${worksheet.lastRow.number}:G${worksheet.lastRow.number + 1}`);
    worksheet.getCell(`F${worksheet.lastRow.number}`).value = '_________________________';

    worksheet.addRow([]);
    worksheet.getCell(`B${worksheet.lastRow.number}`).value = 'Responsable';
    worksheet.getCell(`F${worksheet.lastRow.number}`).value = 'Vo. Bo.';

    const metadata = buildTraceMetadata({
      fileName: `comision_${comisionId}_inventario.xlsx`,
      uploadedBy: "Sistema SAP",
      uploadedAt: new Date().toISOString(),
      downloadedBy: req.session.user?.username || `user_${req.session.user?.id || "unknown"}`,
      downloadedAt: new Date().toISOString(),
      sourceType: `excel_inventario_${comisionNombre}`
    });
    await addExcelTraceability({ workbook, metadata });

    const fileName = sanitizeDownloadFilename(`comision_${comisionId}_inventario.xlsx`, ".xlsx");

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName}"`
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error exportando inventario');
  }
});


// =======================
// CRUD de usuarios
// =======================
async function cargarCatalogosDeUsuario() {
  const [roles] = await pool.query('SELECT id, nombre FROM rol');
  const [sucursales] = await pool.query('SELECT id, nombre FROM sucursal');
  const [comisiones] = await pool.query('SELECT id, nombre FROM comision');
  return { roles, sucursales, comisiones };
}

router.get('/users/create', requireAdmin, async (req, res) => {
  try {
    const catalogos = await cargarCatalogosDeUsuario();
    res.render('admin-create-user', { ...catalogos, error: null });
  } catch (err) {
    console.error('Error cargando formulario de creación de usuario:', err);
    res.status(500).send('Error al cargar formulario de creación');
  }
});

router.post('/users/create', requireAdmin, async (req, res) => {
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  const rolId = parseInt(req.body.rolId, 10);
  const comisionId = parseInt(req.body.comisionId, 10);
  const sucursalId = parseInt(req.body.sucursalId, 10);

  const responderError = async (mensaje) => {
    const catalogos = await cargarCatalogosDeUsuario();
    return res.status(400).render('admin-create-user', { ...catalogos, error: mensaje });
  };

  try {
    if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) {
      return await responderError('El usuario debe tener entre 3 y 50 caracteres alfanuméricos o guion bajo.');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
      return await responderError('El correo electrónico no es válido.');
    }

    if (!esPasswordFuerte(password)) {
      return await responderError(
        'La contraseña debe tener al menos 12 caracteres e incluir mayúscula, minúscula, número y símbolo.'
      );
    }

    // Los identificadores deben existir realmente: evita asignar roles o comisiones arbitrarias.
    const [[rol]] = await pool.query('SELECT id FROM rol WHERE id = ?', [rolId]);
    const [[comision]] = await pool.query('SELECT id FROM comision WHERE id = ?', [comisionId]);
    const [[sucursal]] = await pool.query('SELECT id FROM sucursal WHERE id = ?', [sucursalId]);

    if (!rol || !comision || !sucursal) {
      return await responderError('Rol, comisión o sucursal inválidos.');
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await pool.query(
      'INSERT INTO usuario (username, email, password, rol_id, comision_id, sucursal_id) VALUES (?, ?, ?, ?, ?, ?)',
      [username, email, hashedPassword, rol.id, comision.id, sucursal.id]
    );

    console.info(
      `Usuario creado: ${username} (rol ${rol.id}) por admin ${req.session.user?.username} desde ${req.ip}`
    );
    res.redirect('/admin/users');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return responderError('El usuario o el correo ya existen.').catch(() => res.status(400).send('Datos duplicados'));
    }
    console.error('Error creando usuario:', err);
    res.status(500).send('Error al crear usuario');
  }
});

router.get('/users', requireAdmin, async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.id, u.username, u.email, r.nombre AS rol, c.nombre AS comision, s.nombre AS sucursal
      FROM usuario u
      LEFT JOIN rol r ON u.rol_id = r.id
      LEFT JOIN comision c ON u.comision_id = c.id
      LEFT JOIN sucursal s ON u.sucursal_id = s.id
    `);

    res.render('admin-users', { users });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error listando usuarios');
  }
});

router.get('/users/edit/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [[user]] = await pool.query('SELECT * FROM usuario WHERE id = ?', [id]);
    if (!user) return res.status(404).send('Usuario no encontrado');

    const [roles] = await pool.query('SELECT * FROM rol');
    const [sucursales] = await pool.query('SELECT * FROM sucursal');
    const [comisiones] = await pool.query('SELECT * FROM comision');

    res.render('admin-edit-user', { user, roles, sucursales, comisiones });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error cargando usuario');
  }
});

router.post('/users/edit/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { username, email, rolId, comisionId, sucursalId } = req.body;

    await pool.query(
      'UPDATE usuario SET username = ?, email = ?, rol_id = ?, comision_id = ?, sucursal_id = ? WHERE id = ?',
      [username, email, rolId, comisionId, sucursalId, id]
    );

    res.redirect('/admin/users');
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error editando usuario');
  }
});

router.post('/users/delete/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM usuario WHERE id = ?', [id]);
    res.redirect('/admin/users');
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error eliminando usuario');
  }
});

// =======================
// Solicitudes e ítems eliminados
// =======================
router.get('/solicitudes', requireAdmin, async (req, res) => {
  try {
    await ensureTipoRequerimientoColumn();

    const [solicitudes] = await pool.query(`
      SELECT 
        s.id,
        u.username AS usuario,
        c.nombre   AS comision,
        COALESCE(a.numero_inventario, co.numero_inventario, i2.numero_inventario, sa.numero_inventario, tr.numero_inventario) AS numero_inventario,
        s.pdf_solicitud,
        s.pdf_destruccion, 
        s.estado, 
        s.tipo_requerimiento,
        s.observaciones,
        s.created_at
      FROM solicitudes s
      JOIN usuario  u ON s.user_id    = u.id
      JOIN comision c ON s.comision_id = c.id
      LEFT JOIN Almacen        a  ON s.comision_id = 5 AND s.item_id = a.id
      LEFT JOIN Comunicaciones co ON s.comision_id = 4 AND s.item_id = co.id
      LEFT JOIN Intendencia    i2 ON s.comision_id = 3 AND s.item_id = i2.id
      LEFT JOIN Sanidad        sa ON s.comision_id = 2 AND s.item_id = sa.id
      LEFT JOIN Transportes    tr ON s.comision_id = 1 AND s.item_id = tr.id
      ORDER BY s.created_at DESC
    `);

    const [itemsEliminados] = await pool.query(`
      SELECT 
        inv.id, 
        inv.numero_inventario, 
        t.nombre AS tipo_nombre,
        m.nombre AS marca_nombre, 
        mo.nombre AS modelo_nombre, 
        inv.serial, 
        inv.cantidad, 
        r.nombre AS responsable_nombre,
        s.nombre AS sucursal_nombre,
        inv.comision_id
      FROM (
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 5 as comision_id, activo FROM Almacen
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 4 as comision_id, activo FROM Comunicaciones
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 3 as comision_id, activo FROM Intendencia
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 2 as comision_id, activo FROM Sanidad
        UNION ALL
        SELECT id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, 1 as comision_id, activo FROM Transportes
      ) inv
      LEFT JOIN tipo t ON inv.tipo = t.id
      LEFT JOIN marca m ON inv.marca = m.id
      LEFT JOIN modelo mo ON inv.modelo = mo.id
      LEFT JOIN responsable r ON inv.responsable = r.id
      LEFT JOIN sucursal s ON inv.sucursal_id = s.id
      WHERE inv.activo = 0
      ORDER BY inv.id DESC
    `);

    res.render('solicitudes-admin', { solicitudes, itemsEliminados });
  } catch (err) {
    // Error silencioso para seguridad
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Error cargando solicitudes' 
      : `Error cargando solicitudes: ${err.message}`;
    res.status(500).send(errorMessage);
  }
});

// =======================
// Aprobar solicitud (Admin)
// =======================
router.post("/solicitudes/:id/aprobar", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const adminId = req.session.user.id;
  let conn;

  try {
    await ensureTipoRequerimientoColumn();

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Buscar la solicitud
    const [rows] = await conn.query("SELECT * FROM solicitudes WHERE id = ?", [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).send("Solicitud no encontrada");
    }
    const solicitud = rows[0];

    // 2. Validar estado pendiente
    if (solicitud.estado !== "pendiente") {
      await conn.rollback();
      return res.status(400).send("Solo se pueden aprobar solicitudes pendientes");
    }

    // 3. Determinar tabla de inventario según comisión
    const TABLAS_COMISION = {
      5: "Almacen",
      4: "Comunicaciones",
      3: "Intendencia",
      2: "Sanidad",
      1: "Transportes"
    };
    const tableName = TABLAS_COMISION[solicitud.comision_id];
    if (!tableName) {
      await conn.rollback();
      return res.status(500).send("Comisión inválida");
    }

    if (!solicitud.item_id) {
      await conn.rollback();
      return res.status(400).send("Solicitud inválida: no tiene ítem asociado");
    }

    // 4. Desactivar ítem en inventario
    await conn.query(`UPDATE \`${tableName}\` SET activo = 0 WHERE id = ?`, [solicitud.item_id]);
    await addInventarioLog(conn, tableName, solicitud.item_id, "DELETE", req.session.user.id, {
    accion: "DESACTIVACION_POR_SOLICITUD",
    solicitud_id: solicitud.id
    });

    // 5. Actualizar solicitud
    const [updateResult] = await conn.query(
      "UPDATE solicitudes SET estado = ?, procesado_por = ?, procesado_at = NOW() WHERE id = ?",
      ["aprobada_en_espera_de_evidencia", adminId, id]
    );
    if (!updateResult || updateResult.affectedRows === 0) {
      await conn.rollback();
      return res.status(400).send("No se pudo actualizar el estado de la solicitud");
    }

    await conn.commit();
    res.redirect("/admin/dashboard?tab=solicitudes&solicitudMsg=aprobada");
  } catch (err) {
    if (conn) await conn.rollback();
    res.status(500).send("Error aprobando solicitud");
  } finally {
    if (conn) conn.release();
  }
});

// =======================
// Rechazar solicitud (Admin)
// =======================
router.post("/solicitudes/:id/rechazar", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { observaciones } = req.body;
  const adminId = req.session.user.id;

  // Validar que se proporcionen observaciones
  if (!observaciones || observaciones.trim() === '') {
    return res.status(400).send("Las observaciones son obligatorias para rechazar una solicitud");
  }

  try {
    const [result] = await pool.query(
      "UPDATE solicitudes SET estado = ?, procesado_por = ?, procesado_at = NOW(), observaciones = ? WHERE id = ? AND estado = 'pendiente'",
      ["rechazada", adminId, observaciones.trim(), id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).send("No se pudo rechazar la solicitud (estado inválido o inexistente)");
    }

    // Solicitud rechazada exitosamente
    res.redirect("/admin/dashboard?tab=solicitudes&solicitudMsg=rechazada");
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error rechazando solicitud");
  }
});

// =======================
// Traspasar ítem de solicitud en proceso (Admin)
// =======================
router.post("/solicitudes/:id/traspasar-item", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const nuevaSucursal = parseInt(req.body.nueva_sucursal, 10);
  const nuevoResponsable = parseInt(req.body.nuevo_responsable, 10);
  let conn;

  if (!Number.isInteger(nuevaSucursal) || !Number.isInteger(nuevoResponsable)) {
    return res.status(400).send("Sucursal y responsable son obligatorios");
  }

  try {
    await ensureTipoRequerimientoColumn();

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [solicitudRows] = await conn.query(
      `SELECT id, item_id, comision_id, estado, tipo_requerimiento
       FROM solicitudes
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    if (solicitudRows.length === 0) {
      await conn.rollback();
      return res.status(404).send("Solicitud no encontrada");
    }

    const solicitud = solicitudRows[0];
    if (solicitud.tipo_requerimiento !== "traspaso") {
      await conn.rollback();
      return res.status(400).send("Esta solicitud no es de tipo traspaso");
    }

    if (!["aprobada_en_espera_de_evidencia", "finalizada"].includes(solicitud.estado)) {
      await conn.rollback();
      return res.status(400).send("La solicitud no está en estado procesable");
    }

    const TABLAS_COMISION = {
      5: "Almacen",
      4: "Comunicaciones",
      3: "Intendencia",
      2: "Sanidad",
      1: "Transportes"
    };
    const tableName = TABLAS_COMISION[solicitud.comision_id];
    if (!tableName) {
      await conn.rollback();
      return res.status(400).send("Comisión inválida");
    }

    const [responsableRows] = await conn.query(
      "SELECT id, sucursal_id FROM responsable WHERE id = ? LIMIT 1",
      [nuevoResponsable]
    );
    if (responsableRows.length === 0) {
      await conn.rollback();
      return res.status(400).send("Responsable inválido");
    }
    if (Number(responsableRows[0].sucursal_id) !== nuevaSucursal) {
      await conn.rollback();
      return res.status(400).send("El responsable no pertenece a la sucursal seleccionada");
    }

    const [itemRows] = await conn.query(
      `SELECT id, sucursal_id, responsable, activo FROM \`${tableName}\` WHERE id = ? LIMIT 1`,
      [solicitud.item_id]
    );
    if (itemRows.length === 0) {
      await conn.rollback();
      return res.status(404).send("Ítem no encontrado");
    }

    const itemActual = itemRows[0];
    await conn.query(
      `UPDATE \`${tableName}\`
       SET sucursal_id = ?, responsable = ?, activo = 1
       WHERE id = ?`,
      [nuevaSucursal, nuevoResponsable, solicitud.item_id]
    );

    await conn.query(
      `UPDATE solicitudes
       SET estado = 'finalizada', procesado_por = ?, procesado_at = NOW()
       WHERE id = ?`,
      [req.session.user.id, solicitud.id]
    );

    await addInventarioLog(conn, tableName, solicitud.item_id, "UPDATE", req.session.user.id, {
      accion: "TRASPASO_POR_SOLICITUD",
      solicitud_id: solicitud.id,
      before: {
        sucursal_id: itemActual.sucursal_id,
        responsable: itemActual.responsable,
        activo: itemActual.activo
      },
      after: {
        sucursal_id: nuevaSucursal,
        responsable: nuevoResponsable,
        activo: 1
      }
    });

    await conn.commit();
    return res.redirect("/admin/dashboard?tab=items&solicitudMsg=traspasada");
  } catch (err) {
    if (conn) await conn.rollback();
    return res.status(500).send("Error procesando el traspaso");
  } finally {
    if (conn) conn.release();
  }
});


// Restaurar ítem eliminado
router.post('/items/:id/restaurar/:comisionId', requireAdmin, async (req, res) => {
  const { id, comisionId } = req.params;
  try {
    const queries = {
      5: 'UPDATE Almacen SET activo = 1 WHERE id = ?',
      4: 'UPDATE Comunicaciones SET activo = 1 WHERE id = ?',
      3: 'UPDATE Intendencia SET activo = 1 WHERE id = ?',
      2: 'UPDATE Sanidad SET activo = 1 WHERE id = ?',
      1: 'UPDATE Transportes SET activo = 1 WHERE id = ?'
    };

    const query = queries[comisionId];
    if (!query) return res.status(400).send('Comisión inválida');

    await pool.query(query, [id]);
    return res.redirect('/admin/solicitudes');
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send('Error al restaurar ítem');
  }
});

// ========================
// Ver logs de accesos
// ========================
router.get("/logs", requireAdmin, paginationMiddleware, async (req, res) => {
  try {
    const { usuario, ip, fecha } = req.query;

    // Solo mostrar logs de login y logout
    let where = "al.ruta IN ('/auth/login', '/auth/logout')";
    const params = [];

    if (usuario) {
      where += " AND u.username LIKE ?";
      params.push(`%${usuario}%`);
    }
    if (ip) {
      where += " AND al.ip LIKE ?";
      params.push(`%${ip}%`);
    }
    if (fecha) {
      where += " AND DATE(al.fecha) = ?";
      params.push(fecha);
    }

    // Contar total de registros
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM access_logs al
       LEFT JOIN usuario u ON al.usuario_id = u.id
       WHERE ${where}`,
      params
    );
    const totalLogs = countRows[0].total;

    // Consulta con filtros y paginación
    const [rows] = await pool.query(
      `SELECT al.id, al.ruta, al.metodo, al.ip, al.fecha, 
              u.username AS usuario
       FROM access_logs al
       LEFT JOIN usuario u ON al.usuario_id = u.id
       WHERE ${where}
       ORDER BY al.fecha DESC
       LIMIT ? OFFSET ?`,
      [...params, req.pagination.limit, req.pagination.offset]
    );

    // Calcular información de paginación
    const logsPagination = calculatePaginationInfo(totalLogs, req.pagination.page, req.pagination.limit);
    
    // Generar URLs de paginación
    const baseUrl = '/admin/logs';
    const logsUrls = generatePaginationUrls(
      baseUrl,
      req.pagination.page,
      logsPagination.totalPages,
      req.pagination.limit,
      { usuario, ip, fecha }
    );

    res.render("admin-logs", {
      logs: rows,
      filters: { usuario, ip, fecha },
      logsPagination,
      logsUrls,
      pagination: req.pagination
    });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error consultando logs de acceso");
  }
});

// ==============================
// Logs de Inventario (solo Admin)
// ==============================
router.get("/inventario/logs", requireAdmin, paginationMiddleware, async (req, res) => {
  try {
    // Contar total de registros
    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM inventario_logs');
    const totalLogs = countRows[0].total;

    // Consulta con paginación
    const [logs] = await pool.query(
      `SELECT l.id, l.tabla, l.inventario_id, l.accion, 
              l.usuario_id, u.username, l.detalle, l.fecha,
              COALESCE(
                (SELECT numero_inventario FROM Almacen WHERE id = l.inventario_id AND l.tabla = 'Almacen'),
                (SELECT numero_inventario FROM Comunicaciones WHERE id = l.inventario_id AND l.tabla = 'Comunicaciones'),
                (SELECT numero_inventario FROM Intendencia WHERE id = l.inventario_id AND l.tabla = 'Intendencia'),
                (SELECT numero_inventario FROM Sanidad WHERE id = l.inventario_id AND l.tabla = 'Sanidad'),
                (SELECT numero_inventario FROM Transportes WHERE id = l.inventario_id AND l.tabla = 'Transportes'),
                CONCAT('ID:', l.inventario_id)
              ) AS numero_inventario
       FROM inventario_logs l
       LEFT JOIN usuario u ON l.usuario_id = u.id
       ORDER BY l.fecha DESC
       LIMIT ? OFFSET ?`,
      [req.pagination.limit, req.pagination.offset]
    );

    // Calcular información de paginación
    const inventarioLogsPagination = calculatePaginationInfo(totalLogs, req.pagination.page, req.pagination.limit);
    
    // Generar URLs de paginación
    const baseUrl = '/admin/inventario/logs';
    const inventarioLogsUrls = generatePaginationUrls(baseUrl, req.pagination.page, inventarioLogsPagination.totalPages, req.pagination.limit);

    res.render("inventario_logs", { 
      logs,
      inventarioLogsPagination,
      inventarioLogsUrls,
      pagination: req.pagination
    });
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error cargando logs");
  }
});

// =======================
// Aprobar ítem nuevo
// =======================
router.post("/items-nuevos/:id/aprobar", requireAdmin, async (req, res) => {
  const { id } = req.params;
  const adminId = req.session.user.id;

  try {
    // Obtener información de la solicitud antes de actualizar
    const [solicitudInfo] = await pool.query(`
      SELECT 
        si.user_id, 
        si.numero_inventario, 
        t.nombre AS tipo_nombre, 
        m.nombre AS marca_nombre, 
        mo.nombre AS modelo_nombre 
      FROM solicitudes_items si
      LEFT JOIN tipo t ON si.tipo = t.id
      LEFT JOIN marca m ON si.marca = m.id
      LEFT JOIN modelo mo ON si.modelo = mo.id
      WHERE si.id = ?
    `, [id]);

    if (solicitudInfo.length === 0) {
      return res.status(404).send("Solicitud no encontrada");
    }

    const solicitud = solicitudInfo[0];

    // Actualizar estado de la solicitud a aprobada
    const [result] = await pool.query(
      "UPDATE solicitudes_items SET estado = ?, procesado_por = ?, procesado_at = NOW() WHERE id = ? AND estado = 'pendiente'",
      ["aprobada", adminId, id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).send("No se pudo aprobar la solicitud (estado inválido o inexistente)");
    }

    // Enviar notificación en tiempo real
    if (req.realtime) {
      req.realtime.notifyDecision(solicitud.user_id, {
        decision: 'aprobada',
        solicitudId: id,
        numeroInventario: solicitud.numero_inventario,
        tipo: solicitud.tipo_nombre,
        marca: solicitud.marca_nombre,
        modelo: solicitud.modelo_nombre,
        timestamp: Date.now()
      });
    }

    // Solicitud de ítem aprobada exitosamente
    res.redirect("/admin/dashboard");
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error aprobando solicitud de ítem");
  }
});

// =======================
// Rechazar ítem nuevo
// =======================
router.post("/items-nuevos/:id/rechazar", requireAdmin, async (req, res) => {
  const { id } = req.params;
  
    // Validar que req.body existe
    if (!req.body) {
      return res.status(400).send("No se recibieron datos del formulario");
    }
  
  const { observaciones } = req.body;
  const adminId = req.session.user.id;

  // Validar que se proporcionen observaciones
  if (!observaciones || observaciones.trim() === '') {
    return res.status(400).send("Las observaciones son obligatorias para rechazar una solicitud de ítem");
  }

  try {
    // Obtener información de la solicitud antes de actualizar
    const [solicitudInfo] = await pool.query(`
      SELECT 
        si.user_id, 
        si.numero_inventario, 
        t.nombre AS tipo_nombre, 
        m.nombre AS marca_nombre, 
        mo.nombre AS modelo_nombre 
      FROM solicitudes_items si
      LEFT JOIN tipo t ON si.tipo = t.id
      LEFT JOIN marca m ON si.marca = m.id
      LEFT JOIN modelo mo ON si.modelo = mo.id
      WHERE si.id = ?
    `, [id]);

    if (solicitudInfo.length === 0) {
      return res.status(404).send("Solicitud no encontrada");
    }

    const solicitud = solicitudInfo[0];

    const [result] = await pool.query(
      "UPDATE solicitudes_items SET estado = ?, procesado_por = ?, procesado_at = NOW(), observaciones = ? WHERE id = ? AND estado = 'pendiente'",
      ["rechazada", adminId, observaciones.trim(), id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).send("No se pudo rechazar la solicitud (estado inválido o inexistente)");
    }

    // Enviar notificación en tiempo real
    if (req.realtime) {
      req.realtime.notifyDecision(solicitud.user_id, {
        decision: 'rechazada',
        solicitudId: id,
        numeroInventario: solicitud.numero_inventario,
        tipo: solicitud.tipo_nombre,
        marca: solicitud.marca_nombre,
        modelo: solicitud.modelo_nombre,
        observaciones: observaciones.trim(),
        timestamp: Date.now()
      });
    }

    // Solicitud de ítem rechazada exitosamente
    res.redirect("/admin/dashboard");
  } catch (err) {
    console.error('Error en admin.js:', err);
    res.status(500).send("Error rechazando solicitud de ítem");
  }
});

module.exports = router;
