// Prepara usuarios, catálogo, inventario y solicitudes pendientes para los tutoriales.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const speakeasy = require('speakeasy');
const db = require('../../config/db');
const { cifrarSecreto } = require('../../helpers/mfaSecret');

async function upsertUsuario({ username, email, password, rolId, comisionId, sucursalId, mfaSecret }) {
  const hash = await bcrypt.hash(password, 12);
  const secreto = cifrarSecreto(mfaSecret);
  const [[existe]] = await db.query('SELECT id FROM usuario WHERE username = ?', [username]);

  if (existe) {
    await db.execute(
      `UPDATE usuario SET email=?, password=?, rol_id=?, comision_id=?, sucursal_id=?,
       mfa_enabled=1, mfa_secret=?, mfa_last_token=NULL, acepto_politicas=0,
       failed_login_attempts=0, locked_until=NULL WHERE id=?`,
      [email, hash, rolId, comisionId, sucursalId, secreto, existe.id]
    );
    return existe.id;
  }

  const [r] = await db.execute(
    `INSERT INTO usuario (username, email, password, rol_id, comision_id, sucursal_id,
      mfa_enabled, mfa_secret, acepto_politicas)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0)`,
    [username, email, hash, rolId, comisionId, sucursalId, secreto]
  );
  return r.insertId;
}

async function asegurarCatalogo() {
  let [[tipo]] = await db.query(
    'SELECT id FROM tipo WHERE nombre = ? AND comision_id = 1 LIMIT 1',
    ['Vehículo']
  );
  let tipoId = tipo?.id;
  if (!tipoId) {
    const [r] = await db.execute('INSERT INTO tipo (nombre, comision_id) VALUES (?, 1)', ['Vehículo']);
    tipoId = r.insertId;
  } else {
    await db.execute('UPDATE tipo SET comision_id = 1 WHERE id = ?', [tipoId]);
  }

  let [[marca]] = await db.query('SELECT id FROM marca WHERE nombre = ? LIMIT 1', ['Toyota']);
  let marcaId = marca?.id;
  if (!marcaId) {
    const [r] = await db.execute('INSERT INTO marca (nombre, tipo_id) VALUES (?, ?)', ['Toyota', tipoId]);
    marcaId = r.insertId;
  } else {
    await db.execute('UPDATE marca SET tipo_id = ? WHERE id = ?', [tipoId, marcaId]);
  }

  await db.execute('INSERT IGNORE INTO marca_tipo (marca_id, tipo_id) VALUES (?, ?)', [marcaId, tipoId]);

  let [[modelo]] = await db.query('SELECT id FROM modelo WHERE nombre = ? LIMIT 1', ['Hilux']);
  let modeloId = modelo?.id;
  if (!modeloId) {
    const [r] = await db.execute('INSERT INTO modelo (nombre, marca_id) VALUES (?, ?)', ['Hilux', marcaId]);
    modeloId = r.insertId;
  } else {
    await db.execute('UPDATE modelo SET marca_id = ? WHERE id = ?', [marcaId, modeloId]);
  }

  let [[resp]] = await db.query('SELECT id FROM responsable WHERE nombre = ? LIMIT 1', ['Responsable Demo']);
  let responsableId = resp?.id;
  if (!responsableId) {
    const [r] = await db.execute(
      'INSERT INTO responsable (nombre, sucursal_id) VALUES (?, 1)',
      ['Responsable Demo']
    );
    responsableId = r.insertId;
  } else {
    await db.execute('UPDATE responsable SET sucursal_id = 1 WHERE id = ?', [responsableId]);
  }

  return { tipoId, marcaId, modeloId, responsableId };
}

async function asegurarInventario(cat) {
  const [[item]] = await db.query(
    'SELECT id FROM Transportes WHERE numero_inventario = ? LIMIT 1',
    ['INV-DEMO-001']
  );
  if (item) {
    await db.execute(
      `UPDATE Transportes SET tipo=?, marca=?, modelo=?, serial=?, cantidad=1, responsable=?, sucursal_id=1, activo=1
       WHERE id=?`,
      [cat.tipoId, cat.marcaId, cat.modeloId, 'SER-DEMO-001', cat.responsableId, item.id]
    );
    return item.id;
  }

  const [r] = await db.execute(
    `INSERT INTO Transportes
      (numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, sucursal_id, activo)
     VALUES (?, ?, ?, ?, ?, 1, ?, 1, 1)`,
    ['INV-DEMO-001', cat.tipoId, cat.marcaId, cat.modeloId, 'SER-DEMO-001', cat.responsableId]
  );
  return r.insertId;
}

async function asegurarSolicitudes(presidenteId, cat, invId) {
  // Ítem nuevo pendiente para que el admin lo apruebe en el vídeo
  await db.execute(`DELETE FROM solicitudes_items WHERE numero_inventario LIKE 'INV-TUT-%' OR numero_inventario = 'INV-PEND-001'`);
  await db.execute(
    `INSERT INTO solicitudes_items
      (user_id, comision_id, sucursal_id, numero_inventario, tipo, marca, modelo, serial, cantidad, responsable, estado)
     VALUES (?, 1, 1, 'INV-PEND-001', ?, ?, ?, 'SER-PEND-001', 1, ?, 'pendiente')`,
    [presidenteId, cat.tipoId, cat.marcaId, cat.modeloId, cat.responsableId]
  );

  // Solicitud de eliminación pendiente
  await db.execute(`DELETE FROM solicitudes WHERE item_id = ? OR pdf_solicitud LIKE '%demo-tutorial%'`, [invId]);
  await db.execute(
    `INSERT INTO solicitudes
      (user_id, comision_id, item_id, tipo_requerimiento, pdf_solicitud, estado)
     VALUES (?, 1, ?, 'eliminacion', 'uploads/solicitudes/demo-tutorial.pdf', 'pendiente')`,
    [presidenteId, invId]
  );
}

(async () => {
  const adminSecret = speakeasy.generateSecret({ length: 20, name: 'Sap COEEJ (admin)' }).base32;
  const presSecret = speakeasy.generateSecret({ length: 20, name: 'Sap COEEJ (presidente)' }).base32;

  // Eliminar usuario temporal de tutoriales previos
  await db.execute(`DELETE FROM usuario WHERE username IN ('operador.demo', 'demo.temp')`);

  const adminId = await upsertUsuario({
    username: 'admin',
    email: 'admin@local.test',
    password: 'S3cur1ty2027',
    rolId: 1,
    comisionId: 1,
    sucursalId: 1,
    mfaSecret: adminSecret
  });

  const presidenteId = await upsertUsuario({
    username: 'presidente',
    email: 'presidente@local.test',
    password: 'Pres1dent3!27',
    rolId: 2,
    comisionId: 1,
    sucursalId: 1,
    mfaSecret: presSecret
  });

  const cat = await asegurarCatalogo();
  const invId = await asegurarInventario(cat);
  await asegurarSolicitudes(presidenteId, cat, invId);
  await db.execute('DELETE FROM sessions');

  const secretos = {
    admin: { username: 'admin', password: 'S3cur1ty2027', mfaSecret: adminSecret, id: adminId },
    presidente: {
      username: 'presidente',
      password: 'Pres1dent3!27',
      mfaSecret: presSecret,
      id: presidenteId
    },
    inventarioId: invId,
    catalogo: cat
  };

  fs.writeFileSync(path.join(__dirname, 'demo-secretos.json'), JSON.stringify(secretos, null, 2));
  console.log(JSON.stringify({ ok: true, adminId, presidenteId, invId, cat }, null, 2));
  await db.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
