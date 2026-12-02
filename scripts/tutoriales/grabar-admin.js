// Tutorial completo del Administrador: crea, edita, aprueba, exporta y elimina.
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
  clicSeguro
} = require('./lib-tutorial');

(async () => {
  const secretos = cargarSecretos();
  const outDir = path.join(VIDEOS_DIR, 'raw-admin');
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
    await loginCompleto(page, secretos.admin);
    await ir(page, '/admin/dashboard');
    await paso(
      page,
      'Rol Administrador',
      'Vamos a ejecutar las funciones reales: usuarios, aprobaciones, inventarios, exportes, catálogos y auditoría.'
    );

    // ---- Crear usuario ----
    await paso(page, 'Crear usuario', 'Damos de alta un usuario nuevo con rol, comisión y sucursal.');
    await ir(page, '/admin/users/create');
    await page.fill('#username', 'operador.demo');
    await page.fill('#email', 'operador.demo@local.test');
    await page.fill('#password', 'Operad0r!Demo27');
    await page.selectOption('#rolId', '2');
    await page.selectOption('#sucursalId', { index: 0 });
    await page.selectOption('#comisionId', '1');
    await esperar(1000);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.click('button[type="submit"]')
    ]);
    await esperar(1500);
    await paso(page, 'Usuario creado', 'El nuevo usuario ya aparece en la gestión del sistema.', 2000);

    // ---- Listar / eliminar más adelante; primero ir al dashboard ----
    await ir(page, '/admin/dashboard');

    // ---- Aprobar ítem nuevo ----
    await paso(page, 'Ítems nuevos', 'Aprobamos una solicitud de alta enviada por la comisión.');
    await clicSeguro(page, '#items-nuevos-tab');
    await esperar(1500);
    const btnAprobarItem = page.locator('button[data-bs-target^="#aprobarItemModal"]').first();
    if (await btnAprobarItem.count()) {
      await btnAprobarItem.click();
      await esperar(800);
      const modal = page.locator('.modal.show, .modal.fade.show').last();
      await modal.locator('button[type="submit"], button:has-text("Aprobar")').first().click();
      await esperar(2500);
      await paso(page, 'Alta aprobada', 'El presidente ya puede guardar el ítem en su inventario.', 2000);
    } else {
      await paso(page, 'Ítems nuevos', 'No había pendientes; el flujo de aprobación queda visible en esta pestaña.', 2000);
    }

    // ---- Aprobar solicitud de eliminación ----
    await ir(page, '/admin/dashboard');
    await paso(page, 'Solicitudes', 'Revisamos y aprobamos una solicitud de eliminación con su PDF.');
    await clicSeguro(page, '#solicitudes-tab');
    await esperar(1500);
    const formAprobarSol = page.locator('form[action*="/aprobar"]').first();
    if (await formAprobarSol.count()) {
      await formAprobarSol.locator('button[type="submit"]').click();
      await esperar(2500);
      await paso(page, 'Solicitud aprobada', 'La solicitud queda autorizada y pasa a evidencia o cierre.', 2000);
    }

    // ---- Inventario + exportar Excel ----
    await ir(page, '/admin/dashboard');
    await paso(page, 'Inventarios', 'Consultamos el inventario por comisión y exportamos un informe Excel.');
    await clicSeguro(page, '#inventarios-tab');
    await esperar(1000);
    if (await page.locator('#transportes-tab').count()) {
      await clicSeguro(page, '#transportes-tab');
      await esperar(1500);
    }

    await paso(page, 'Exportar Excel', 'Descargamos el informe de Transportes para entrega o auditoría.');
    const exportLink = page.locator('a[href="/admin/export/1"]').first();
    if (await exportLink.count()) {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 20000 }).catch(() => null),
        exportLink.click()
      ]);
      if (download) {
        await download.saveAs(path.join(VIDEOS_DIR, 'informe-transportes-demo.xlsx')).catch(() => null);
      }
    }
    await esperar(2000);

    // ---- Editar ítem ----
    await paso(page, 'Editar ítem', 'Corregimos datos de un bien ya registrado.');
    const editLink = page.locator('a[href*="/admin/inventario/"][href*="/editar"]').first();
    if (await editLink.count()) {
      await editLink.click();
      await page.waitForLoadState('load');
      await esperar(1000);
      if (await page.locator('input[name="serial"]').count()) {
        await page.fill('input[name="serial"]', 'SER-DEMO-EDIT');
      }
      if (await page.locator('input[name="cantidad"]').count()) {
        await page.fill('input[name="cantidad"]', '2');
      }
      await esperar(1000);
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
        page.click('button[type="submit"]')
      ]);
      await esperar(1500);
      await paso(page, 'Ítem actualizado', 'Los cambios quedan registrados en el inventario y en los logs.', 2000);
    }

    // ---- Catálogos: crear tipo ----
    await paso(page, 'Catálogos', 'Mantenemos tipos, marcas, modelos y responsables.');
    await ir(page, '/catalogos');
    await esperar(1200);
    await ir(page, '/catalogos/tipo');
    await paso(page, 'Crear tipo', 'Agregamos un tipo de inventario asociado a una comisión.');
    await page.fill('input[name="nombre"]', `Tipo Tutorial ${Date.now().toString().slice(-4)}`);
    if (await page.locator('select[name="asociacion_id"]').count()) {
      await page.selectOption('select[name="asociacion_id"]', '1');
    }
    await esperar(800);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.click('form[action="/catalogos/tipo"] button[type="submit"], form[method="POST"] button[type="submit"]')
    ]);
    await esperar(1800);

    await ir(page, '/catalogos/marca');
    await paso(page, 'Crear marca', 'Registramos una marca y la asociamos a uno o más tipos.');
    await page.fill('input[name="nombre"]', `Marca Tutorial ${Date.now().toString().slice(-4)}`);
    if (await page.locator('select[name="asociacion_ids"]').count()) {
      const first = await page.locator('select[name="asociacion_ids"] option').nth(0).getAttribute('value');
      if (first) await page.selectOption('select[name="asociacion_ids"]', [first]);
    }
    await esperar(800);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.click('form[method="POST"] button[type="submit"]')
    ]);
    await esperar(1800);

    // ---- Actas / Logs / Métricas ----
    await ir(page, '/admin/dashboard');
    await paso(page, 'Actas mensuales', 'Supervisamos las actas de revista cargadas por las comisiones.');
    await clicSeguro(page, '#actas-mensuales-tab');
    await esperar(2200);

    await paso(page, 'Logs', 'Revisamos la bitácora de cambios del inventario.');
    await clicSeguro(page, '#logs-tab');
    await esperar(2200);

    await paso(page, 'Métricas', 'Consultamos indicadores y exportamos un PDF de gráficos.');
    await clicSeguro(page, '#metricas-tab');
    await esperar(2000);
    if (await page.locator('button:has-text("Exportar PDF")').count()) {
      const [pdfDownload] = await Promise.all([
        page.waitForEvent('download', { timeout: 20000 }).catch(() => null),
        page.locator('button:has-text("Exportar PDF")').click()
      ]);
      if (pdfDownload) {
        await pdfDownload.saveAs(path.join(VIDEOS_DIR, 'metricas-demo.pdf')).catch(() => null);
      }
      await esperar(2500);
    }

    // ---- Eliminar usuario demo ----
    await paso(page, 'Eliminar usuario', 'Retiramos la cuenta de prueba que creamos al inicio.');
    await ir(page, '/admin/users');
    await esperar(1000);
    const fila = page.locator('tr', { hasText: 'operador.demo' }).first();
    if (await fila.count()) {
      await fila.locator('form[action*="/users/delete/"] button[type="submit"]').click();
      await esperar(2000);
      await paso(page, 'Usuario eliminado', 'La cuenta ya no tiene acceso al sistema.', 2000);
    }

    await ir(page, '/admin/dashboard');
    await paso(
      page,
      'Resumen Administrador',
      'Creaste usuarios, aprobaste altas y bajas, editaste inventario, exportaste informes, gestionaste catálogos y revisaste auditoría.',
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
