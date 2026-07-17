<?php
declare(strict_types=1);

date_default_timezone_set('America/Mexico_City');

$configFile = __DIR__ . '/config.php';
$config = is_file($configFile) ? require $configFile : [
    'app_env' => getenv('APP_ENV') ?: 'development',
    'app_url' => getenv('APP_URL') ?: 'http://localhost:8080',
    'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
    'db_port' => (int) (getenv('DB_PORT') ?: 3306),
    'db_socket' => getenv('DB_SOCKET') ?: '',
    'db_name' => getenv('DB_NAME') ?: 'masterkpis',
    'db_user' => getenv('DB_USER') ?: 'root',
    'db_password' => getenv('DB_PASSWORD') ?: '',
    'storage_path' => getenv('STORAGE_PATH') ?: __DIR__ . '/storage',
    'session_name' => getenv('SESSION_NAME') ?: 'masterkpis_session',
];

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header("Permissions-Policy: geolocation=(), microphone=(), camera=()");

$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($config['app_env'] === 'production');
session_name((string) $config['session_name']);
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $secure,
    'httponly' => true,
    'samesite' => 'Lax',
]);
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

function config(string $key, mixed $default = null): mixed
{
    global $config;
    return $config[$key] ?? $default;
}

function db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) return $pdo;
    $dsn = config('db_socket')
        ? sprintf('mysql:unix_socket=%s;dbname=%s;charset=utf8mb4', config('db_socket'), config('db_name'))
        : sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', config('db_host'), config('db_port'), config('db_name'));
    $pdo = new PDO($dsn, (string) config('db_user'), (string) config('db_password'), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function respond(mixed $data = null, int $status = 200): never
{
    http_response_code($status);
    if ($status !== 204) echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function api_error(string $message, int $status = 400, string $code = 'invalid_request', array $fields = []): never
{
    respond(['error' => ['code' => $code, 'message' => $message, 'fields' => (object) $fields]], $status);
}

function input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) api_error('El cuerpo de la solicitud no contiene JSON válido.');
    return $decoded;
}

function current_user(): ?array
{
    if (empty($_SESSION['user_id'])) return null;
    $statement = db()->prepare('SELECT id, name, email, role, active FROM users WHERE id = ? AND active = 1 AND deleted_at IS NULL');
    $statement->execute([(int) $_SESSION['user_id']]);
    $user = $statement->fetch();
    if (!$user) { session_unset(); return null; }
    return safe_user($user);
}

function safe_user(array $row): array
{
    $id = (int) $row['id'];
    return ['id' => $id, 'name' => $row['name'], 'email' => $row['email'], 'role' => $row['role'], 'active' => (bool) $row['active'], 'permissions' => effective_permissions($id, (string) $row['role'])];
}

function permission_groups(): array
{
    $groups = [[
        'key' => 'system', 'label' => 'Sistema y análisis', 'permissions' => [
            ['key'=>'dashboard.view','label'=>'Ver dashboard','defaults'=>['capture','viewer']],
            ['key'=>'alerts.view','label'=>'Ver alertas','defaults'=>['capture','viewer']],
            ['key'=>'reports.view','label'=>'Ver reportes','defaults'=>['capture','viewer']],
            ['key'=>'reports.export','label'=>'Exportar Excel y PDF','defaults'=>['capture','viewer']],
            ['key'=>'imports.regular','label'=>'Importar plantillas por módulo','defaults'=>[]],
            ['key'=>'imports.legacy','label'=>'Migrar la base vehicular completa','defaults'=>[]],
            ['key'=>'audit.view','label'=>'Consultar auditoría','defaults'=>[]],
            ['key'=>'users.manage','label'=>'Administrar usuarios y permisos','defaults'=>[]],
        ],
    ]];
    $modules = [
        'vehicles'=>'Vehículos','operators'=>'Personal','crews'=>'Cuadrillas','assignments'=>'Asignaciones',
        'maintenance'=>'Mantenimientos','fuel'=>'Combustible','tires'=>'Llantas','insurance'=>'Seguros',
        'compliance'=>'Verificaciones','expenses'=>'Gastos','documents'=>'Expediente digital',
        'branding'=>'Rotulación','equipment'=>'Equipamiento',
    ];
    foreach ($modules as $key => $label) $groups[] = [
        'key' => $key, 'label' => $label, 'permissions' => [
            ['key'=>$key.'.view','label'=>'Consultar','defaults'=>['capture','viewer']],
            ['key'=>$key.'.write','label'=>'Crear y modificar','defaults'=>['capture']],
            ['key'=>$key.'.deactivate','label'=>'Dar de baja','defaults'=>[]],
        ],
    ];
    return $groups;
}

