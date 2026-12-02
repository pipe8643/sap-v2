// Tutorial completo del Presidente: inventario, altas, eliminación, evidencias y actas.
const { chromium } = require('playwright');
const path = require('path');
const {
  VIDEOS_DIR,
  BASE_URL,
  cargarSecretos,
  esperar,
  paso,
  aceptarDialogos,
  ir,
  loginCompleto,
  clicSeguro,
  seleccionarPrimeraOpcion,
  adjuntarPdf
} = require('./lib-tutorial');

(async () => {
  const secretos = cargarSecretos();
  const outDir = path.join(VIDEOS_DIR, 'raw-presidente');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'es-ES',
    acceptDownloads: true,
    recordVideo: { dir: outDir, size: { width: 1440, height: 900 } }
  });
  const page = await context.newPage();
  aceptarDialogos(page);

  try {
    await loginCompleto(page, secretos.presidente);
    await ir(page, '/solicitudes/dashboard');
    await paso(
      page,
      'Rol Presidente',
      'Ejecutaremos el ciclo operativo: consultar, solicitar altas, pedir bajas, adjuntar evidencias y cargar actas.'
    );

    // ---- Inventario ----
    await paso(page, 'Inventario', 'Consultamos los bienes de nuestra comisión.');
    await clicSeguro(page, '#inventario-tab');
    await esperar(2500);

    // ---- Agregar ítem / solicitar aprobación ----
    await paso(page, 'Agregar ítem', 'Preparamos una solicitud de alta con tipo, marca, modelo y serial.');
    await clicSeguro(page, '#agregar-tab');
    await esperar(1200);

    await seleccionarPrimeraOpcion(page, '#agregar select[name="tipo"]');
    await esperar(900);
    await seleccionarPrimeraOpcion(page, '#agregar select[name="marca"]');
    await esperar(900);
    await seleccionarPrimeraOpcion(page, '#agregar select[name="modelo"]');
    await seleccionarPrimeraOpcion(page, '#agregar select[name="responsable"]');
    if (await page.locator('#agregar input[name="serial"]').count()) {
      await page.fill('#agregar input[name="serial"]', `SER-TUT-${Date.now().toString().slice(-5)}`);
    }
    if (await page.locator('#agregar input[name="cantidad"]').count()) {
      await page.fill('#agregar input[name="cantidad"]', '1');
    }
    await esperar(1000);

    await paso(page, 'Solicitar aprobación', 'Enviamos la solicitud para que el administrador la valide.');
    if (await page.locator('#btnSolicitarAprobacion').count()) {
      await page.click('#btnSolicitarAprobacion');
      await esperar(3500);
    }

    // Si quedó aprobada de una corrida anterior / admin, intentar guardar
    if (await page.locator('#btnGuardarItem:not([disabled])').count()) {
      await paso(page, 'Guardar ítem', 'La solicitud fue aprobada: guardamos el bien en el inventario.');
      await page.click('#btnGuardarItem');
      await esperar(2500);
    }

    // ---- Histórico ----
    await paso(page, 'Histórico', 'Revisamos el estado de nuestras solicitudes anteriores.');
    await clicSeguro(page, '#historico-tab');
    await esperar(2500);

    // ---- Solicitud de eliminación ----
    await paso(page, 'Eliminación / traspaso', 'Generamos una solicitud formal adjuntando el PDF de soporte.');
    await clicSeguro(page, '#eliminar-tab');
    await esperar(1200);
    await seleccionarPrimeraOpcion(page, '#eliminar select[name="item_id"]');
    if (await page.locator('#eliminar select[name="tipo_requerimiento"]').count()) {
      await page.selectOption('#eliminar select[name="tipo_requerimiento"]', 'eliminacion');
    }
    await adjuntarPdf(page, '#eliminar input[name="pdf_solicitud"]');
    await esperar(800);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.locator('#eliminar button[type="submit"]').click()
    ]);
    await esperar(2200);
    await paso(page, 'Solicitud enviada', 'La baja queda pendiente de aprobación del administrador.', 2000);

    // ---- Evidencias ----
    await ir(page, '/solicitudes/dashboard');
    await paso(page, 'Evidencias', 'Cuando una eliminación lo requiere, adjuntamos el PDF de evidencia.');
    await clicSeguro(page, '#evidencia-tab');
    await esperar(1500);
    const evidenciaInput = page.locator('#evidencia input[type="file"][name="pdf_destruccion"]').first();
    if (await evidenciaInput.count()) {
      await adjuntarPdf(page, '#evidencia input[type="file"][name="pdf_destruccion"]');
      await page.locator('#evidencia button[type="submit"]').first().click();
      await esperar(2500);
      await paso(page, 'Evidencia cargada', 'El expediente queda documentado para cierre.', 2000);
    } else {
      await paso(
        page,
        'Evidencias',
        'Aquí se cargan los PDF cuando una solicitud aprobada pide evidencia de destrucción.',
        2500
      );
    }

    // ---- Actas de revista ----
    await paso(page, 'Actas de revista', 'Cargamos el acta mensual de la comisión.');
    await clicSeguro(page, '#actas-revista-tab');
    await esperar(1200);
    const mes = String(new Date().getMonth() + 1);
    if (await page.locator('#mesActa, select[name="mes"]').count()) {
      await page.selectOption('#mesActa, select[name="mes"]', mes).catch(async () => {
        await seleccionarPrimeraOpcion(page, 'select[name="mes"]');
      });
    }
    if (await page.locator('#anioActa, input[name="anio"]').count()) {
      await page.fill('#anioActa, input[name="anio"]', String(new Date().getFullYear()));
    }
    await adjuntarPdf(page, '#pdfActa, input[name="pdf_acta"]');
    await esperar(800);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.locator('#actas-revista button[type="submit"]').click()
    ]);
    await esperar(2500);
    await paso(page, 'Acta registrada', 'El acta queda disponible para consulta y seguimiento administrativo.', 2000);

    // ---- Volver a inventario ----
    await ir(page, '/solicitudes/dashboard');
    await clicSeguro(page, '#inventario-tab');
    await paso(
      page,
      'Resumen Presidente',
      'Consultaste inventario, solicitaste altas, pediste eliminaciones con PDF, gestionaste evidencias y cargaste actas.',
      4000
    );
  } finally {
    await context.close();
    await browser.close();
    console.log(JSON.stringify({ ok: true, outDir, base: BASE_URL }));
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
