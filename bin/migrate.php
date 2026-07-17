<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/api/bootstrap.php';

try {
    $sql = file_get_contents(dirname(__DIR__) . '/database/schema.sql');
    if ($sql === false) throw new RuntimeException('No se pudo leer database/schema.sql');
    $pdo = db();
    $pdo->exec($sql);
    $pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(190) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    $applied = array_flip($pdo->query('SELECT version FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN));
    $files = glob(dirname(__DIR__) . '/database/migrations/*.sql') ?: [];
    sort($files, SORT_STRING);
    foreach ($files as $file) {
        $version = basename($file, '.sql');
        if (isset($applied[$version])) continue;
        $migration = file_get_contents($file);
        if ($migration === false) throw new RuntimeException("No se pudo leer la migración {$version}");
        $pdo->exec($migration);
        $statement = $pdo->prepare('INSERT INTO schema_migrations (version) VALUES (?)');
        $statement->execute([$version]);
        fwrite(STDOUT, "Aplicada: {$version}\n");
    }
    $index = $pdo->prepare("SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'vehicles' AND index_name = 'uq_vehicles_asset_code'");
    $index->execute();
    if (!(int) $index->fetchColumn()) $pdo->exec('ALTER TABLE vehicles ADD UNIQUE KEY uq_vehicles_asset_code (asset_code)');
    $policyIndex = $pdo->prepare("SELECT non_unique FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'insurance_policies' AND index_name = 'uq_insurance_policy' LIMIT 1");
    $policyIndex->execute();
    if ($policyIndex->fetchColumn() !== false) $pdo->exec('ALTER TABLE insurance_policies DROP INDEX uq_insurance_policy');
    $replacement = $pdo->prepare("SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'insurance_policies' AND index_name = 'idx_insurance_policy'");
    $replacement->execute();
    if (!(int) $replacement->fetchColumn()) $pdo->exec('ALTER TABLE insurance_policies ADD KEY idx_insurance_policy (policy)');
    fwrite(STDOUT, "Esquema y migraciones actualizados correctamente.\n");
} catch (Throwable $error) {
    fwrite(STDERR, "Error: {$error->getMessage()}\n");
    exit(1);
}
