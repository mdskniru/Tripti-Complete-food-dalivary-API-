<?php
declare(strict_types=1);

require __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'PATCH' && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'PUT') {
    fail('Method not allowed', 405);
}

$user = require_user(['restaurant']);
if (($user['approval_status'] ?? 'approved') !== 'approved') {
    fail('Your restaurant must be approved before changing its availability', 403);
}
$data = body();

if (!array_key_exists('isOpen', $data)) {
    fail('isOpen is required');
}

$isOpen = (bool) $data['isOpen'];
$stmt = db()->prepare('UPDATE users SET is_open = ? WHERE id = ?');
$stmt->execute([$isOpen ? 1 : 0, (int) $user['id']]);

$restStmt = db()->prepare('UPDATE restaurant SET is_open = ? WHERE Restaurant_Id = ?');
$restStmt->execute([$isOpen ? 1 : 0, (int) $user['id']]);

json_response(['isOpen' => $isOpen]);
