<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

header('Cache-Control: no-store');

try {
    db()->query('SELECT 1')->fetchColumn();
    json_response([
        'ok' => true,
        'backend' => 'ok',
        'database' => 'ok',
    ]);
} catch (Throwable $error) {
    error_log(sprintf('[Tripti health] Database check failed: %s in %s:%d', $error->getMessage(), $error->getFile(), $error->getLine()));
    json_response([
        'ok' => false,
        'backend' => 'ok',
        'database' => 'unavailable',
        'error' => 'Database connection failed. Check local DB_* settings and backend logs.',
    ], 503);
}
