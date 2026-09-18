# Auditoría de seguridad SAP V2 — OWASP Top 10 (2025)

Revisión del código de la aplicación (Express 5 + EJS + MySQL) sobre la rama `develop`.
Incluye los hallazgos, la corrección aplicada y lo que queda pendiente de hacer en el
servidor de despliegue.

Las correcciones se verificaron con Node v24.21.0 y MySQL 8.4 en local: los 42
archivos JavaScript y las 21 plantillas EJS compilan, el servidor arranca y conecta
con la base de datos, y las pruebas de humo confirman el comportamiento esperado (ver
"Verificación").

---

## Resumen de hallazgos

| # | Categoría OWASP 2025 | Hallazgo | Severidad | Estado |
|---|----------------------|----------|-----------|--------|
| 1 | A01 Broken Access Control | `/admin/users/create` sin comprobación de rol | Crítica | Corregido |
| 2 | A01 Broken Access Control | PDF de `uploads/` accesibles sin autenticación | Crítica | Corregido |
| 3 | A01 / A06 | Sin protección CSRF en ninguna operación de escritura | Alta | Corregido |
| 4 | A07 Authentication Failures | Secreto de sesión por defecto en el código | Alta | Corregido |
| 5 | A07 Authentication Failures | Sin regeneración de sesión tras login/MFA | Media | Corregido |
| 6 | A07 Authentication Failures | Enumeración de usuarios y sin bloqueo por intentos | Media | Corregido |
| 7 | A05 Injection (XSS) | Datos de BD incrustados en `<script>` sin escapar | Media | Corregido |
| 8 | A05 Injection (SQL) | Nombre de tabla interpolado desde la sesión | Media | Corregido |
| 9 | A02 Security Misconfiguration | Rate limiting y CORS desactivados por `NODE_ENV` | Media | Corregido |
| 10 | A02 Security Misconfiguration | Sesiones en memoria y cuerpo de petición sin límite | Media | Corregido |
| 11 | A04 Cryptographic Failures | Secreto TOTP en claro y bcrypt con coste 10 | Media | Corregido |
| 12 | A07 Authentication Failures | Códigos TOTP reutilizables dentro de su ventana | Media | Corregido |
| 13 | A09 Logging Failures | Errores descartados en silencio; IP falsificable | Media | Corregido |
| 14 | A10 Exceptional Conditions | Arranque dependiente de un archivo inexistente; sin 404/500 | Media | Corregido |
| 15 | A03 Supply Chain Failures | Bootstrap desde CDN sin SRI; `npm audit` sin verificar | Media | Pendiente |
| 16 | A01 Broken Access Control | Código muerto con SQL interpolado y sin autorización | Media | Eliminado |

---

## A01 — Broken Access Control

### 1. Creación de usuarios sin comprobación de rol (crítica)

`routes/admin.js` protegía todas sus rutas con `requireAdmin` salvo dos:
`GET /admin/users/create` y `POST /admin/users/create`. Como el resto del sistema
solo exige sesión válida, cualquier usuario autenticado (por ejemplo un Presidente)
podía crear una cuenta con `rolId = 1` y obtener privilegios de administrador.
La ruta tampoco validaba el rol recibido ni aplicaba política de contraseñas.

**Corrección:** ambas rutas exigen `requireAdmin`; se valida el formato de usuario y
correo, se comprueba que rol, comisión y sucursal existan en la base de datos, se
aplica la política de contraseñas de `helpers/passwordPolicy.js` y se registra en el
log quién crea cada cuenta.

### 2. Documentos PDF accesibles sin sesión (crítica)

`server.js` publicaba `uploads/` como directorio estático y, además, lo excluía
explícitamente del middleware `requireAuth`. Todas las actas de revista, solicitudes
y evidencias de destrucción eran descargables sin iniciar sesión, y los nombres de
archivo se derivan del nombre original (`middleware/upload.js`), de modo que eran
predecibles. Esto anulaba tanto el control de propiedad como la trazabilidad que
implementa `routes/downloads.js`.

**Corrección:** se eliminó el estático y la exclusión. Los documentos se sirven solo
por `/descargas/pdf/:tipo/:id`, que valida sesión, comprueba que el documento
pertenezca al usuario (o que sea administrador) y sella el PDF con los metadatos de
descarga. La interfaz ya usaba esas rutas, así que no hubo cambios en las vistas.

### 3. Sin protección CSRF (alta)

Ninguna operación de escritura validaba el origen de la petición: aprobar o rechazar
solicitudes, traspasar ítems, crear o eliminar usuarios y cerrar sesión (que además
respondía a `GET`). La cookie con `sameSite: 'strict'` mitigaba el caso más común,
pero no es una defensa suficiente por sí sola.

