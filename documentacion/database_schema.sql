-- Esquema base de la base de datos SAP V2
-- Ejecutar después de crear la base de datos sap_inventario (Paso 3 del manual)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================
-- Tablas maestras
-- ============================================================

CREATE TABLE IF NOT EXISTS rol (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS comision (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sucursal (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    rol_id INT NOT NULL,
    comision_id INT NULL,
    sucursal_id INT NULL,
    acepto_politicas TINYINT(1) NOT NULL DEFAULT 0,
    mfa_enabled TINYINT(1) NOT NULL DEFAULT 0,
    mfa_secret VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_rol_id (rol_id),
    INDEX idx_comision_id (comision_id),
    INDEX idx_sucursal_id (sucursal_id),
    CONSTRAINT fk_usuario_rol FOREIGN KEY (rol_id) REFERENCES rol(id),
    CONSTRAINT fk_usuario_comision FOREIGN KEY (comision_id) REFERENCES comision(id),
    CONSTRAINT fk_usuario_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursal(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Catálogos
-- ============================================================

CREATE TABLE IF NOT EXISTS tipo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    comision_id INT NULL,
    INDEX idx_tipo_comision (comision_id),
    CONSTRAINT fk_tipo_comision FOREIGN KEY (comision_id) REFERENCES comision(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marca (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    tipo_id INT NULL,
    INDEX idx_marca_tipo (tipo_id),
    CONSTRAINT fk_marca_tipo FOREIGN KEY (tipo_id) REFERENCES tipo(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modelo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    marca_id INT NULL,
    INDEX idx_modelo_marca (marca_id),
    CONSTRAINT fk_modelo_marca FOREIGN KEY (marca_id) REFERENCES marca(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS responsable (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    sucursal_id INT NULL,
    INDEX idx_responsable_sucursal (sucursal_id),
    CONSTRAINT fk_responsable_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursal(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marca_tipo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    marca_id INT NOT NULL,
    tipo_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_marca_tipo (marca_id, tipo_id),
    INDEX idx_marca_tipo_marca (marca_id),
    INDEX idx_marca_tipo_tipo (tipo_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Inventario por comisión
-- comision_id: 1=Transportes, 2=Sanidad, 3=Intendencia, 4=Comunicaciones, 5=Almacen
-- ============================================================

CREATE TABLE IF NOT EXISTS Transportes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    tipo INT NULL,
    marca INT NULL,
    modelo INT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NULL,
    sucursal_id INT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_transportes_tipo (tipo),
    INDEX idx_transportes_marca (marca),
    INDEX idx_transportes_responsable (responsable),
    INDEX idx_transportes_sucursal (sucursal_id),
    INDEX idx_transportes_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Sanidad (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    tipo INT NULL,
    marca INT NULL,
    modelo INT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NULL,
    sucursal_id INT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_sanidad_tipo (tipo),
    INDEX idx_sanidad_marca (marca),
    INDEX idx_sanidad_responsable (responsable),
    INDEX idx_sanidad_sucursal (sucursal_id),
    INDEX idx_sanidad_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Intendencia (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    tipo INT NULL,
    marca INT NULL,
    modelo INT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NULL,
    sucursal_id INT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_intendencia_tipo (tipo),
    INDEX idx_intendencia_marca (marca),
    INDEX idx_intendencia_responsable (responsable),
    INDEX idx_intendencia_sucursal (sucursal_id),
    INDEX idx_intendencia_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Comunicaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    tipo INT NULL,
    marca INT NULL,
    modelo INT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NULL,
    sucursal_id INT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_comunicaciones_tipo (tipo),
    INDEX idx_comunicaciones_marca (marca),
    INDEX idx_comunicaciones_responsable (responsable),
    INDEX idx_comunicaciones_sucursal (sucursal_id),
    INDEX idx_comunicaciones_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS Almacen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_inventario VARCHAR(50) NOT NULL UNIQUE,
    tipo INT NULL,
    marca INT NULL,
    modelo INT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NULL,
    sucursal_id INT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_almacen_tipo (tipo),
    INDEX idx_almacen_marca (marca),
    INDEX idx_almacen_responsable (responsable),
    INDEX idx_almacen_sucursal (sucursal_id),
    INDEX idx_almacen_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Solicitudes y actas
-- ============================================================

CREATE TABLE IF NOT EXISTS solicitudes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    comision_id INT NOT NULL,
    item_id INT NULL,
    tipo_requerimiento ENUM('eliminacion', 'traspaso') NOT NULL DEFAULT 'eliminacion',
    pdf_solicitud VARCHAR(255) NULL,
    pdf_destruccion VARCHAR(255) NULL,
    estado VARCHAR(50) NOT NULL DEFAULT 'pendiente',
    procesado_por INT NULL,
    procesado_at TIMESTAMP NULL,
    observaciones TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_solicitudes_user_id (user_id),
    INDEX idx_solicitudes_comision_id (comision_id),
    INDEX idx_solicitudes_estado (estado),
    INDEX idx_solicitudes_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS solicitudes_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    comision_id INT NOT NULL,
    sucursal_id INT NOT NULL,
    numero_inventario VARCHAR(50) NOT NULL,
    tipo INT NOT NULL,
    marca INT NOT NULL,
    modelo INT NOT NULL,
    serial VARCHAR(100) NULL,
    cantidad INT NOT NULL DEFAULT 1,
    responsable INT NOT NULL,
    estado ENUM('pendiente', 'aprobada', 'rechazada', 'finalizada') DEFAULT 'pendiente',
    procesado_por INT NULL,
    procesado_at TIMESTAMP NULL,
    observaciones TEXT NULL COMMENT 'Motivo del rechazo de la solicitud',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_solicitudes_items_user_id (user_id),
    INDEX idx_solicitudes_items_comision_id (comision_id),
    INDEX idx_solicitudes_items_estado (estado),
    INDEX idx_solicitudes_items_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
    INDEX idx_actas_user_id (user_id),
    INDEX idx_actas_comision_id (comision_id),
    INDEX idx_actas_periodo (anio, mes)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Logs
-- ============================================================

CREATE TABLE IF NOT EXISTS access_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL,
    ruta VARCHAR(500) NOT NULL,
    metodo VARCHAR(10) NOT NULL,
    ip VARCHAR(45) NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_access_logs_usuario (usuario_id),
    INDEX idx_access_logs_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventario_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tabla VARCHAR(50) NOT NULL,
    inventario_id INT NOT NULL,
    accion VARCHAR(20) NOT NULL,
    usuario_id INT NULL,
    detalle JSON NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_inventario_logs_tabla (tabla),
    INDEX idx_inventario_logs_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Datos iniciales
-- ============================================================

INSERT IGNORE INTO rol (id, nombre) VALUES
(1, 'Administrador'),
(2, 'Presidente');

INSERT IGNORE INTO comision (id, nombre) VALUES
(1, 'Transportes'),
(2, 'Sanidad'),
(3, 'Intendencia'),
(4, 'Comunicaciones'),
(5, 'Almacén');

INSERT IGNORE INTO sucursal (id, nombre) VALUES
(1, 'Estado Mayor'),
(2, 'Unimi'),
(3, 'Unope'),
(4, 'Sede Principal');

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Esquema SAP V2 importado correctamente' AS resultado;
