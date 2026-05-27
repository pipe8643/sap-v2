-- Script para implementar relación muchos a muchos entre marca y tipo
-- Ejecutar este script en la base de datos

-- 1. Crear tabla intermedia para la relación muchos a muchos
CREATE TABLE IF NOT EXISTS marca_tipo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    marca_id INT NOT NULL,
    tipo_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (marca_id) REFERENCES marca(id) ON DELETE CASCADE,
    FOREIGN KEY (tipo_id) REFERENCES tipo(id) ON DELETE CASCADE,
    UNIQUE KEY unique_marca_tipo (marca_id, tipo_id)
);

-- 2. Migrar datos existentes de la relación uno a muchos
INSERT INTO marca_tipo (marca_id, tipo_id)
SELECT id, tipo_id 
FROM marca 
WHERE tipo_id IS NOT NULL;

-- 3. Agregar columna temporal para mantener compatibilidad durante la transición
ALTER TABLE marca ADD COLUMN tipo_id_backup INT;
UPDATE marca SET tipo_id_backup = tipo_id;

-- 4. Eliminar la columna tipo_id de la tabla marca (comentado por seguridad)
-- ALTER TABLE marca DROP COLUMN tipo_id;

-- 5. Crear índices para mejorar el rendimiento
CREATE INDEX idx_marca_tipo_marca ON marca_tipo(marca_id);
CREATE INDEX idx_marca_tipo_tipo ON marca_tipo(tipo_id);
