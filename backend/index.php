<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    fail('Method not allowed', 405);
}

header('Cache-Control: no-store');
json_response([
    'name' => 'TRIPTI Local Food Delivery API',
    'status' => 'available',
    'health' => '/health.php',
    'endpoints' => [
        'catalog' => '/catalog.php',
        'authentication' => '/auth/*.php',
        'foods' => '/foods.php',
        'restaurant' => '/restaurant.php',
        'orders' => '/orders.php',
        'admin' => '/admin.php',
    ],
]);
