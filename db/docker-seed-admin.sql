-- Usuario administrador inicial solo para el entorno Docker local.
-- Contraseña en claro: S3cur1ty2027  (cámbiala en cuanto entres)
-- Hash bcrypt coste 12.

INSERT IGNORE INTO usuario (
  id, username, email, password, rol_id, comision_id, sucursal_id,
  acepto_politicas, mfa_enabled, mfa_secret
) VALUES (
  1,
  'admin',
  'admin@local.test',
  '$2b$12$f0I5oXAeb09AoI6p7m9sbuezO/vLbyN6txSyoqPEI9Y1GxoSvvy1C',
  1,
  1,
  1,
  0,
  0,
  NULL
);
