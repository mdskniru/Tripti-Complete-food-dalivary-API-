<?php
declare(strict_types=1);

require dirname(__DIR__) . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('Method not allowed', 405);
}

$data = body();
$email = strtolower(clean($data['email'] ?? '', 190));
$otp = trim((string) ($data['otp'] ?? ''));
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{6}$/', $otp)) {
    fail('Enter the 6-digit verification code sent to your email.');
}

$pdo = db();
$pdo->beginTransaction();
$query = $pdo->prepare(
    'SELECT otp_hash, attempts, expires_at, expires_at > NOW() AS is_unexpired
     FROM email_signup_verifications WHERE email = ? FOR UPDATE'
);
$query->execute([$email]);
$verification = $query->fetch();

if (!$verification || !$verification['otp_hash']) {
    $pdo->rollBack();
    fail('Request a new verification code to continue.');
}
if (!(int) $verification['is_unexpired']) {
    $pdo->rollBack();
    fail('That verification code has expired. Request a new code.');
}
if ((int) $verification['attempts'] >= 5) {
    $pdo->rollBack();
    fail('Too many incorrect attempts. Request a new verification code.');
}
if (!password_verify($otp, $verification['otp_hash'])) {
    $pdo->prepare('UPDATE email_signup_verifications SET attempts = attempts + 1 WHERE email = ?')->execute([$email]);
    $pdo->commit();
    fail('That code is incorrect. Check it and try again.');
}

$verificationToken = bin2hex(random_bytes(32));
$update = $pdo->prepare(
    'UPDATE email_signup_verifications
     SET otp_hash = NULL, expires_at = NULL, verification_token_hash = ?,
         verification_expires_at = DATE_ADD(NOW(), INTERVAL 10 MINUTE)
     WHERE email = ?'
);
$update->execute([hash('sha256', $verificationToken), $email]);
$pdo->commit();

json_response(['verificationToken' => $verificationToken]);