**Corrección:** `middleware/csrf.js` implementa doble control: token sincronizado en
sesión (campo `_csrf` o cabecera `X-CSRF-Token`) y validación de `Origin`/`Referer`
contra el host de la aplicación. En el navegador, `public/js/csrf.js` añade el token
a formularios, `fetch` y `XMLHttpRequest` sin tocar el código de cada página. Los
formularios con archivos se validan tras `multer` con `verificarCsrfMultipart`, ya
que el cuerpo multipart no está disponible en el middleware global. El cierre de
sesión pasó a `POST`.

### 16. Código muerto con SQL interpolado

`routes/comision.js` no estaba montado en `server.js`, tenía `module.exports` a mitad
del archivo, consultaba `SELECT * FROM ${nombre}` y ninguna de sus rutas comprobaba
rol. Se eliminó junto al resto de código no utilizado (ver "Limpieza").

---

## A02 — Security Misconfiguration

### 9. Protecciones desactivadas según el entorno

Los cinco limitadores de `config/security.js` incluían `skip: () => NODE_ENV === 'development'`
y `corsOptions` permitía cualquier origen en ese mismo caso. El `.env` de la máquina
de desarrollo tiene `NODE_ENV=development`, así que un despliegue que arrastrara ese
valor quedaba sin rate limiting y con CORS abierto. Además, el limitador general
excluía por completo las rutas de dashboard y de polling.

**Corrección:** el rate limiting solo se desactiva con `DISABLE_RATE_LIMIT=true`,
nunca por `NODE_ENV`. Las rutas de polling pasaron de estar exentas a tener su propio
limitador (`pollingLimiter`, 3000 peticiones cada 15 minutos). CORS deja de tener
comodín: se rige por `ALLOWED_ORIGINS`.

### 10. Sesiones en memoria y peticiones sin límite de tamaño

`express-session` usaba el almacén en memoria por defecto (las sesiones se pierden en
cada reinicio y no funcionan con varias instancias), y `express.json()`/`urlencoded()`
aceptaban cuerpos de cualquier tamaño.

**Corrección:** `config/sessionStore.js` guarda las sesiones en la tabla `sessions` de
MySQL, con limpieza periódica de expiradas y degradación a memoria —avisando por
consola— si la tabla no puede crearse. El cuerpo de las peticiones se limita a 200 kB
(las subidas siguen con el límite de 10 MB de multer). La cookie se llama `sap.sid`,
es `httpOnly`, `sameSite: 'strict'`, `secure` obligatorio en producción y dura 8 horas
renovables (configurable con `SESSION_MAX_AGE_MINUTES`).

También se reforzaron las cabeceras: se añadieron `base-uri`, `form-action`,
`object-src 'none'`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y
`X-Permitted-Cross-Domain-Policies`, y se quitó `X-XSS-Protection`, obsoleta. El
`connect-src` ya no permite el CDN.

---

## A03 — Software Supply Chain Failures

### 15. Dependencias y recursos externos (parcialmente pendiente)

- Todas las vistas cargan Bootstrap 5.3.0/5.3.2 desde `cdn.jsdelivr.net` sin atributo
  `integrity`, así que un CDN comprometido ejecutaría código en la aplicación. La
  solución recomendada es servir Bootstrap desde `public/` (añadiéndolo como
  dependencia de npm) o añadir el hash SRI de cada archivo. No se aplicó porque
  requiere descargar los archivos y calcular los hashes.
- `npm audit` reporta **2 vulnerabilidades moderadas**, ambas por la misma causa:
  `exceljs@4.4.0` depende de `uuid@8.3.2`, afectado por
  [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) (falta de
  comprobación de límites del buffer en `v3`, `v5` y `v6` cuando se pasa el parámetro
  `buf`). **No es explotable aquí**: `exceljs` usa `uuid` en un único archivo
  (`lib/xlsx/xform/sheet/cf-ext/cf-rule-ext-xform.js`) y solo llama a `v4()` sin
  pasar buffer. `npm audit fix --force` no es una opción razonable porque degrada
  `exceljs` a la versión 3.4.0, un cambio incompatible. Si se quiere dejar el informe
  en cero, se puede forzar `uuid` con un `overrides` en `package.json`, probando
  después la exportación a Excel.
- `exceljs@4.4.0` ya es la última versión publicada, así que no hay actualización que
  resuelva la advertencia.
