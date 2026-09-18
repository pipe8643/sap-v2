-- Script simple para actualizar las tablas de catálogos con las asociaciones necesarias
-- Este script solo agrega las columnas sin crear tablas adicionales

-- Agregar columna comision_id a la tabla tipo (si no existe)
SET @sql = 'ALTER TABLE tipo ADD COLUMN comision_id INT NULL';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'tipo' 
   AND COLUMN_NAME = 'comision_id') = 0,
  @sql,
  'SELECT "Columna comision_id ya existe en tipo" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Agregar columna tipo_id a la tabla marca (si no existe)
SET @sql = 'ALTER TABLE marca ADD COLUMN tipo_id INT NULL';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'marca' 
   AND COLUMN_NAME = 'tipo_id') = 0,
  @sql,
  'SELECT "Columna tipo_id ya existe en marca" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Agregar columna marca_id a la tabla modelo (si no existe)
SET @sql = 'ALTER TABLE modelo ADD COLUMN marca_id INT NULL';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'modelo' 
   AND COLUMN_NAME = 'marca_id') = 0,
  @sql,
  'SELECT "Columna marca_id ya existe en modelo" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Agregar columna sucursal_id a la tabla responsable (si no existe)
SET @sql = 'ALTER TABLE responsable ADD COLUMN sucursal_id INT NULL';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'responsable' 
   AND COLUMN_NAME = 'sucursal_id') = 0,
  @sql,
  'SELECT "Columna sucursal_id ya existe en responsable" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Crear tabla comision si no existe
CREATE TABLE IF NOT EXISTS comision (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Crear tabla sucursal si no existe
CREATE TABLE IF NOT EXISTS sucursal (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insertar datos básicos de comisiones
INSERT IGNORE INTO comision (id, nombre) VALUES 
(1, 'Transportes'),
(2, 'Sanidad'),
(3, 'Intendencia'),
(4, 'Comunicaciones'),
(5, 'Almacén');

-- Insertar datos básicos de sucursales
INSERT IGNORE INTO sucursal (id, nombre) VALUES 
(1, 'Estado Mayor'),
(2, 'Unimi'),
(3, 'Unope'),
(4, 'Sede Principal');

-- Agregar claves foráneas si no existen
-- Para tipo.comision_id
SET @sql = 'ALTER TABLE tipo ADD FOREIGN KEY (comision_id) REFERENCES comision(id)';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'tipo' 
   AND COLUMN_NAME = 'comision_id' 
   AND REFERENCED_TABLE_NAME = 'comision') = 0,
  @sql,
  'SELECT "FK tipo.comision_id ya existe" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Para marca.tipo_id
SET @sql = 'ALTER TABLE marca ADD FOREIGN KEY (tipo_id) REFERENCES tipo(id)';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'marca' 
   AND COLUMN_NAME = 'tipo_id' 
   AND REFERENCED_TABLE_NAME = 'tipo') = 0,
  @sql,
  'SELECT "FK marca.tipo_id ya existe" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Para modelo.marca_id
SET @sql = 'ALTER TABLE modelo ADD FOREIGN KEY (marca_id) REFERENCES marca(id)';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'modelo' 
   AND COLUMN_NAME = 'marca_id' 
   AND REFERENCED_TABLE_NAME = 'marca') = 0,
  @sql,
  'SELECT "FK modelo.marca_id ya existe" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Para responsable.sucursal_id
SET @sql = 'ALTER TABLE responsable ADD FOREIGN KEY (sucursal_id) REFERENCES sucursal(id)';
SET @sql = IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
   WHERE TABLE_SCHEMA = DATABASE() 
   AND TABLE_NAME = 'responsable' 
   AND COLUMN_NAME = 'sucursal_id' 
   AND REFERENCED_TABLE_NAME = 'sucursal') = 0,
  @sql,
  'SELECT "FK responsable.sucursal_id ya existe" as mensaje'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Crear índices para mejorar el rendimiento
CREATE INDEX IF NOT EXISTS idx_tipo_comision ON tipo(comision_id);
CREATE INDEX IF NOT EXISTS idx_marca_tipo ON marca(tipo_id);
CREATE INDEX IF NOT EXISTS idx_modelo_marca ON modelo(marca_id);
CREATE INDEX IF NOT EXISTS idx_responsable_sucursal ON responsable(sucursal_id);

SELECT 'Actualización completada exitosamente' as resultado;
