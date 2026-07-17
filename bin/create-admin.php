<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/api/bootstrap.php';

$name = trim($argv[1] ?? '');
$email = strtolower(trim($argv[2] ?? ''));
if ($name === '') { fwrite(STDOUT, 'Nombre del administrador: '); $name = trim((string) fgets(STDIN)); }
if ($email === '') { fwrite(STDOUT, 'Correo electrónico: '); $email = strtolower(trim((string) fgets(STDIN))); }
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { fwrite(STDERR, "El correo no es válido.\n"); exit(1); }

fwrite(STDOUT, 'Contraseña (mínimo 12 caracteres): ');
if (function_exists('shell_exec')) shell_exec('stty -echo');
$password = rtrim((string) fgets(STDIN));
if (function_exists('shell_exec')) shell_exec('stty echo');
fwrite(STDOUT, "\n");
if (strlen($password) < 12) { fwrite(STDERR, "La contraseña debe tener al menos 12 caracteres.\n"); exit(1); }

try {
    $statement = db()->prepare('INSERT INTO users (name,email,password_hash,role,active) VALUES (?,?,?,\'admin\',1) ON DUPLICATE KEY UPDATE name=VALUES(name),password_hash=VALUES(password_hash),role=\'admin\',active=1,deleted_at=NULL');
    $statement->execute([$name, $email, password_hash($password, PASSWORD_ARGON2ID)]);
    fwrite(STDOUT, "Administrador creado o actualizado: {$email}\n");
} catch (Throwable $error) {
    fwrite(STDERR, "Error: {$error->getMessage()}\n");
    exit(1);
}