- `public/css/bootstrap.min.css` y `public/js/bootstrap.bundle.min.js` eran recortes
  falsos (un `Modal` de cuatro líneas que solo añade la clase `show`) que no estaban
  referenciados. Se eliminaron para que nadie los use creyendo que son Bootstrap.

---

## A04 — Cryptographic Failures

### 11. Secreto TOTP en claro y coste de bcrypt

`usuario.mfa_secret` se guardaba en texto plano: cualquier acceso de lectura a la base
de datos (copia de seguridad, inyección, volcado) permite generar códigos MFA válidos
de forma indefinida. Las contraseñas se hashean con bcrypt, pero con coste 10.

**Corrección:** `helpers/mfaSecret.js` cifra el secreto con AES-256-GCM usando
`MFA_ENCRYPTION_KEY`. La migración es transparente: un secreto antiguo en claro se
sigue leyendo y se re-cifra en el siguiente inicio de sesión correcto. Si la variable
no está definida, el sistema funciona como antes y avisa al arrancar. El coste de
bcrypt para usuarios nuevos pasó a 12 (`BCRYPT_ROUNDS`).

⚠️ Si se define `MFA_ENCRYPTION_KEY` y luego se pierde, los usuarios tendrán que
volver a registrar su aplicación de MFA. Guárdala con el resto de secretos.

---

## A05 — Injection

### 7. XSS almacenado en los bloques de datos de las vistas

`views/dashboard.ejs`, `views/admin/dashboard.ejs` y `views/inventario_edit.ejs`
incrustaban datos de la base de datos con `<%- JSON.stringify(...) %>` dentro de
`<script>`. `JSON.stringify` no escapa `<`, así que un valor que contenga
`</script><script>...` cierra la etiqueta y ejecuta código. Los campos afectados
(nombres de catálogo, serial, número de inventario) los rellenan los usuarios y
`sanitizeInput` solo se aplica en las rutas de `/auth`.

**Corrección:** `helpers/jsonParaVista.js` serializa escapando `<`, `>`, `&` y los
separadores de línea Unicode. Está disponible en todas las vistas como
`jsonParaVista(...)` y sustituye los 11 usos anteriores.

### 8. Nombre de tabla interpolado desde la sesión

`/api/dashboard/metrics` construía `SELECT ... FROM ${user.comision}` con el nombre de
comisión guardado en la sesión. No es explotable directamente desde la petición, pero
convierte un dato de la base de datos en parte de la consulta.

**Corrección:** se usa `getTableByComisionId()`, que traduce el identificador de
comisión a un nombre de tabla de una lista blanca. El resto de rutas (`inventario.js`,
`catalogos.js`, `admin.js`) ya validaban contra lista blanca o usaban `??`.

---

## A07 — Authentication Failures

### 4. Secreto de sesión por defecto

`server.js` usaba `process.env.SESSION_SECRET || 'mi_secreto_super_seguro_y_largo_para_el_sistema_sap_2024'`.
Al estar el valor en el repositorio, cualquiera que lo conociera podía firmar cookies
de sesión válidas si el despliegue no definía la variable.

**Corrección:** el arranque falla con un mensaje explicativo si `SESSION_SECRET` no
está definido o tiene menos de 32 caracteres.

### 5. Fijación de sesión

El identificador de sesión no se renovaba al autenticarse: un atacante que fijara la
cookie antes del login la conservaría con la sesión ya autenticada.

**Corrección:** la sesión se regenera al validar la contraseña y de nuevo al superar
el MFA, emitiendo un token CSRF nuevo en cada regeneración. Además, `/politicas/aceptar`
ya no marca la sesión como autenticada: esa elevación ocurre solo tras el MFA.

### 6. Enumeración de usuarios y ausencia de bloqueo

El login respondía "Usuario no encontrado" o "Contraseña incorrecta" según el caso, lo
que permite descubrir usuarios válidos; y solo existía límite por IP, sin control por
cuenta. El validador exigía además mayúscula, minúscula y número en el login, lo que
revela la política y rechaza contraseñas antiguas antes de comprobarlas.

**Corrección:** un único mensaje ("Usuario o contraseña incorrectos") con código 401,
comparación contra un hash señuelo cuando el usuario no existe (para no delatarlo por
el tiempo de respuesta), y bloqueo temporal de la cuenta tras 5 intentos fallidos
durante 15 minutos (`MAX_LOGIN_ATTEMPTS`, `LOGIN_LOCK_MINUTES`). El validador del
login ya no impone complejidad; la política se aplica al crear la contraseña.

### 12. Reutilización de códigos TOTP