function permission_catalog(): array
{
    $catalog = [];
    foreach (permission_groups() as $group) foreach ($group['permissions'] as $permission) $catalog[$permission['key']] = $permission;
    return $catalog;
}

function role_default_permissions(string $role): array
{
    $catalog = permission_catalog();
    if ($role === 'admin') return array_keys($catalog);
    return array_keys(array_filter($catalog, static fn(array $permission): bool => in_array($role, $permission['defaults'], true)));
}

function effective_permissions(int $userId, string $role): array
{
    $allowed = array_fill_keys(role_default_permissions($role), true);
    $statement = db()->prepare('SELECT permission_key,allowed FROM user_permission_overrides WHERE user_id=?');
    $statement->execute([$userId]);
    foreach ($statement->fetchAll() as $override) {
        if (!isset(permission_catalog()[$override['permission_key']])) continue;
        if ((bool) $override['allowed']) $allowed[$override['permission_key']] = true;
        else unset($allowed[$override['permission_key']]);
    }
    $ordered = [];
    foreach (array_keys(permission_catalog()) as $key) if (!empty($allowed[$key])) $ordered[] = $key;
    return $ordered;
}

function permission_catalog_payload(): array
{
    $groups = array_map(static fn(array $group): array => ['key'=>$group['key'],'label'=>$group['label'],'permissions'=>array_map(static fn(array $permission): array => ['key'=>$permission['key'],'label'=>$permission['label']],$group['permissions'])], permission_groups());
    return ['groups'=>$groups,'roleDefaults'=>['admin'=>role_default_permissions('admin'),'capture'=>role_default_permissions('capture'),'viewer'=>role_default_permissions('viewer')]];
}

function has_permission(array $user, string $permission): bool
{
    return in_array($permission, $user['permissions'] ?? [], true);
}

function require_permission(array $user, string $permission): void
{
    if (!has_permission($user, $permission)) api_error('No tienes el permiso necesario para realizar esta acción.', 403, 'forbidden');
}

function replace_permission_overrides(int $userId, string $role, array $selected): void
{
    $catalog = permission_catalog();
    $selected = array_values(array_unique(array_map('strval', $selected)));
    foreach ($selected as $key) if (!isset($catalog[$key])) api_error('La selección contiene un permiso no válido.', 422, 'validation_failed');
    $defaults = array_fill_keys(role_default_permissions($role), true);
    $chosen = array_fill_keys($selected, true);
    db()->prepare('DELETE FROM user_permission_overrides WHERE user_id=?')->execute([$userId]);
    $insert = db()->prepare('INSERT INTO user_permission_overrides (user_id,permission_key,allowed) VALUES (?,?,?)');
    foreach (array_keys($catalog) as $key) {
        $default = isset($defaults[$key]); $allowed = isset($chosen[$key]);
        if ($default !== $allowed) $insert->execute([$userId,$key,$allowed ? 1 : 0]);
    }
}

function users_with_permission(string $permission): int
{
    $rows = db()->query('SELECT id,role FROM users WHERE active=1 AND deleted_at IS NULL')->fetchAll();
    return count(array_filter($rows, static fn(array $row): bool => in_array($permission, effective_permissions((int)$row['id'], (string)$row['role']), true)));
}

function resource_permission_base(string $resource): string
{
    return $resource === 'crewMemberships' ? 'crews' : $resource;
}

function require_user(?string $role = null): array
{
    $user = current_user();
    if (!$user) api_error('Tu sesión expiró. Inicia sesión nuevamente.', 401, 'unauthenticated');
    if ($role === 'admin' && $user['role'] !== 'admin') api_error('No tienes permisos para realizar esta acción.', 403, 'forbidden');
    if ($role === 'write' && $user['role'] === 'viewer') api_error('Tu perfil es de consulta y no puede modificar información.', 403, 'forbidden');
    return $user;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return (string) $_SESSION['csrf'];
}

function require_csrf(): void
{
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if ($provided === '' || !hash_equals(csrf_token(), $provided)) api_error('La verificación de seguridad expiró. Actualiza la página.', 419, 'csrf_failed');
}

function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

