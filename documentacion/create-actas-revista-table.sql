-- Script para crear la tabla de actas mensuales de revista por comisión
-- Ejecutar este script en la base de datos MySQL/MariaDB

CREATE TABLE IF NOT EXISTS actas_revista_comision (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    comision_id INT NOT NULL,
    anio INT NOT NULL,
    mes TINYINT NOT NULL,
    pdf_path VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_comision_periodo (comision_id, anio, mes),
    INDEX idx_user_id (user_id),
    INDEX idx_comision_id (comision_id),
    INDEX idx_periodo (anio, mes)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verificar tabla creada
DESCRIBE actas_revista_comision;

-- Confirmación
SELECT 'Tabla actas_revista_comision creada exitosamente' AS resultado;
