-- Script para crear la tabla de solicitudes de ítems nuevos
-- Ejecutar este script en la base de datos MySQL/MariaDB

CREATE TABLE IF NOT EXISTS solicitudes_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    comision_id INT NOT NULL,
    sucursal_id INT NOT NULL,
    
    -- Datos del ítem a agregar
    numero_inventario VARCHAR(50) NOT NULL,
    tipo INT NOT NULL,
    marca INT NOT NULL,
    modelo INT NOT NULL,
    serial VARCHAR(100),
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NOT NULL,
    
    -- Estado de la solicitud
    estado ENUM('pendiente', 'aprobada', 'rechazada', 'finalizada') DEFAULT 'pendiente',
    
    -- Campos de procesamiento
    procesado_por INT NULL,
    procesado_at TIMESTAMP NULL,
    observaciones TEXT NULL COMMENT 'Motivo del rechazo de la solicitud',
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Índices
    INDEX idx_user_id (user_id),
    INDEX idx_comision_id (comision_id),
    INDEX idx_estado (estado),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verificar que la tabla se creó correctamente
DESCRIBE solicitudes_items;

-- Mostrar mensaje de confirmación
SELECT 'Tabla solicitudes_items creada exitosamente' as resultado;