function resources(): array
{
    return [
        'vehicles' => ['table' => 'vehicles', 'required' => ['vehicleType','project','city','status'], 'numeric' => ['year','expectedEfficiency','odometer','maintenanceIntervalMonths','maintenanceIntervalKm'], 'bool' => ['gpsInstalled'], 'search' => ['asset_code','economic_number','plates','vin','brand','model','project','responsible'], 'fields' => ['assetCode','economicNumber','plates','vin','vehicleType','plateState','sticker','brand','model','year','color','engine','serial','fuelType','expectedEfficiency','company','project','city','state','responsible','status','odometer','gpsInstalled','gpsProvider','gpsDeviceId','gpsUrl','observations','maintenanceIntervalMonths','maintenanceIntervalKm','validationStatus']],
        'operators' => ['table' => 'operators', 'required' => ['name','role','position','project','status','licenseValidityType'], 'search' => ['name','role','position','project','phone','license_number'], 'fields' => ['name','role','position','project','phone','licenseNumber','licenseExpiry','licenseValidityType','status']],
        'crews' => ['table' => 'crews', 'required' => ['number','project','status'], 'numeric' => ['leaderId','coordinatorId'], 'search' => ['number','concept','project','zone'], 'fields' => ['number','concept','project','zone','leaderId','coordinatorId','status']],
        'crewMemberships' => ['table' => 'crew_memberships', 'required' => ['crewId','operatorId','role','startDate'], 'numeric' => ['crewId','operatorId'], 'bool' => ['baseline'], 'search' => ['role','observations'], 'fields' => ['crewId','operatorId','role','startDate','endDate','baseline','observations']],
        'assignments' => ['table' => 'assignments', 'required' => ['vehicleId','operatorId','project','deliveryDate'], 'numeric' => ['vehicleId','operatorId','crewId'], 'bool' => ['baseline'], 'search' => ['project','observations'], 'fields' => ['vehicleId','operatorId','crewId','project','deliveryDate','returnDate','observations','baseline']],
        'branding' => ['table' => 'branding_jobs', 'required' => ['vehicleId','status'], 'numeric' => ['vehicleId','crewId'], 'bool' => ['baseline'], 'search' => ['zone','missing_parts','responsible','status','notes'], 'fields' => ['vehicleId','crewId','scheduledDate','zone','missingParts','responsible','status','baseline','notes']],
        'equipment' => ['table' => 'equipment_checks', 'required' => ['vehicleId','inspectionDate','item','status'], 'numeric' => ['vehicleId'], 'bool' => ['baseline'], 'search' => ['item','status','responsible','notes'], 'fields' => ['vehicleId','inspectionDate','item','status','commitmentDate','responsible','baseline','notes']],
        'maintenance' => ['table' => 'maintenance', 'required' => ['vehicleId','type','serviceDate','mileage','nextMileage','cost'], 'numeric' => ['vehicleId','mileage','nextMileage','cost'], 'search' => ['type','workshop','invoice','responsible','notes'], 'fields' => ['vehicleId','type','serviceDate','mileage','nextDate','nextMileage','workshop','invoice','cost','responsible','notes']],
        'fuel' => ['table' => 'fuel_loads', 'required' => ['vehicleId','date','liters','amount','station','odometer'], 'numeric' => ['vehicleId','liters','amount','odometer','distance','efficiency'], 'search' => ['station'], 'fields' => ['vehicleId','date','liters','amount','station','odometer','distance','efficiency']],
        'tires' => ['table' => 'tires', 'required' => ['vehicleId','brand','position','installationDate','installationMileage','usefulLifeKm','nextChangeDate','status'], 'numeric' => ['vehicleId','installationMileage','usefulLifeKm'], 'search' => ['brand','position'], 'fields' => ['vehicleId','brand','position','installationDate','installationMileage','usefulLifeKm','nextChangeDate','status']],
        'insurance' => ['table' => 'insurance_policies', 'required' => ['vehicleId','insurer','policy','expiryDate'], 'numeric' => ['vehicleId','deductible','premium'], 'search' => ['insurer','policy','coverage'], 'fields' => ['vehicleId','insurer','policy','coverage','deductible','startDate','expiryDate','premium']],
        'compliance' => ['table' => 'compliance_records', 'required' => ['vehicleId','type','expiryDate','status'], 'numeric' => ['vehicleId','cost'], 'search' => ['type','folio','status'], 'fields' => ['vehicleId','type','folio','issueDate','expiryDate','cost','status']],
        'expenses' => ['table' => 'expenses', 'required' => ['vehicleId','date','project','category','supplier','description','amount'], 'numeric' => ['vehicleId','amount','sourceId'], 'search' => ['project','category','supplier','description','invoice'], 'fields' => ['vehicleId','date','project','category','supplier','description','amount','invoice','sourceType','sourceId']],
        'documents' => ['table' => 'vehicle_documents', 'numeric' => ['vehicleId','ownerId','size','supersedesId'], 'search' => ['category','name','external_url'], 'fields' => ['vehicleId','ownerType','ownerId','category','name','mime','size','sourceType','externalUrl','accessStatus','supersedesId']],
    ];
}

