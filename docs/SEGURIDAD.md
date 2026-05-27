## Seguridad

### CSP
- Restringir `connect-src 'self'` (evitar cargas `.map` externas). Preferir servir assets locales.

### Sesiones y cookies
- `SESSION_SECRET` fuerte, cookies `HttpOnly`, `Secure` detrás de HTTPS.

### Validación y sanitización
- Validar inputs en `validators/*`. EJS escapa por defecto.

### HTTPS y proxy
- Terminar TLS en Nginx/ALB; redirigir HTTP→HTTPS.

### Mantenimiento
- Rotación de logs, backups regulares, mínimos privilegios al usuario de BD.

