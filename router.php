<?php
declare(strict_types=1);

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$file = __DIR__ . $path;

if (str_starts_with($path, '/api')) {
    require __DIR__ . '/api/index.php';
    return true;
}

if ($path !== '/' && is_file($file)) return false;

$distFile = __DIR__ . '/dist' . $path;
if ($path !== '/' && is_file($distFile)) {
    $types = ['css'=>'text/css','js'=>'application/javascript','svg'=>'image/svg+xml','png'=>'image/png','jpg'=>'image/jpeg','webp'=>'image/webp'];
    $extension = pathinfo($distFile, PATHINFO_EXTENSION);
    if (isset($types[$extension])) header('Content-Type: ' . $types[$extension]);
    readfile($distFile);
    return true;
}

$index = is_file(__DIR__ . '/dist/index.html') ? __DIR__ . '/dist/index.html' : __DIR__ . '/index.html';
header('Content-Type: text/html; charset=utf-8');
readfile($index);
return true;