function snake(string $value): string
{
    return strtolower((string) preg_replace('/(?<!^)[A-Z]/', '_$0', $value));
}

function camel(string $value): string
{
    return lcfirst(str_replace(' ', '', ucwords(str_replace('_', ' ', $value))));
}

function normalize_row(string $resource, array $row): array
{
    $definition = resources()[$resource] ?? [];
    $numeric = $definition['numeric'] ?? [];
    $bool = $definition['bool'] ?? [];
    $result = [];
    foreach ($row as $key => $value) {
        if ($resource === 'audit' && $key === 'user_name') $target = 'user';
        elseif ($resource === 'audit' && in_array($key, ['before_data','after_data','user_id','ip_address'], true)) continue;
        elseif ($resource === 'documents' && in_array($key, ['storage_name','uploaded_by'], true)) continue;
        else $target = camel($key);
        if (in_array($target, $numeric, true) || in_array($target, ['id','entityId','sourceId'], true)) {
            $result[$target] = $value === null ? null : (str_contains((string) $value, '.') ? (float) $value : (int) $value);
        } elseif (in_array($target, $bool, true)) $result[$target] = (bool) $value;
        else $result[$target] = $value;
    }
    if ($resource === 'vehicles') foreach (['economicNumber','plates','vin'] as $field) $result[$field] = (string) ($result[$field] ?? '');
    if ($resource === 'operators') { $result['licenseNumber'] = (string) ($result['licenseNumber'] ?? ''); $result['licenseExpiry'] = (string) ($result['licenseExpiry'] ?? ''); }
    if ($resource === 'documents' && isset($result['id'])) { $result['vehicleId'] = (int) ($result['vehicleId'] ?? 0); $result['url'] = ($result['sourceType'] ?? '') === 'external' ? (string) ($result['externalUrl'] ?? '') : '/api/documents/' . $result['id'] . '/download'; }
    return $result;
}

function get_record(string $resource, int $id, bool $includeDeleted = false): ?array
{
    $definition = resources()[$resource] ?? null;
    if (!$definition) return null;
    $statement = db()->prepare('SELECT * FROM ' . $definition['table'] . ' WHERE id = ?' . ($includeDeleted ? '' : ' AND deleted_at IS NULL'));
    $statement->execute([$id]);
    $row = $statement->fetch();
    return $row ?: null;
}

function all_records(string $resource, int $limit = 20000): array
{
    $definition = resources()[$resource];
    $statement = db()->query('SELECT * FROM ' . $definition['table'] . ' WHERE deleted_at IS NULL ORDER BY id DESC LIMIT ' . $limit);
    return array_map(fn(array $row) => normalize_row($resource, $row), $statement->fetchAll());
}

