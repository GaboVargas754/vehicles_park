# Despliegue de vehiclespark.masterkips.online en Hostinger

## Requisitos

- Hosting web con PHP 8.2 o superior, PDO MySQL, Fileinfo y MariaDB.
- Dominio con HTTPS activo.
- Una base de datos y un usuario SQL creados desde hPanel.
- Node y pnpm sólo en la máquina donde se genera el paquete; no se usan en producción.

## 1. Configurar y compilar

Crea `.env.production`:

```dotenv
VITE_DATA_MODE=api
VITE_API_URL=/api
VITE_BASE_PATH=/
```

Después ejecuta:

```bash
pnpm install --frozen-lockfile
pnpm build
```

El repositorio ya incluye esta configuración. Para generar un ZIP limpio, sin `node_modules`, fuentes ni credenciales locales:

```bash
sh bin/build-release.sh
```

El archivo aparecerá en `release/` junto con su checksum SHA-256.

## 2. Preparar `public_html`

1. En hPanel, configura `vehiclespark.masterkips.online` para usar su propio `public_html` y activa SSL.
2. Extrae dentro de ese `public_html` el contenido del ZIP generado. `index.html`, `.htaccess` y `api/` deben quedar directamente en la raíz, sin una carpeta adicional alrededor.
3. Copia `api/config.example.php` como `api/config.php` y completa las credenciales SQL creadas en hPanel.
4. Conserva `app_url` como `https://vehiclespark.masterkips.online`.
5. Da escritura al usuario PHP únicamente sobre `api/storage/`. Su `.htaccess` impide acceso web directo.

No publiques `.env`, el código fuente de React, `node_modules` ni credenciales SQL.

## 3. Crear el esquema

Importa `database/schema.sql` mediante phpMyAdmin. Si el plan incluye SSH, también puedes subir `bin/`, `database/` y ejecutar:

```bash
php bin/migrate.php
php bin/create-admin.php
```

`bin/migrate.php` aplica primero el esquema base y después las migraciones versionadas pendientes. En una instalación existente, respalda la base antes de ejecutarlo; no sustituyas este paso importando únicamente el nuevo `schema.sql`, porque las tablas existentes también necesitan alteraciones y backfills.

Sin SSH, genera temporalmente el hash Argon2id del administrador en un entorno PHP confiable e inserta el usuario desde phpMyAdmin. Elimina cualquier archivo temporal inmediatamente después.

## 4. Verificación

- Abre `https://vehiclespark.masterkips.online/api/health`; debe responder `{"status":"ok",...}`.
- Inicia sesión con el administrador creado.
- Crea una unidad de prueba, registra combustible y confirma que aparezca un gasto enlazado.
- Carga y descarga un PDF de prueba.
- Registra un enlace externo y confirma que se abra sin convertirlo en archivo interno.
- Revisa Personal, Cuadrillas, Rotulación y Equipamiento.
- Antes de la migración definitiva, carga el libro en la bandeja de borradores y concilia los totales por empresa, proyecto y ciudad.
- Abre directamente `/vehiculos` para verificar el fallback de React Router.
- Confirma que `/api/config.php` y `/api/storage/` respondan con acceso denegado.
- Confirma que `/database/schema.sql`, `/bin/migrate.php` y `/DEPLOYMENT.md` respondan con acceso denegado.

## Operación segura

- Mantén PHP en una versión soportada y fuerza HTTPS desde hPanel.
- Usa una contraseña SQL exclusiva con permisos limitados a esta base.
- Programa copias de la base y de `api/storage/`; ambos elementos forman una restauración completa.
- No cambies `VITE_DATA_MODE` a `local` en el paquete de producción.
- Conserva `config.php` fuera de Git y rota credenciales si se exponen.
