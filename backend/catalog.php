<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    fail('Method not allowed', 405);
}

$limit = min(50, max(1, (int) ($_GET['limit'] ?? 20)));
$offset = max(0, (int) ($_GET['offset'] ?? 0));
$pdo = db();

$restaurants = $pdo->query(
    "SELECT u.id, u.custom_id, u.restaurant_name, u.phone, u.address, u.is_open,
            (u.logo IS NOT NULL AND u.logo <> '') AS has_logo
     FROM users u LEFT JOIN restaurant r ON r.user_id = u.id
     WHERE u.role = 'restaurant' AND COALESCE(r.status, 'approved') = 'approved'
     ORDER BY u.restaurant_name"
)->fetchAll();

$foodFilter = "FROM foods f
     LEFT JOIN users u ON u.id = f.restaurant_id
     LEFT JOIN restaurant r ON r.user_id = u.id
     WHERE u.role = 'restaurant' AND COALESCE(r.status, 'approved') = 'approved'";
$total = (int) $pdo->query("SELECT COUNT(*) {$foodFilter}")->fetchColumn();
$foodStmt = $pdo->prepare(
    "SELECT f.id, f.restaurant_id, f.name, f.description, f.price, f.category,
            f.available, f.stock_quantity, u.restaurant_name, u.is_open
     {$foodFilter}
     ORDER BY f.id LIMIT ? OFFSET ?"
);
$foodStmt->bindValue(1, $limit, PDO::PARAM_INT);
$foodStmt->bindValue(2, $offset, PDO::PARAM_INT);
$foodStmt->execute();
$foods = $foodStmt->fetchAll();

json_response([
    'restaurants' => array_map(static fn (array $row) => [
        'id' => !empty($row['custom_id']) ? (string) $row['custom_id'] : (int) $row['id'],
        'userId' => (int) $row['id'],
        'name' => $row['restaurant_name'],
        'logo' => (bool) $row['has_logo'] ? '/image.php?type=restaurant&id=' . (int) $row['id'] : null,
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
        'image' => '/image.php?type=food&id=' . (int) $row['id'],
        'available' => (bool) $row['available'],
        'stockQuantity' => $row['stock_quantity'] !== null ? (int) $row['stock_quantity'] : null,
    ], $foods),
    'pagination' => [
        'total' => $total,
        'limit' => $limit,
        'offset' => $offset,
        'hasMore' => $offset + count($foods) < $total,
    ],
]);
