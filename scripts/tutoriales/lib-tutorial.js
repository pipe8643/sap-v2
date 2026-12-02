// Utilidades compartidas para grabar tutoriales con Playwright.
const fs = require('fs');
const path = require('path');
const speakeasy = require('speakeasy');

const BASE_URL = process.env.BASE_URL || 'http://sap-v2-app:3000';
const VIDEOS_DIR = process.env.VIDEOS_DIR || '/videos';
const SECRETOS_PATH = process.env.SECRETOS_PATH || path.join(__dirname, 'demo-secretos.json');
const PDF_DEMO = process.env.PDF_DEMO || path.join(__dirname, 'fixtures', 'demo.pdf');

function cargarSecretos() {
  return JSON.parse(fs.readFileSync(SECRETOS_PATH, 'utf8'));
}

function totp(secret) {
  return speakeasy.totp({ secret, encoding: 'base32' });
}

async function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mostrarGuia(page, titulo, texto) {
  await page.evaluate(
    ({ titulo, texto }) => {
      let caja = document.getElementById('tutorial-guia');
      if (!caja) {
        caja = document.createElement('div');
        caja.id = 'tutorial-guia';
        caja.style.cssText = [
          'position:fixed',
          'left:24px',
          'right:24px',
          'bottom:24px',
          'z-index:2147483647',
          'background:rgba(9,36,66,.94)',
          'color:#fff',
          'padding:16px 20px',
          'border-radius:16px',
          'box-shadow:0 12px 40px rgba(0,0,0,.35)',
          'font-family:Segoe UI,system-ui,sans-serif',
          'backdrop-filter:blur(6px)',
          'border:1px solid rgba(255,255,255,.18)',
          'pointer-events:none'
        ].join(';');
        document.body.appendChild(caja);
      }
      caja.innerHTML =
        '<div style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.8;margin-bottom:4px">' +
        titulo +
        '</div><div style="font-size:18px;font-weight:600;line-height:1.35">' +
        texto +
        '</div>';
    },
    { titulo, texto }
  );
}

async function paso(page, titulo, texto, ms = 2400) {
  await mostrarGuia(page, titulo, texto);
  await esperar(ms);
}

function aceptarDialogos(page) {
  page.on('dialog', async (dialog) => {
    try {
      await dialog.accept();
    } catch (_) {
      /* ya cerrado */
    }
  });
}

async function ir(page, ruta) {
  await page.goto(`${BASE_URL}${ruta}`, { waitUntil: 'load', timeout: 60000 });
  await esperar(800);
}

async function loginCompleto(page, credenciales) {
  await ir(page, '/auth/login');
  await paso(page, 'Inicio de sesión', 'Ingresamos usuario y contraseña del rol.');
  await page.fill('input[name="username"]', credenciales.username);
  await page.fill('input[name="password"]', credenciales.password);
  await esperar(700);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
    page.click('form[action="/auth/login"] button[type="submit"]')
  ]);
  await esperar(1000);

  if ((await page.locator('input[name="token"], #token').count()) > 0) {
    await paso(page, 'Verificación MFA', 'Confirmamos la identidad con el código de 6 dígitos.');
    await esperar(1200);
    let codigo = totp(credenciales.mfaSecret);
    await page.locator('input[name="token"], #token').first().fill(codigo);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.click('button[type="submit"]')
    ]);
    await esperar(1000);

    if ((await page.locator('input[name="token"], #token').count()) > 0) {
      await paso(page, 'Verificación MFA', 'Esperamos el siguiente código del autenticador…', 32000);
      codigo = totp(credenciales.mfaSecret);
      await page.locator('input[name="token"], #token').first().fill(codigo);
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
        page.click('button[type="submit"]')
      ]);
      await esperar(1000);
    }
  }

  if (page.url().includes('/politicas')) {
    await paso(page, 'Políticas de uso', 'Aceptamos las políticas para entrar al panel.');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 45000 }).catch(() => null),
      page.locator('form[action*="aceptar"] button[type="submit"]').click()
    ]);
    await esperar(1200);
  }
}

async function clicSeguro(page, selector) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  await loc.scrollIntoViewIfNeeded();
  await loc.click();
}

async function seleccionarPrimeraOpcion(page, selector) {
  const loc = page.locator(selector).first();
  if ((await loc.count()) === 0) return false;
  await loc.waitFor({ state: 'visible', timeout: 10000 });
  const values = await loc.locator('option').evaluateAll((opts) =>
    opts.map((o) => o.value).filter((v) => v && v !== '')
  );
  if (!values.length) return false;
  await loc.selectOption(values[0]);
  await loc.dispatchEvent('change');
  await esperar(700);
  return true;
}

async function adjuntarPdf(page, selector) {
  const loc = page.locator(selector).first();
  await loc.setInputFiles(PDF_DEMO);
  await esperar(600);
}

module.exports = {
  BASE_URL,
  VIDEOS_DIR,
  PDF_DEMO,
  cargarSecretos,
  totp,
  esperar,
  mostrarGuia,
  paso,
  aceptarDialogos,
  ir,
  loginCompleto,
  clicSeguro,
  seleccionarPrimeraOpcion,
  adjuntarPdf
};
