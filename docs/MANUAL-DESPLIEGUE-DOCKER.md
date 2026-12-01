# Manual de despliegue Docker — SAP V2

Guía para levantar la aplicación con **Docker Desktop en Windows** (o cualquier host con Docker Compose) y para publicarla en un servidor.

## Qué incluye el stack

| Servicio | Contenedor   | Rol                                      |
|----------|--------------|------------------------------------------|
| `app`    | `sap-v2-app` | Node.js / Express (puerto interno 3000)  |
| `db`     | `sap-v2-db`  | MySQL 8.4 con esquema + admin inicial    |

- Por defecto la app se publica en **http://localhost:3010** (evita choque con otros contenedores que ya usan el puerto 3000).
- Los datos de MySQL viven en el volumen `sap_mysql_data`.
- Los PDF subidos viven en el volumen `sap_uploads`.
- El esquema se carga solo la **primera** vez que se crea el volumen (`db/database_schema.sql` + `db/docker-seed-admin.sql`).

## Requisitos

- Docker Desktop 4.x o superior (Windows con WSL2 recomendado)
- Docker Compose v2 (`docker compose version`)
- Git (para clonar / actualizar el repositorio)

## 1. Clonar y preparar entorno

```powershell
git clone https://github.com/pipe8643/sap-v2.git
cd sap-v2
git checkout develop

copy .env.docker.example .env.docker
```

Edita `.env.docker` y genera secretos reales:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Asigna el primero a `SESSION_SECRET` (≥ 32 caracteres) y el segundo a `MFA_ENCRYPTION_KEY`.
Cambia también `MYSQL_ROOT_PASSWORD` y `DB_PASSWORD`.

> `.env.docker` está en `.gitignore`. Nunca lo subas al repositorio.

## 2. Arrancar en Docker Desktop (Windows)

Desde la raíz del proyecto:

```powershell
docker compose --env-file .env.docker up -d --build
```

Comprobar estado:

```powershell
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f app
```

Abrir en el navegador: **http://localhost:3010**

### Usuario inicial (solo entorno Docker)

| Campo        | Valor           |
|--------------|-----------------|
| Usuario      | `admin`         |
| Contraseña   | `S3cur1ty2027`  |

En el primer acceso el sistema pedirá configurar MFA (QR) y aceptar políticas.
Cambia la contraseña en cuanto puedas; este seed es solo para pruebas locales.

**MFA:** escanea el QR una sola vez y usa el código de esa cuenta. Si vuelves al
login antes de confirmar el código, la app **reutiliza el mismo secreto** (no
genera otro QR incompatible). Usa siempre la misma URL (`http://localhost:3010`
o `http://127.0.0.1:3010`, no mezcles ambas: las cookies no se comparten).

## 3. Comandos útiles

```powershell
# Ver logs
docker compose --env-file .env.docker logs -f app
docker compose --env-file .env.docker logs -f db

# Reiniciar solo la app
docker compose --env-file .env.docker restart app

# Detener sin borrar datos
docker compose --env-file .env.docker down

# Detener y borrar volúmenes (¡borra BD y uploads!)
docker compose --env-file .env.docker down -v

# Reconstruir tras cambios de código
docker compose --env-file .env.docker up -d --build
```

## 4. Cambiar el puerto del host

En `.env.docker`:

```env
APP_PORT=3010
ALLOWED_ORIGINS=http://localhost:3010,http://127.0.0.1:3010
```

Si pasas a otro puerto (por ejemplo 8080), actualiza también `ALLOWED_ORIGINS` para que CSRF acepte el origen correcto.

## 5. Producción (servidor con HTTPS)

1. Usa `NODE_ENV=production`, `COOKIE_SECURE=true` y `TRUST_PROXY=true` detrás de Nginx/Traefik.
2. Define `ALLOWED_ORIGINS` con el dominio real (`https://tudominio.com`).
3. Guarda `SESSION_SECRET` y `MFA_ENCRYPTION_KEY` fuera del repo (vault / secretos del orquestador).
4. No reutilices la contraseña del seed `admin`; créala de nuevo o cámbiala al desplegar.
5. Publica solo el puerto 443 del reverse proxy; no expongas MySQL a Internet.

Ejemplo mínimo de variables de producción en `.env.docker`:

```env
APP_PORT=3010
NODE_ENV=production
COOKIE_SECURE=true
TRUST_PROXY=true
ALLOWED_ORIGINS=https://tudominio.com
```

El proxy debe reenviar `X-Forwarded-Proto` y `Host` para que las cookies Secure y el CSRF funcionen.

## 6. Persistencia y copias de seguridad

```powershell
# Backup lógico de MySQL
docker exec sap-v2-db mysqldump -u sap_user -p sap_inventario > backup-sap.sql

# Restaurar (contenedor db en marcha, BD vacía o con cuidado)
Get-Content backup-sap.sql | docker exec -i sap-v2-db mysql -u sap_user -p sap_inventario
```

Los uploads están en el volumen Docker `sap_uploads`. Para copiarlos:

```powershell
docker run --rm -v sap-v2_sap_uploads:/data -v ${PWD}:/backup alpine tar czf /backup/uploads-backup.tgz -C /data .
```

## 7. Solución de problemas

| Síntoma | Qué revisar |
|---------|-------------|
| `port is already allocated` | Cambia `APP_PORT` en `.env.docker` |
| Login no guarda sesión en HTTP | `NODE_ENV=development` y `COOKIE_SECURE=false` en local |
| CSRF 403 al enviar formularios | `ALLOWED_ORIGINS` debe incluir la URL exacta del navegador |
| App no conecta a MySQL | Espera a `healthy` del servicio `db`; revisa `DB_PASSWORD` |
| Esquema vacío tras recrear | Solo se inicializa si el volumen es nuevo; usa `down -v` con cuidado |
| Falta `SESSION_SECRET` | La app sale con código 1; complétalo en `.env.docker` |

## 8. Archivos relacionados

- `Dockerfile` — imagen de la aplicación
- `docker-compose.yml` — orquestación app + MySQL
- `.env.docker.example` — plantilla de variables
- `db/database_schema.sql` — esquema e inserts maestres
- `db/docker-seed-admin.sql` — usuario admin inicial
- `docs/MANUAL-DESPLIEGUE-PRODUCCION.md` — despliegue clásico sin Docker (Ubuntu + PM2 + Nginx)