function clean_payload(string $resource, array $payload, bool $partial = false, bool $throw = false): array
{
    $definition = resources()[$resource] ?? null;
    $reject = static function (string $message, array $fields = []) use ($throw): never {
        if ($throw) throw new DomainException($message . ($fields ? ' ' . json_encode($fields, JSON_UNESCAPED_UNICODE) : ''));
        api_error($message, 422, 'validation_failed', $fields);
    };
    if (!$definition) {
        if ($throw) throw new DomainException('Módulo no válido.');
        api_error('Módulo no válido.', 404, 'not_found');
    }
    $clean = [];
    $errors = [];
    foreach ($definition['fields'] as $field) {
        if (!array_key_exists($field, $payload)) continue;
        $value = $payload[$field];
        if (in_array($field, $definition['numeric'] ?? [], true)) {
            if ($value === '' || $value === null) $value = null;
            elseif (!is_numeric($value)) { $errors[$field] = 'Debe ser un número válido.'; $value = null; }
            else { $value = (float) $value; if ($value < 0) $errors[$field] = 'No puede ser negativo.'; }
        }
        if (in_array($field, $definition['bool'] ?? [], true)) $value = $value ? 1 : 0;
        if (is_string($value)) $value = trim($value);
        if ($resource === 'vehicles' && in_array($field, ['economicNumber','plates','vin'], true) && $value === '') $value = null;
        if ($resource === 'operators' && $field === 'licenseNumber' && $value === '') $value = null;
        $clean[snake($field)] = $value === '' && str_ends_with($field, 'Date') ? null : $value;
    }
    if (!$partial) foreach ($definition['required'] ?? [] as $field) {
        $column = snake($field);
        if (!array_key_exists($column, $clean) || $clean[$column] === '' || $clean[$column] === null) $errors[$field] = 'Este campo es obligatorio.';
    }
    if ($errors) $reject('Revisa los campos obligatorios.', $errors);
    if ($resource === 'assignments' && !empty($clean['return_date']) && !empty($clean['delivery_date']) && $clean['return_date'] < $clean['delivery_date']) $reject('La devolución no puede ser anterior a la entrega.', ['returnDate' => 'Fecha inválida.']);
    if ($resource === 'crewMemberships' && !empty($clean['end_date']) && !empty($clean['start_date']) && $clean['end_date'] < $clean['start_date']) $reject('La fecha final no puede ser anterior al inicio.', ['endDate' => 'Fecha inválida.']);
    if ($resource === 'operators' && ($clean['license_validity_type'] ?? '') === 'fixed' && empty($clean['license_expiry'])) $reject('Captura el vencimiento de la licencia o selecciona permanente/desconocida.', ['licenseExpiry' => 'Fecha requerida.']);
    if ($resource === 'operators' && ($clean['license_validity_type'] ?? '') !== 'fixed') $clean['license_expiry'] = null;
    if ($resource === 'expenses') { $clean['source_type'] = 'manual'; $clean['source_id'] = null; }
    return $clean;
}

function audit(array $user, string $action, string $entity, ?int $entityId, string $details, ?array $before = null, ?array $after = null): void
{
    $statement = db()->prepare('INSERT INTO audit_log (user_id,user_name,action,entity,entity_id,details,before_data,after_data,ip_address) VALUES (?,?,?,?,?,?,?,?,?)');
    $statement->execute([$user['id'], $user['name'], $action, $entity, $entityId, $details, $before ? json_encode($before, JSON_UNESCAPED_UNICODE) : null, $after ? json_encode($after, JSON_UNESCAPED_UNICODE) : null, client_ip()]);
}

function prepare_fuel(array &$clean, ?int $id = null): void
{
    if (empty($clean['vehicle_id']) || empty($clean['date']) || empty($clean['odometer'])) return;
    $sql = 'SELECT odometer FROM fuel_loads WHERE vehicle_id = ? AND deleted_at IS NULL';
    $params = [(int) $clean['vehicle_id']];
    if ($id) { $sql .= ' AND id <> ?'; $params[] = $id; }
    $sql .= ' AND (date < ? OR (date = ? AND odometer < ?)) ORDER BY date DESC, odometer DESC LIMIT 1';
    array_push($params, $clean['date'], $clean['date'], (int) $clean['odometer']);
    $statement = db()->prepare($sql); $statement->execute($params);
    $previous = $statement->fetchColumn();
    if ($previous !== false && (int) $clean['odometer'] <= (int) $previous) api_error('El odómetro debe ser mayor a la lectura anterior.', 422, 'validation_failed', ['odometer' => 'Lectura regresiva.']);
    $distance = $previous === false ? 0 : (int) $clean['odometer'] - (int) $previous;
    $clean['distance'] = $distance;
    $clean['efficiency'] = $distance > 0 && (float) ($clean['liters'] ?? 0) > 0 ? round($distance / (float) $clean['liters'], 2) : null;
}

function sync_expense(string $resource, int $sourceId): void
{
    if (!in_array($resource, ['maintenance','fuel'], true)) return;
    $source = get_record($resource, $sourceId);
    if (!$source) return;
    $vehicle = get_record('vehicles', (int) $source['vehicle_id']);
    if (!$vehicle) return;
    if ($resource === 'maintenance') {
        $values = [$source['vehicle_id'],$source['service_date'],$vehicle['project'],'Mantenimiento',$source['workshop'],$source['type'],$source['cost'],$source['invoice'],'maintenance',$sourceId];
    } else {
        $values = [$source['vehicle_id'],$source['date'],$vehicle['project'],'Combustible',$source['station'],'Carga de ' . $source['liters'] . ' L',$source['amount'],'','fuel',$sourceId];
    }
    $sql = 'INSERT INTO expenses (vehicle_id,date,project,category,supplier,description,amount,invoice,source_type,source_id) VALUES (?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE vehicle_id=VALUES(vehicle_id),date=VALUES(date),project=VALUES(project),category=VALUES(category),supplier=VALUES(supplier),description=VALUES(description),amount=VALUES(amount),invoice=VALUES(invoice),deleted_at=NULL';
    db()->prepare($sql)->execute($values);
}

