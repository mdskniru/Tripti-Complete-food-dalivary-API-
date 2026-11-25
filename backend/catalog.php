<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    fail('Method not allowed', 405);
}

$pdo = db();

$restaurants = $pdo->query(
    "SELECT u.id, u.custom_id, u.restaurant_name, u.logo, u.phone, u.address, u.is_open
     FROM users u LEFT JOIN restaurant r ON r.user_id = u.id
     WHERE u.role = 'restaurant' AND COALESCE(r.status, 'approved') = 'approved' ORDER BY u.restaurant_name"
)->fetchAll();

$foods = $pdo->query(
    "SELECT f.*, u.restaurant_name, u.is_open
     FROM foods f
     LEFT JOIN users u ON u.id = f.restaurant_id
     LEFT JOIN restaurant r ON r.user_id = u.id
     WHERE u.role = 'restaurant' AND COALESCE(r.status, 'approved') = 'approved'
     ORDER BY f.id"
)->fetchAll();

json_response([
    'restaurants' => array_map(static fn (array $row) => [
        'id' => !empty($row['custom_id']) ? (string) $row['custom_id'] : (int) $row['id'],
        'userId' => (int) $row['id'],
        'name' => $row['restaurant_name'],
        'logo' => $row['logo'],
        'phone' => $row['phone'],
        'address' => $row['address'],
        'isOpen' => (bool) $row['is_open'],
    ], $restaurants),
    'foods' => array_map(static fn (array $row) => [
        'id' => (int) $row['id'],
        'restaurantId' => (string) $row['restaurant_id'],
        'restaurantName' => $row['restaurant_name'] ?? '',
        'isOpen' => (bool) ($row['is_open'] ?? false),
        'name' => $row['name'],
        'description' => $row['description'],
        'price' => (float) $row['price'],
        'category' => $row['category'],
        'image' => $row['image'],
        'available' => (bool) $row['available'],
        'stockQuantity' => $row['stock_quantity'] !== null ? (int) $row['stock_quantity'] : null,
    ], $foods),
]);
