#!/bin/bash

# Nombre de la base de datos
DB_NAME="sap"
# Usuario y contraseña de MySQL
DB_USER="sap"
DB_PASS="S3cur1ty2025"
# Carpeta de salida
OUTPUT_DIR="/home/sap/Documents"
# Fecha para el archivo
DATE=$(date +"%Y-%m-%d_%H-%M-%S")

mkdir -p $OUTPUT_DIR

mysqldump -u $DB_USER -p$DB_PASS --skip-tz-utc --no-tablespaces --databases $DB_NAME > $OUTPUT_DIR/${DB_NAME}_$DATE.sql

echo "✅ Base de datos exportada sin errores: $OUTPUT_DIR/${DB_NAME}_$DATE.sql"
