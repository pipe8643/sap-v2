-- Script para actualizar las tablas de catálogos con las asociaciones necesarias

-- Agregar columna comision_id a la tabla tipo
ALTER TABLE tipo ADD COLUMN comision_id INT NULL;
ALTER TABLE tipo ADD FOREIGN KEY (comision_id) REFERENCES comision(id);

-- Agregar columna tipo_id a la tabla marca
ALTER TABLE marca ADD COLUMN tipo_id INT NULL;
ALTER TABLE marca ADD FOREIGN KEY (tipo_id) REFERENCES tipo(id);

-- Agregar columna marca_id a la tabla modelo
ALTER TABLE modelo ADD COLUMN marca_id INT NULL;
ALTER TABLE modelo ADD FOREIGN KEY (marca_id) REFERENCES marca(id);

-- Agregar columna sucursal_id a la tabla responsable
ALTER TABLE responsable ADD COLUMN sucursal_id INT NULL;
ALTER TABLE responsable ADD FOREIGN KEY (sucursal_id) REFERENCES sucursal(id);

-- Crear índices para mejorar el rendimiento
CREATE INDEX idx_tipo_comision ON tipo(comision_id);
CREATE INDEX idx_marca_tipo ON marca(tipo_id);
CREATE INDEX idx_modelo_marca ON modelo(marca_id);
CREATE INDEX idx_responsable_sucursal ON responsable(sucursal_id);

-- Insertar datos de ejemplo para comisiones si no existen
INSERT IGNORE INTO comision (id, nombre) VALUES 
(1, 'Transportes'),
(2, 'Sanidad'),
(3, 'Intendencia'),
(4, 'Comunicaciones'),
(5, 'Almacén');

-- Insertar datos de ejemplo para sucursales si no existen
INSERT IGNORE INTO sucursal (id, nombre) VALUES 
(1, 'Estado Mayor'),
(2, 'Unimi'),
(3, 'Unope'),
(4, 'Sede Principal');

-- Actualizar algunos tipos existentes con comisiones (opcional)
-- UPDATE tipo SET comision_id = 1 WHERE nombre LIKE '%vehiculo%' OR nombre LIKE '%transporte%';
-- UPDATE tipo SET comision_id = 2 WHERE nombre LIKE '%medico%' OR nombre LIKE '%sanitario%';
-- UPDATE tipo SET comision_id = 3 WHERE nombre LIKE '%mobiliario%' OR nombre LIKE '%intendencia%';
-- UPDATE tipo SET comision_id = 4 WHERE nombre LIKE '%comunicacion%' OR nombre LIKE '%radio%';
-- UPDATE tipo SET comision_id = 5 WHERE nombre LIKE '%almacen%' OR nombre LIKE '%inventario%';

-- Actualizar algunos responsables existentes con sucursales (opcional)
-- UPDATE responsable SET sucursal_id = 1 WHERE nombre LIKE '%estado%';
-- UPDATE responsable SET sucursal_id = 2 WHERE nombre LIKE '%unimi%';
-- UPDATE responsable SET sucursal_id = 3 WHERE nombre LIKE '%unope%';
-- UPDATE responsable SET sucursal_id = 4 WHERE nombre LIKE '%sede%';

COMMIT;
