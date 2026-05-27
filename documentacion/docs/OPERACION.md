## Operación

### Monitoreo
- PM2 monitoreo básico (`pm2 monit`), logs (`pm2 logs sap_v2`)

### Logs
- Niveles: info/warn/error. Rotación por PM2 o logrotate.

### Backups
- DB: dump diario y retención semanal.

### Rollback
- Mantener última release; `pm2 restart <prev>` y restore de DB si aplica.

