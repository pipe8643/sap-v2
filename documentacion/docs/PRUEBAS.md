## Plan de Pruebas

### Smoke (E2E manual)
- Navegar al dashboard, cambiar pestañas sin errores en consola
- Agregar Ítem: cascada Tipo→Marca→Modelo (funciona y persiste)
- Solicitar aprobación, aprobar, guardar y verificar en inventario
- Rechazo: se muestra sin romper scripts

### API
- `/solicitudes/api/solicitudes-aprobadas` 200 y formato esperado
- `/api/realtime/stream` abre y transmite `heartbeat`

### Seguridad
- CSP sin bloqueos críticos; sin `.map` externos
- Validación de requeridos en formularios

