# MasterKPIs Vehicle Park

Aplicación web para administrar el ciclo completo de una flotilla: catálogo maestro, personal, cuadrillas, asignaciones, mantenimientos, combustible, llantas, seguros, obligaciones, rotulación, equipamiento, gastos, documentos, alertas y reportes.

El frontend se compila a archivos estáticos. La producción utiliza una API PHP y MariaDB/MySQL, por lo que no necesita un proceso Node activo en el hosting.

## Evaluación inmediata

```bash
pnpm install
pnpm dev
```

Abre `http://localhost:5173`. El modo predeterminado usa datos de demostración en `localStorage`.

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@masterkpis.mx` | `Demo2026!` |
| Captura | `captura@masterkpis.mx` | `Demo2026!` |
| Consulta | `consulta@masterkpis.mx` | `Demo2026!` |

Los accesos anteriores existen únicamente en el modo local. No se insertan contraseñas predeterminadas en SQL.

## Desarrollo con la API SQL

1. Crea una base MariaDB y copia `api/config.example.php` como `api/config.php`.
2. Completa las credenciales en `api/config.php`.
3. Ejecuta el esquema y crea el primer administrador:

```bash
php bin/migrate.php
php bin/create-admin.php
```

4. Crea `.env.local` con:

```dotenv
VITE_DATA_MODE=api
VITE_API_URL=/api
VITE_API_PROXY_TARGET=http://127.0.0.1:8090
```

5. Inicia ambos procesos:

```bash
php -S 127.0.0.1:8090 router.php
pnpm dev
```

Vite redirige `/api` a PHP durante el desarrollo.

## Comandos de calidad

```bash
pnpm build
pnpm test
composer run lint
pnpm test:e2e
```

Las pruebas integrales de importación y permisos utilizan una base desechable vacía porque modifican información:

```bash
LEGACY_API_URL=http://127.0.0.1:8080/api \
LEGACY_API_EMAIL=admin@pruebas.local \
LEGACY_API_PASSWORD='contraseña-de-pruebas' \
pnpm test:legacy-api

PERMISSIONS_API_URL=http://127.0.0.1:8080/api \
PERMISSIONS_API_EMAIL=admin@pruebas.local \
PERMISSIONS_API_PASSWORD='contraseña-de-pruebas' \
pnpm test:permissions-api
```

Por defecto analiza el archivo de referencia de `examples/`; `LEGACY_FIXTURE` y `LEGACY_SNAPSHOT_DATE` permiten cambiar el libro y la fecha de corte.

Para regenerar el CSV consolidado desde el libro original:

```bash
pnpm export:legacy-csv -- archivo.xlsx salida.csv 2026-07-15
```

El CSV conserva las entidades normalizadas, sus claves de relación, la hoja/fila original, las advertencias y columnas legibles para consulta. Se carga desde **Administración → Base actual**, no desde la importación regular de un solo módulo.

## Reglas implementadas

- Semáforo verde a más de 30 días, amarillo entre 0 y 30 días y rojo después del vencimiento.
- Mantenimiento amarillo a 30 días o 1,000 km; rojo al vencer fecha o kilometraje.
- Rendimiento por carga calculado con la diferencia de odómetro dividida entre litros.
- Gastos de combustible y mantenimiento sincronizados automáticamente con el libro unificado.
- Bajas lógicas y auditoría; ningún movimiento operativo se elimina físicamente.
- Roles de administrador, captura y consulta como plantillas predeterminadas, con permisos efectivos personalizables por usuario, protección CSRF y sesiones seguras.
- Documentos privados PDF/JPG/PNG/WebP de hasta 10 MB.
- Enlaces documentales externos preservados junto con archivos internos y asociados a vehículos o personal.
- Código interno inmutable generado por unidad; placas, VIN y número económico pueden completarse posteriormente.
- Licencias con vencimiento, permanentes o pendientes de validación.
- Historial de cuadrillas, rotulación y checklist de equipamiento.
- Migración específica de la Base Parque Vehicular en XLSX/XLSB mediante borradores, resolución de incidencias y confirmación atómica.
- Reportes filtrables en pantalla, XLSX y PDF.

## Usuarios, roles y permisos individuales

En modo API, abre **Administración → Usuarios y permisos** y selecciona **Nuevo usuario** o el botón de edición de una cuenta existente.

1. Elige **Administrador**, **Captura** o **Consulta**. El sistema importa inmediatamente la plantilla predeterminada de ese rol.
2. Activa o desactiva permisos individuales por módulo: consultar, crear/modificar y dar de baja. También existen permisos separados para dashboard, alertas, reportes, exportaciones, importaciones, auditoría y administración de usuarios.
3. Guarda la cuenta. Sólo se almacenan las diferencias respecto de la plantilla, por lo que el rol sigue siendo reconocible sin perder la personalización individual.

El botón **Restablecer rol** vuelve a importar la plantilla seleccionada. Cambiar de rol también reemplaza la selección actual por los valores predeterminados del nuevo rol. La API valida cada operación; ocultar un botón en la interfaz no es el único control. Un administrador no puede retirar su propio permiso de accesos, desactivar su propia cuenta ni eliminar al último responsable activo de usuarios.

Después de actualizar una instalación existente ejecuta `php bin/migrate.php` para crear la tabla de excepciones individuales. El primer administrador se crea o recupera con `php bin/create-admin.php` y recibe automáticamente todos los permisos de la plantilla Administrador.

## Migrar la base vehicular actual

1. Trabaja en modo API y crea un respaldo de la base y de `api/storage/`.
2. En Administración selecciona **Base actual**, confirma la fecha de corte y carga el XLSX, XLSB o CSV consolidado.
3. Revisa las filas bloqueadas y las advertencias. Las fórmulas de mantenimiento del libro se ignoran y se muestran como incidencias.
4. Valida el lote. Sólo un lote sin pendientes puede confirmarse.
5. Confirma una sola vez; todos los registros se aplican dentro de una transacción y el lote queda inmutable.

El Excel deja de ser fuente de actualización después de confirmar el lote.

Consulta [DEPLOYMENT.md](DEPLOYMENT.md) para desplegar en Hostinger.
