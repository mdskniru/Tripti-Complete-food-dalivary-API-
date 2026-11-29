<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    fail('Method not allowed', 405);
}

$type = clean($_GET['type'] ?? '', 20);
$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if (!in_array($type, ['food', 'restaurant'], true) || !$id) {
    fail('A valid image type and id are required', 400);
}

$pdo = db();
if ($type === 'food') {
    $stmt = $pdo->prepare(
        "SELECT f.image FROM foods f
         INNER JOIN users u ON u.id = f.restaurant_id AND u.role = 'restaurant'
         LEFT JOIN restaurant r ON r.user_id = u.id
         WHERE f.id = ? AND COALESCE(r.status, 'approved') = 'approved' LIMIT 1"
    );
} else {
    $stmt = $pdo->prepare(
        "SELECT u.logo AS image FROM users u
         LEFT JOIN restaurant r ON r.user_id = u.id
         WHERE u.id = ? AND u.role = 'restaurant'
           AND COALESCE(r.status, 'approved') = 'approved' LIMIT 1"
    );
}
$stmt->execute([(int) $id]);
$dataUri = $stmt->fetchColumn();

if (!is_string($dataUri) || !preg_match('#^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$#i', $dataUri, $matches)) {
    http_response_code(404);
    header('Cache-Control: public, max-age=60');
    exit;
}

$binary = base64_decode($matches[2], true);
if ($binary === false || $binary === '') {
    http_response_code(404);
    header('Cache-Control: public, max-age=60');
    exit;
}

header('Content-Type: ' . strtolower($matches[1]));
header('Content-Length: ' . strlen($binary));
header('Cache-Control: public, max-age=300, stale-while-revalidate=3600');
header('X-Content-Type-Options: nosniff');
echo $binary;
