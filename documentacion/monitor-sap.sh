#!/bin/bash
# Script de monitoreo para SAP

LOG_FILE="logs/monitor.log"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

# Verificar si la aplicación está corriendo
if ! pgrep -f "node.*server.js" > /dev/null; then
    echo "[$DATE] ERROR: Aplicación SAP no está corriendo" >> $LOG_FILE
    # Aquí podrías agregar lógica para reiniciar la aplicación
    # systemctl restart sap
else
    echo "[$DATE] INFO: Aplicación SAP funcionando correctamente" >> $LOG_FILE
fi

# Verificar espacio en disco
DISK_USAGE=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
if [ $DISK_USAGE -gt 80 ]; then
    echo "[$DATE] WARNING: Uso de disco alto: $DISK_USAGE%" >> $LOG_FILE
fi

# Verificar logs de error
if [ -f "logs/security.log" ]; then
    ERROR_COUNT=$(grep -c "ERROR" logs/security.log | tail -1)
    if [ $ERROR_COUNT -gt 10 ]; then
        echo "[$DATE] WARNING: Muchos errores de seguridad detectados: $ERROR_COUNT" >> $LOG_FILE
    fi
fi