function update_vehicle_odometer(int $vehicleId, int $odometer): void
{
    db()->prepare('UPDATE vehicles SET odometer = GREATEST(odometer, ?) WHERE id = ?')->execute([$odometer, $vehicleId]);
}

function assign_asset_code(int $vehicleId): string
{
    $code = 'VP-' . str_pad((string) $vehicleId, 6, '0', STR_PAD_LEFT);
    db()->prepare('UPDATE vehicles SET asset_code = ? WHERE id = ? AND (asset_code IS NULL OR asset_code = ?)')->execute([$code, $vehicleId, '']);
    return $code;
}

function recalculate_vehicle_fuel(int $vehicleId): void
{
    $statement = db()->prepare('SELECT id,odometer,liters FROM fuel_loads WHERE vehicle_id=? AND deleted_at IS NULL ORDER BY date,id');
    $statement->execute([$vehicleId]);
    $previous = null;
    foreach ($statement->fetchAll() as $row) {
        $distance = $previous === null ? 0 : max(0, (int) $row['odometer'] - $previous);
        $efficiency = $distance > 0 && (float) $row['liters'] > 0 ? round($distance / (float) $row['liters'], 2) : null;
        db()->prepare('UPDATE fuel_loads SET distance=?,efficiency=? WHERE id=?')->execute([$distance,$efficiency,$row['id']]);
        $previous = (int) $row['odometer'];
    }
}

function import_batch_payload(int $batchId): array
{
    $statement = db()->prepare('SELECT * FROM import_batches WHERE id=? AND deleted_at IS NULL');
    $statement->execute([$batchId]);
    $batch = $statement->fetch();
    if (!$batch) api_error('Lote de migración no encontrado.', 404, 'not_found');
    $rows = db()->prepare('SELECT * FROM import_rows WHERE batch_id=? ORDER BY id');
    $rows->execute([$batchId]);
    $normalized = array_map(function (array $row): array {
        return [
            'id' => (int) $row['id'], 'key' => $row['candidate_key'], 'kind' => $row['kind'],
            'sourceSheet' => $row['source_sheet'], 'sourceRow' => (int) $row['source_row'],
            'data' => json_decode($row['data_json'], true) ?: [], 'issues' => json_decode($row['issues_json'], true) ?: [],
            'status' => $row['status'], 'resolutionNote' => $row['resolution_note'],
        ];
    }, $rows->fetchAll());
    $counts = [];
    foreach ($normalized as $row) $counts[$row['status']] = ($counts[$row['status']] ?? 0) + 1;
    return [
        'id' => (int) $batch['id'], 'kind' => $batch['kind'], 'fileName' => $batch['file_name'],
        'snapshotDate' => $batch['snapshot_date'], 'status' => $batch['status'],
        'summary' => json_decode($batch['summary_json'], true) ?: [], 'counts' => $counts,
        'createdAt' => $batch['created_at'], 'committedAt' => $batch['committed_at'], 'rows' => $normalized,
    ];
}

