<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

$admin = require_user(['admin']);
$pdo = db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $restaurants = $pdo->query(
        "SELECT Restaurant_Id AS id, Restaurant_Name AS business_name, Restaurant_Owner AS name,
                Restaurant_Email AS email, Restaurant_Phone AS phone, Restaurant_Address AS address,
                status, created_at AS created_at
         FROM restaurant WHERE status = 'pending' ORDER BY created_at ASC"
    )->fetchAll();
    $riders = $pdo->query(
        "SELECT Rider_Id AS id, Rider_Name AS name, Rider_Email AS email, Rider_Phone AS phone,
                vehicle_type, status, created_at AS created_at
         FROM rider WHERE status = 'pending' ORDER BY created_at ASC"
    )->fetchAll();
    $totalFoods = (int) $pdo->query('SELECT COUNT(*) FROM foods')->fetchColumn();
    $totalRestaurants = (int) $pdo->query('SELECT COUNT(*) FROM restaurant')->fetchColumn();
    $totalRiders = (int) $pdo->query('SELECT COUNT(*) FROM rider')->fetchColumn();

    json_response([
        'restaurants' => $restaurants,
        'riders' => $riders,
        'pendingRestaurants' => count($restaurants),
        'pendingRiders' => count($riders),
        'totalFoods' => $totalFoods,
        'totalRestaurants' => $totalRestaurants,
        'totalRiders' => $totalRiders,
    ]);
}

if ($method === 'PATCH' || $method === 'PUT') {
    $data = body();
    $type = clean($data['type'] ?? '', 20);
    $id = clean($data['id'] ?? '', 50);
    $status = clean($data['status'] ?? '', 20);

    if (!in_array($type, ['restaurant', 'rider'], true) || $id === '') {
        fail('A valid request type and id are required');
    }
    if (!in_array($status, ['approved', 'rejected'], true)) {
        fail('Choose approve or reject');
    }

    $table = $type === 'restaurant' ? 'restaurant' : 'rider';
    $idColumn = $type === 'restaurant' ? 'Restaurant_Id' : 'Rider_Id';
    $stmt = $pdo->prepare("UPDATE {$table} SET status = ? WHERE {$idColumn} = ? AND status = 'pending'");
    $stmt->execute([$status, $id]);
    if ($stmt->rowCount() === 0) {
        fail('This request is no longer pending', 409);
    }

    if ($type === 'restaurant' && $status === 'rejected') {
        $pdo->prepare('UPDATE users SET is_open = 0 WHERE custom_id = ? AND role = \'restaurant\'')->execute([$id]);
    }

    json_response(['type' => $type, 'id' => $id, 'status' => $status]);
}

fail('Method not allowed', 405);