Un código TOTP es válido durante su ventana (con `window: 1`, hasta 90 segundos). El
sistema aceptaba el mismo código varias veces, así que un código interceptado servía
para abrir otra sesión.

**Corrección:** se guarda el último código usado (`usuario.mfa_last_token`) y se
rechaza si se repite.

Las columnas `failed_login_attempts`, `locked_until` y `mfa_last_token` las crea
`helpers/authSchema.js` en el primer login. Si el usuario de base de datos no tiene
permiso de `ALTER`, el sistema avisa y sigue funcionando sin bloqueo ni anti-replay.

---

## A09 — Logging & Alerting Failures

### 13. Errores descartados y origen falsificable

Treinta y un bloques `catch` respondían con 500 sin registrar nada ("error silencioso
para seguridad", según los comentarios), de modo que un ataque en curso no dejaba
rastro. `middleware/accessLogger.js` guardaba la IP tomada directamente de
`X-Forwarded-For`, que el cliente puede falsificar, y bloqueaba cada petición
esperando el `INSERT`.

**Corrección:** todos esos `catch` registran el error con `console.error` antes de
responder (el mensaje al usuario sigue siendo genérico). El logger usa `req.ip`, que
respeta `trust proxy`, recorta la ruta a 255 caracteres, descarta la cadena de consulta
y escribe sin bloquear la respuesta. Los eventos de autenticación (login fallido,
cuenta bloqueada, MFA inválido o reutilizado, CSRF rechazado, creación de usuarios)
se registran con IP y usuario.

---

## A10 — Mishandling of Exceptional Conditions

### 14. Arranque frágil y respuestas de error sin control

`server.js` hacía `require('./config-test.js')` cuando no existía `.env`, y ese archivo
no está en el repositorio: sin `.env`, el proceso moría con un error de módulo no
encontrado. El único manejador de errores reconocía dos mensajes de multer por
comparación de texto y dejaba pasar el resto al manejador por defecto de Express.
Tampoco había respuesta 404.

**Corrección:** la configuración se carga solo desde variables de entorno y el arranque
falla con instrucciones claras si falta lo imprescindible. Se añadieron un manejador
404 y un manejador central de errores que registra el fallo con método y ruta, y
responde JSON o texto genérico según lo que acepte el cliente.

---

## Limpieza de archivos

Eliminados por no intervenir en el funcionamiento:

| Archivo | Motivo |
|---------|--------|
| `routes/comision.js` | No montado, roto y con SQL interpolado sin autorización |
| `middleware/upload-secure.js` | Duplicado no usado de `middleware/upload.js` |
| `middleware/securityLogger.js` | Sin referencias; escribía con `appendFileSync` y un `setInterval` global |
| `helpers/databaseOptimizer.js` | Sin referencias |
| `models/userModel.js` | Archivo vacío |
| `config-security-production.js` | Sin referencias; duplicaba `config/security.js` |
| `debug-server-logs.js` | Script de depuración con credenciales por defecto |
| `reporte_auditoria.html`, `reports/optimization-report.json` | Artefactos generados |
| `public/css/bootstrap.min.css`, `public/js/bootstrap.bundle.min.js` | Recortes falsos de Bootstrap, no referenciados |
| `public/js/pages/dashboard-pagination.js` | Sin referencias |
| `documentacion/docs/*.md` (5 archivos), `documentacion/requirements.txt` | Idénticos byte a byte a los de `docs/` |

Reorganización: el contenido restante de `documentacion/` se consolidó en `docs/`, los
scripts `.sh` en `scripts/` y los `.sql` de esquema en `db/`.

---

## Verificación

Comprobado en local con Node v24.21.0 y el servicio MySQL84 en marcha:

| Comprobación | Resultado |
|--------------|-----------|
| `node --check` sobre 42 archivos JavaScript | Sin errores |
| Compilación de las 21 plantillas EJS | Sin errores |
| Arranque del servidor y conexión a MySQL | Correcto; avisa de que falta `MFA_ENCRYPTION_KEY` |
| Creación automática de la tabla `sessions` y de las 3 columnas de `usuario` | Correcta |
| `GET /auth/login` | 200, con `<meta name="csrf-token">` y `/js/csrf.js` |
| `POST /auth/login` sin token CSRF | 403 |
| `POST /auth/login` con token pero sin `Origin`/`Referer` | 403 |
| `POST /auth/login` desde `http://malicioso.example` | 403 |
| `POST /auth/login` con usuario inexistente | 401 y "Usuario o contraseña incorrectos" |
| Límite de 5 intentos de login por IP | Activo (`RateLimit-Remaining: 0` tras agotarlo, con `NODE_ENV=development`) |
| `GET /uploads/solicitudes/*.pdf` sin sesión | 302 al login (antes devolvía el PDF) |
| `GET /descargas/pdf/acta/1` sin sesión | 302 al login |
| `GET /admin/users/create` sin sesión | 302 al login |
| Cabeceras de seguridad y cookie | `sap.sid` con `HttpOnly` y `SameSite=Strict`; CSP, `X-Frame-Options`, `Permissions-Policy` y `Cross-Origin-Opener-Policy` presentes |
| Registro de accesos | Guarda ruta, método e IP correctos |

Flujo de autenticación completo, probado con un usuario temporal creado para la
ocasión (con el secreto TOTP en claro, para reproducir el caso legado) y eliminado al
terminar junto con sus sesiones y registros de acceso:

| Comprobación | Resultado |
|--------------|-----------|
| Login correcto exige el código MFA antes de entrar | Correcto (HTTP 200, formulario de MFA) |
| `/admin/dashboard` con la contraseña validada pero sin MFA | 302 al login |
| Código MFA incorrecto | 401 |
| Código MFA correcto | 302 a `/admin/dashboard` |
| Re-cifrado transparente del secreto en claro | El valor pasa a `enc:v1:…` tras el primer login |
| Login posterior con el secreto ya cifrado | Correcto: se descifra y autentica |
| Reutilizar el mismo código desde otra sesión | 401, "Código MFA ya utilizado" |
| Bloqueo tras 5 contraseñas incorrectas | Se bloquea en el quinto intento y reinicia el contador |
| Contraseña correcta durante el bloqueo | 401 con el mensaje genérico, sin revelar el bloqueo |
| Login al caducar el bloqueo | Correcto, y deja el contador y `locked_until` limpios |

**Fallo detectado y corregido durante estas pruebas:** el bloqueo saltaba al cuarto
intento en lugar del quinto. MySQL evalúa las asignaciones de un `UPDATE` de izquierda
a derecha, así que la condición `failed_login_attempts + 1 >= 5` ya leía el contador
incrementado y sumaba uno de más. Ahora el incremento y el bloqueo son dos sentencias
separadas, y al bloquear se reinicia el contador para que el siguiente ciclo vuelva a
exigir cinco fallos completos en vez de bloquear en cada intento posterior.

## Pendientes

1. **Servir Bootstrap localmente o añadir SRI** en las 16 vistas que lo cargan desde
   jsdelivr (A03).
2. **Definir `MFA_ENCRYPTION_KEY`** en el `.env` de producción para que los secretos
   TOTP queden cifrados (A04).
3. **Revisar el `.env` de producción**: `NODE_ENV=production`, `COOKIE_SECURE=true`,
   `TRUST_PROXY=true` detrás de Nginx y `ALLOWED_ORIGINS` con el dominio real.
4. **Rotar credenciales**: la contraseña de base de datos y el `SESSION_SECRET` del
   `.env` de desarrollo están en texto plano en la máquina; conviene cambiarlos y no
   reutilizarlos en producción.
5. **Eliminar `'unsafe-inline'` de la CSP**, lo que exige mover los scripts y estilos
   embebidos de las vistas a archivos y usar nonces (A05).
6. **Contraseñas existentes**: la política de 12 caracteres solo se aplica al crear
   usuarios. Conviene forzar un cambio de contraseña a las cuentas antiguas.
7. **Cifrar los secretos MFA ya existentes**: al definir `MFA_ENCRYPTION_KEY`, cada
   secreto se cifra en el siguiente login correcto de su usuario. Conviene comprobar
   pasadas unas semanas que no queda ninguno en claro.

## Efectos del cambio en el despliegue

- ⚠️ `config/security.js` está en `.gitignore`, así que en el servidor sigue estando la
  versión anterior. Hay que copiar la plantilla actualizada antes de reiniciar
  (`cp config/security.example.js config/security.js`): `server.js` ahora importa de
  ese módulo `pollingLimiter` y `esRutaDePolling`, y sin ellos el arranque falla.
- La cookie de sesión pasa de `connect.sid` a `sap.sid`: todas las sesiones abiertas
  se invalidan y hay que volver a iniciar sesión.
- La primera petición crea la tabla `sessions` y añade tres columnas a `usuario`. El
  usuario de base de datos necesita permisos de `CREATE` y `ALTER`.
- `SESSION_SECRET` es obligatorio: sin él, el proceso no arranca.
- El navegador debe poder cargar `/js/csrf.js`; si se bloquea, las operaciones de
  escritura devolverán 403.