function validate_vehicle_park_batch(int $batchId): array
{
    $batch = import_batch_payload($batchId);
    if ($batch['status'] === 'committed') api_error('El lote ya fue confirmado.', 422, 'batch_locked');
    $activeKeys = [];
    foreach ($batch['rows'] as $row) {
        if ($row['status'] !== 'discarded') $activeKeys[$row['kind']][$row['key']] = true;
    }
    $hasErrors = false;
    $pdo = db();
    $update = $pdo->prepare('UPDATE import_rows SET issues_json=?,status=? WHERE id=?');
    foreach ($batch['rows'] as $row) {
        if ($row['status'] === 'discarded') continue;
        $data = $row['data'];
        $messages = [];
        $requireKey = static function (string $kind, string $field, string $label, bool $optional = false) use (&$messages, $activeKeys, $data): void {
            $key = (string) ($data[$field] ?? '');
            if ($optional && $key === '') return;
            if ($key === '' || empty($activeKeys[$kind][$key])) $messages[] = 'No se encontró la relación ' . $label . '.';
        };
        $resource = null;
        if ($row['kind'] === 'person') $resource = 'operators';
        elseif ($row['kind'] === 'vehicle') { $resource = 'vehicles'; $data['validationStatus'] = 'validated'; }
        elseif ($row['kind'] === 'crew') {
            $resource = 'crews';
            $requireKey('person', 'leaderKey', 'con el líder', true);
            $requireKey('person', 'coordinatorKey', 'con el coordinador', true);
            $data['leaderId'] = !empty($data['leaderKey']) ? 1 : null;
            $data['coordinatorId'] = !empty($data['coordinatorKey']) ? 1 : null;
        } elseif ($row['kind'] === 'crewMembership') {
            $resource = 'crewMemberships';
            $requireKey('crew', 'crewKey', 'con la cuadrilla');
            $requireKey('person', 'personKey', 'con la persona');
            $data['crewId'] = 1; $data['operatorId'] = 1;
        } elseif ($row['kind'] === 'assignment') {
            $resource = 'assignments';
            $requireKey('vehicle', 'vehicleKey', 'con el vehículo');
            $requireKey('person', 'personKey', 'con la persona');
            $requireKey('crew', 'crewKey', 'con la cuadrilla', true);
            $data['vehicleId'] = 1; $data['operatorId'] = 1; $data['crewId'] = !empty($data['crewKey']) ? 1 : null;
        } elseif (in_array($row['kind'], ['maintenance','insurance','compliance','branding','equipment'], true)) {
            $resource = $row['kind'];
            $requireKey('vehicle', 'vehicleKey', 'con el vehículo');
            $data['vehicleId'] = 1;
            if ($row['kind'] === 'branding') { $requireKey('crew', 'crewKey', 'con la cuadrilla', true); $data['crewId'] = !empty($data['crewKey']) ? 1 : null; }
        } elseif ($row['kind'] === 'document') {
            $ownerType = (string) ($data['ownerType'] ?? 'vehicle');
            $ownerKind = $ownerType === 'person' ? 'person' : $ownerType;
            if (!in_array($ownerKind, ['person','vehicle','assignment','insurance','compliance','maintenance'], true)) $messages[] = 'El tipo de propietario documental no es válido.';
            else $requireKey($ownerKind, 'ownerKey', 'con el propietario del documento');
            $requireKey('vehicle', 'vehicleKey', 'con el vehículo del documento', true);
            if (!filter_var((string) ($data['externalUrl'] ?? ''), FILTER_VALIDATE_URL)) $messages[] = 'El enlace externo del documento no es válido.';
        } else $messages[] = 'El tipo de candidato no es compatible.';
        if ($resource) {
            try { clean_payload($resource, $data, false, true); }
            catch (DomainException $error) { $messages[] = $error->getMessage(); }
        }
        $issues = array_values(array_filter($row['issues'], static fn(array $issue): bool => ($issue['code'] ?? '') !== 'server_validation'));
        $status = $row['status'];
        if ($messages) {
            $hasErrors = true;
            $status = 'blocked';
            $issues[] = ['severity'=>'error','code'=>'server_validation','message'=>implode(' ', array_unique($messages))];
        }
        $update->execute([json_encode($issues, JSON_UNESCAPED_UNICODE), $status, $row['id']]);
    }
    $validated = import_batch_payload($batchId);
    $unresolved = array_filter($validated['rows'], static fn(array $row): bool => in_array($row['status'], ['warning','blocked'], true));
    $valid = !$hasErrors && !$unresolved;
    $pdo->prepare("UPDATE import_batches SET status=? WHERE id=?")->execute([$valid ? 'validated' : 'draft', $batchId]);
    return ['batch'=>import_batch_payload($batchId), 'valid'=>$valid];
}

function insert_import_record(string $resource, array $payload, bool $strict = false): int
{
    if ($resource === 'vehicles') unset($payload['assetCode']);
    $clean = clean_payload($resource, $payload, false, $strict);
    $columns = array_keys($clean);
    $statement = db()->prepare('INSERT INTO ' . resources()[$resource]['table'] . ' (`' . implode('`,`', $columns) . '`) VALUES (' . implode(',', array_fill(0, count($columns), '?')) . ')');
    $statement->execute(array_values($clean));
    $id = (int) db()->lastInsertId();
    if ($resource === 'vehicles') assign_asset_code($id);
    if (in_array($resource, ['maintenance','fuel'], true)) sync_expense($resource, $id);
    return $id;
}

