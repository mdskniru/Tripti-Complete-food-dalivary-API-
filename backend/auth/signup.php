<?php
declare(strict_types=1);

require dirname(__DIR__) . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('Method not allowed', 405);
}

$data = body();
$role = clean($data['role'] ?? 'customer', 20);

if (!in_array($role, ['customer', 'restaurant', 'rider'], true)) {
    fail('Invalid account type');
}

$name = clean($data['name'] ?? '', 120);
$email = strtolower(clean($data['email'] ?? '', 190));
$password = (string) ($data['password'] ?? '');
$firebaseUid = clean($data['firebaseUid'] ?? '', 128);
$verificationToken = (string) ($data['verificationToken'] ?? '');
$phone = clean($data['phone'] ?? '', 30);
$address = clean($data['address'] ?? '', 255);
$restaurantName = clean($data['restaurantName'] ?? '', 150);
$vehicleType = clean($data['vehicleType'] ?? '', 40);
$logo = $role === 'restaurant' ? ($data['logo'] ?? '') : '';

if ($name === '') {
    fail('Please enter your name');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Enter a valid email address');
}
if (strlen($password) < 6) {
    fail('Password must be at least 6 characters');
}
if ($verificationToken === '') {
    fail('Verify your email address before creating an account', 403);
}
if ($firebaseUid === '') {
    fail('Could not create your authentication account. Please try again.', 400);
}
if (strlen(preg_replace('/\D/', '', $phone)) < 7) {
    fail('Enter a valid phone number');
}
if (in_array($role, ['customer', 'restaurant'], true) && $address === '') {
    fail('Please enter your address');
}
if ($role === 'restaurant' && $restaurantName === '') {
    fail('Please enter your restaurant name');
}
if ($role === 'rider' && $vehicleType === '') {
    fail('Please choose your vehicle type');
}
if ($logo !== '' && !image_data_ok($logo)) {
    fail('Logo must be a JPG, PNG or WEBP image under 2 MB');
}

$pdo = db();
if (account_email_registered($pdo, $email)) {
    duplicate_account_email();
}

try {
    $pdo->beginTransaction();

    $verificationStmt = $pdo->prepare(
        'SELECT verification_token_hash, verification_expires_at > NOW() AS is_unexpired
         FROM email_signup_verifications WHERE email = ? FOR UPDATE'
    );
    $verificationStmt->execute([$email]);
    $emailVerification = $verificationStmt->fetch();
    if (!$emailVerification || !(int) $emailVerification['is_unexpired'] ||
        !hash_equals((string) $emailVerification['verification_token_hash'], hash('sha256', $verificationToken))) {
        fail('Your email verification has expired. Request a new code and verify your email again.', 403);
    }

    claim_account_email($pdo, $email);

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    $customId = generate_role_id($pdo, $role);
    $stmt = $pdo->prepare(
        'INSERT INTO users (role, custom_id, name, email, password_hash, phone, address, restaurant_name, logo, is_open, vehicle_type, firebase_uid)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $role,
        $customId,
        $name,
        $email,
        $passwordHash,
        $phone,
        $address,
        $restaurantName,
        $logo !== '' ? $logo : null,
        $role === 'restaurant' ? 1 : 0,
        $vehicleType,
        $firebaseUid,
    ]);

    $userId = (int) $pdo->lastInsertId();

    if ($role === 'customer') {
        $mirror = $pdo->prepare(
            'INSERT INTO customer (Customer_Id, user_id, Customer_Name, Customer_Email, Customer_Phone, Customer_Password, Customer_Address)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE Customer_Name = VALUES(Customer_Name), Customer_Phone = VALUES(Customer_Phone), Customer_Password = VALUES(Customer_Password), Customer_Address = VALUES(Customer_Address), user_id = VALUES(user_id)'
        );
        $mirror->execute([$customId, $userId, $name, $email, $phone, $passwordHash, $address]);
    } elseif ($role === 'restaurant') {
        $mirror = $pdo->prepare(
            'INSERT INTO restaurant (Restaurant_Id, user_id, Restaurant_Owner, Restaurant_Name, Restaurant_Email, Restaurant_Phone, Restaurant_Password, Restaurant_Address, logo, is_open, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'pending\')
             ON DUPLICATE KEY UPDATE Restaurant_Owner = VALUES(Restaurant_Owner), Restaurant_Name = VALUES(Restaurant_Name), Restaurant_Phone = VALUES(Restaurant_Phone), Restaurant_Password = VALUES(Restaurant_Password), Restaurant_Address = VALUES(Restaurant_Address), logo = VALUES(logo), is_open = VALUES(is_open), user_id = VALUES(user_id)'
        );
        $mirror->execute([$customId, $userId, $name, $restaurantName, $email, $phone, $passwordHash, $address, $logo !== '' ? $logo : null, 1]);
    } else {
        $mirror = $pdo->prepare(
            'INSERT INTO rider (Rider_Id, user_id, Rider_Name, Rider_Email, Rider_Phone, Rider_Password, vehicle_type, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, \'pending\')
             ON DUPLICATE KEY UPDATE Rider_Name = VALUES(Rider_Name), Rider_Phone = VALUES(Rider_Phone), Rider_Password = VALUES(Rider_Password), vehicle_type = VALUES(vehicle_type), user_id = VALUES(user_id)'
        );
        $mirror->execute([$customId, $userId, $name, $email, $phone, $passwordHash, $vehicleType]);
    }

    $userStmt = $pdo->prepare("SELECT u.*, COALESCE(r.status, d.status, 'approved') AS approval_status
        FROM users u LEFT JOIN restaurant r ON r.user_id = u.id AND u.role = 'restaurant'
        LEFT JOIN rider d ON d.user_id = u.id AND u.role = 'rider' WHERE u.id = ?");
    $userStmt->execute([$userId]);
    $user = $userStmt->fetch();
    $token = issue_token($userId);
    $pdo->prepare('DELETE FROM email_signup_verifications WHERE email = ?')->execute([$email]);
    $pdo->commit();
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($error->getCode() === '23000') {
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
