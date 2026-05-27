#!/bin/bash
# Script de backup para SAP

BACKUP_DIR="/backups/sap"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="sap"
DB_USER="sap_user"
DB_PASS="$(grep DB_PASSWORD .env | cut -d '=' -f2)"

# Crear directorio de backup
mkdir -p $BACKUP_DIR

# Backup de base de datos
mysqldump -u $DB_USER -p$DB_PASS $DB_NAME > $BACKUP_DIR/db_backup_$DATE.sql

# Backup de archivos
tar -czf $BACKUP_DIR/files_backup_$DATE.tar.gz uploads/ logs/

# Limpiar backups antiguos (más de 30 días)
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completado: $DATE"