function commit_vehicle_park_batch(int $batchId, array $user): array
{
    $batch = import_batch_payload($batchId);
    if ($batch['status'] === 'committed') api_error('El lote ya fue confirmado.', 422, 'batch_locked');
    if ($batch['status'] !== 'validated') api_error('Valida el lote antes de confirmarlo.', 422, 'batch_not_validated');
    $unresolved = array_filter($batch['rows'], fn(array $row): bool => in_array($row['status'], ['warning','blocked'], true));
    if ($unresolved) api_error('Resuelve o descarta todos los candidatos con advertencias y bloqueos antes de confirmar.', 422, 'unresolved_import');
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $maps = ['person'=>[],'vehicle'=>[],'crew'=>[],'crewMembership'=>[],'assignment'=>[],'maintenance'=>[],'insurance'=>[],'compliance'=>[],'branding'=>[],'equipment'=>[]];
        $order = ['person','vehicle','crew','crewMembership','assignment','maintenance','insurance','compliance','branding','equipment','document'];
        foreach ($order as $kind) {
            foreach ($batch['rows'] as $row) {
                if ($row['kind'] !== $kind || $row['status'] === 'discarded') continue;
                $data = $row['data'];
                if ($kind === 'person') $id = insert_import_record('operators', $data, true);
                elseif ($kind === 'vehicle') { $data['validationStatus'] = 'validated'; $id = insert_import_record('vehicles', $data, true); }
                elseif ($kind === 'crew') {
                    $data['leaderId'] = !empty($data['leaderKey']) ? ($maps['person'][$data['leaderKey']] ?? null) : null;
                    $data['coordinatorId'] = !empty($data['coordinatorKey']) ? ($maps['person'][$data['coordinatorKey']] ?? null) : null;
                    $id = insert_import_record('crews', $data, true);
                } elseif ($kind === 'crewMembership') {
                    $data['crewId'] = $maps['crew'][$data['crewKey']] ?? 0;
                    $data['operatorId'] = $maps['person'][$data['personKey']] ?? 0;
                    $id = insert_import_record('crewMemberships', $data, true);
                } elseif ($kind === 'assignment') {
                    $data['vehicleId'] = $maps['vehicle'][$data['vehicleKey']] ?? 0;
                    $data['operatorId'] = $maps['person'][$data['personKey']] ?? 0;
                    $data['crewId'] = !empty($data['crewKey']) ? ($maps['crew'][$data['crewKey']] ?? null) : null;
                    $id = insert_import_record('assignments', $data, true);
                } elseif (in_array($kind, ['maintenance','insurance','compliance','branding','equipment'], true)) {
                    $resource = $kind;
                    $data['vehicleId'] = $maps['vehicle'][$data['vehicleKey']] ?? 0;
                    if ($kind === 'branding') $data['crewId'] = !empty($data['crewKey']) ? ($maps['crew'][$data['crewKey']] ?? null) : null;
                    $id = insert_import_record($resource, $data, true);
                } else {
                    $ownerType = (string) ($data['ownerType'] ?? 'vehicle');
                    $ownerMap = $ownerType === 'person' ? 'person' : $ownerType;
                    $ownerId = $maps[$ownerMap][$data['ownerKey'] ?? ''] ?? null;
                    $vehicleId = !empty($data['vehicleKey']) ? ($maps['vehicle'][$data['vehicleKey']] ?? null) : null;
                    if (!$ownerId) throw new RuntimeException('No se pudo relacionar el documento ' . $row['key']);
                    $statement = $pdo->prepare("INSERT INTO vehicle_documents (vehicle_id,owner_type,owner_id,category,name,mime,size,uploaded_by,source_type,external_url,access_status) VALUES (?,?,?,?,?,'',0,?,'external',?,'unchecked')");
                    $statement->execute([$vehicleId,$ownerType,$ownerId,(string)($data['category']??'Otro'),(string)($data['name']??'Enlace legado'),$user['id'],(string)($data['externalUrl']??'')]);
                    $id = (int) $pdo->lastInsertId();
                }
                if ($kind !== 'document') $maps[$kind][$row['key']] = $id;
            }
        }
        $pdo->prepare("UPDATE import_rows SET status='committed' WHERE batch_id=? AND status<>'discarded'")->execute([$batchId]);
        $pdo->prepare("UPDATE import_batches SET status='committed',committed_at=NOW(),committed_by=? WHERE id=?")->execute([$user['id'],$batchId]);
        audit($user,'import','import_batches',$batchId,'Confirmó la migración única del parque vehicular');
        $pdo->commit();
        return import_batch_payload($batchId);
    } catch (Throwable $error) {
        $pdo->rollBack();
        error_log('[MasterKPIs legacy commit] ' . $error->getMessage());
        api_error('No se confirmó el lote; ningún registro fue aplicado. Revisa sus relaciones y campos obligatorios.', 422, 'import_failed');
    }
}
