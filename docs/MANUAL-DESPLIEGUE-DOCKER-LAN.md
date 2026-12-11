# Despliegue Docker en red local (Ubuntu Server, sin dominio)

Guía para dejar SAP V2 en producción dentro de tu LAN con Docker.
Acceso típico: `http://IP-DEL-SERVIDOR:3010` (sin HTTPS ni dominio).

Repo: `https://github.com/pipe8643/sap-v2.git`  
Rama recomendada: `develop`

## Usuario inicial

| Campo | Valor |
|-------|--------|
| Usuario | `admin` |
| Contraseña | `S3cur1ty2027` |

Al primer acceso: configurar MFA (QR) → aceptar políticas → cambiar contraseña → crear el resto de usuarios desde el panel admin.

---

## 1. Instalar Docker en Ubuntu Server

```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo ${VERSION_CODENAME:-$VERSION_ID}) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

sudo usermod -aG docker $USER
```

Cierra sesión SSH y vuelve a entrar (para que aplique el grupo `docker`).

Comprobar:

```bash
docker --version
docker compose version
sudo systemctl enable --now docker
```

---

## 2. Clonar el repositorio

```bash
sudo mkdir -p /opt
sudo chown $USER:$USER /opt
cd /opt
git clone https://github.com/pipe8643/sap-v2.git
cd sap-v2
git checkout develop
```

---

## 3. Descubrir la IP de la LAN

```bash
hostname -I | awk '{print $1}'
```

Anota esa IP (ejemplo: `192.168.1.50`). La usarás en `ALLOWED_ORIGINS` y para abrir la app desde otros PCs.

---

## 4. Generar secretos

```bash
echo "SESSION_SECRET=$(openssl rand -base64 48)"
echo "MFA_ENCRYPTION_KEY=$(openssl rand -hex 32)"
echo "MYSQL_ROOT_PASSWORD=$(openssl rand -base64 24)"
echo "DB_PASSWORD=$(openssl rand -base64 24)"
```

Guarda esos cuatro valores; no los subas a Git.

---

## 5. Crear `.env.docker`

```bash
cp .env.docker.example .env.docker
nano .env.docker
```

Plantilla para **red local sin dominio** (sustituye IP y secretos):

```env
APP_PORT=3010

NODE_ENV=production
COOKIE_SECURE=false
TRUST_PROXY=false
ALLOWED_ORIGINS=http://192.168.1.50:3010,http://127.0.0.1:3010

MYSQL_ROOT_PASSWORD=pega_aqui_mysql_root
DB_NAME=sap_inventario
DB_USER=sap_user
DB_PASSWORD=pega_aqui_db_password

SESSION_SECRET=pega_aqui_session_secret
MFA_ENCRYPTION_KEY=pega_aqui_mfa_key_hex

DISABLE_RATE_LIMIT=false
```

Importante:

- `COOKIE_SECURE=false` es obligatorio en HTTP.
- `ALLOWED_ORIGINS` debe incluir exactamente la URL que escribas en el navegador (`http://IP:3010`).
- No mezcles `http://IP:3010` y `http://nombre-pc:3010` a medias: las cookies y el CSRF dependen del origen.

Permisos:

```bash
chmod 600 .env.docker
```

---

## 6. Abrir el puerto en el firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 3010/tcp
sudo ufw enable
sudo ufw status
```

---

## 7. Levantar el stack

```bash
cd /opt/sap-v2
docker compose --env-file .env.docker up -d --build
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f app
```

Cuando veas conexión a BD y `healthy`, sal de los logs con `Ctrl+C`.

---

## 8. Primer acceso

Desde un PC de la red:

1. Abre `http://IP-DEL-SERVIDOR:3010`
2. Entra con `admin` / `S3cur1ty2027`
3. Escanea el QR de MFA (una sola vez)
4. Acepta políticas
5. Cambia la contraseña del admin
6. Crea el resto de usuarios en **Crear usuario**

Sucursales disponibles: Estado Mayor, Unimi, Unope.

---

## 9. Comandos útiles

```bash
# Estado
docker compose --env-file .env.docker ps

# Logs
docker compose --env-file .env.docker logs -f app
docker compose --env-file .env.docker logs -f db

# Reiniciar
docker compose --env-file .env.docker restart

# Actualizar desde GitHub
cd /opt/sap-v2
git pull origin develop
docker compose --env-file .env.docker up -d --build

# Parar sin borrar datos
docker compose --env-file .env.docker down

# Parar y BORRAR base de datos + uploads (destructivo)
docker compose --env-file .env.docker down -v
```

---

## 10. Backup rápido

```bash
# Base de datos
docker exec sap-v2-db mysqldump -u sap_user -p"$DB_PASSWORD" sap_inventario > backup-sap-$(date +%F).sql

# Guarda también una copia de .env.docker fuera del servidor
```

Si pierdes `MFA_ENCRYPTION_KEY`, los usuarios tendrán que volver a registrar su autenticador.

---

## Problemas frecuentes

| Síntoma | Qué hacer |
|---------|-----------|
| Login/MFA vuelve al login | Confirma `COOKIE_SECURE=false` y que entras por la misma URL de `ALLOWED_ORIGINS` |
| CSRF 403 | Añade tu URL exacta a `ALLOWED_ORIGINS` y recrea: `docker compose --env-file .env.docker up -d` |
| No abre desde otra PC | Revisa `ufw allow 3010/tcp` y que el servidor tenga IP fija o reserva DHCP |
| Puerto ocupado | Cambia `APP_PORT` y también `ALLOWED_ORIGINS` |
| Olvidé el admin | Recrea el volumen solo si puedes perder datos: `down -v` y vuelve a `up` (reaparece el seed `admin`) |
