# Tutoriales en vídeo — SAP V2

Videos grabados sobre la aplicación real en Docker, con subtítulos guía en pantalla
y música ambiente suave (generada, libre de derechos).

## Archivos para el usuario final

Carpeta local (no versionada por tamaño):

`videos-tutoriales/`

| Archivo | Rol | Contenido |
|---------|-----|-----------|
| `SAP-V2-Tutorial-Administrador.mp4` | Administrador | Login+MFA, crear/eliminar usuario, aprobar altas y bajas, editar inventario, exportar Excel/PDF, catálogos, actas, logs y métricas |
| `SAP-V2-Tutorial-Presidente.mp4` | Presidente | Login+MFA, inventario, solicitar alta, histórico, solicitud de eliminación con PDF, evidencias y carga de acta mensual |

## Cómo regenerarlos

Con el stack Docker en marcha (`sap-v2-app` + `sap-v2-db`):

```powershell
# 1) Datos de demo (usuarios admin/presidente con MFA listo)
docker cp scripts/tutoriales/preparar-demo.js sap-v2-app:/tmp/preparar-demo.js
docker exec sap-v2-app mkdir -p /app/scripts/tutoriales
docker cp scripts/tutoriales/preparar-demo.js sap-v2-app:/app/scripts/tutoriales/preparar-demo.js
docker exec -w /app sap-v2-app node scripts/tutoriales/preparar-demo.js
docker cp sap-v2-app:/app/scripts/tutoriales/demo-secretos.json scripts/tutoriales/demo-secretos.json

# 2) Grabar (Playwright en contenedor)
docker run --rm --network sap-v2-net `
  -v ${PWD}/scripts/tutoriales:/scripts `
  -v ${PWD}/videos-tutoriales:/videos `
  -e BASE_URL=http://sap-v2-app:3000 `
  -e VIDEOS_DIR=/videos `
  -e SECRETOS_PATH=/scripts/demo-secretos.json `
  -w /scripts mcr.microsoft.com/playwright:v1.49.1-jammy `
  bash -lc "npm install playwright@1.49.1 speakeasy@2.0.0 --omit=dev --no-fund --no-audit && node grabar-admin.js && node grabar-presidente.js"

# 3) Exportar MP4 + música
docker run --rm --entrypoint bash `
  -v ${PWD}/scripts/tutoriales:/scripts `
  -v ${PWD}/videos-tutoriales:/videos `
  -e VIDEOS_DIR=/videos linuxserver/ffmpeg:latest /scripts/postproducir.sh
```

## Credenciales de la demo usada en la grabación

- Administrador: `admin` / `S3cur1ty2027`
- Presidente: `presidente` / `Pres1dent3!27`

Los secretos MFA de la sesión de grabación quedan en `scripts/tutoriales/demo-secretos.json` (ignorado por git).
