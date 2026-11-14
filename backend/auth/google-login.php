<?php
declare(strict_types=1);

require dirname(__DIR__) . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('Method not allowed', 405);
}

$data = body();
$uid         = clean($data['uid'] ?? '', 128);
$email       = strtolower(clean($data['email'] ?? '', 190));
$displayName = clean($data['displayName'] ?? '', 120);
$photoURL    = clean($data['photoURL'] ?? '', 500);

if ($uid === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Invalid Google account data');
}
if ($displayName === '') {
    $displayName = explode('@', $email)[0];
}

$pdo = db();

// Admins use their dedicated password login. Never create a customer shadow account.
$adminCheck = $pdo->prepare('SELECT id FROM admins WHERE email = ? LIMIT 1');
$adminCheck->execute([$email]);
if ($adminCheck->fetch()) {
    fail('This email belongs to an admin account. Please sign in from the admin login page.', 403);
}

// Check if user already exists
$stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
$user = $stmt->fetch();

if ($user) {
    // Existing user — update Google info if needed
    $updates = [];
    $params  = [];

    if ($photoURL !== '' && ($user['photo_url'] ?? '') !== $photoURL) {
        $updates[] = 'photo_url = ?';
        $params[]  = $photoURL;
    }
    if ($uid !== '' && ($user['firebase_uid'] ?? '') !== $uid) {
        $updates[] = 'firebase_uid = ?';
        $params[]  = $uid;
    }

    if ($updates) {
        $params[] = (int) $user['id'];
        $pdo->prepare('UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?')
            ->execute($params);
        // Refresh
        $stmt->execute([$email]);
        $user = $stmt->fetch();
    }

    $token = issue_token((int) $user['id']);
    json_response(['token' => $token, 'user' => public_user($user)]);
}

// New Google accounts default to customer, and reserve the email across all roles.
$role = 'customer';
$randomPass = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
$customId   = generate_role_id($pdo, $role);
try {
    $pdo->beginTransaction();
    claim_account_email($pdo, $email);

    $ins = $pdo->prepare(
        'INSERT INTO users (role, custom_id, name, email, password_hash, phone, address, firebase_uid, photo_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $ins->execute([$role, $customId, $displayName, $email, $randomPass, '', '', $uid, $photoURL]);
    $userId = (int) $pdo->lastInsertId();

    $custStmt = $pdo->prepare(
        'INSERT INTO customer (Customer_Id, user_id, Customer_Name, Customer_Email, Customer_Phone, Customer_Password, Customer_Address)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE Customer_Name = VALUES(Customer_Name), user_id = VALUES(user_id)'
    );
    $custStmt->execute([$customId, $userId, $displayName, $email, '', $randomPass, '']);

    $userStmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
    $userStmt->execute([$userId]);
    $user = $userStmt->fetch();
    $token = issue_token($userId);
    $pdo->commit();
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($error->getCode() === '23000') {
        $stmt->execute([$email]);
        $existing = $stmt->fetch();
        if ($existing) {
            $token = issue_token((int) $existing['id']);
            json_response(['token' => $token, 'user' => public_user($existing)]);
        }

        $adminCheck->execute([$email]);
        if ($adminCheck->fetch()) {
            fail('This email belongs to an admin account. Please sign in from the admin login page.', 403);
        }

        duplicate_account_email();
    }
    throw $error;
} catch (Throwable $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $error;
}

json_response(['token' => $token, 'user' => public_user($user)], 201);
