<?php
declare(strict_types=1);

require dirname(__DIR__) . '/config.php';
require dirname(__DIR__) . '/emailjs.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail('Method not allowed', 405);
}

$data = body();
$email = strtolower(clean($data['email'] ?? '', 190));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Enter a valid email address');
}

$pdo = db();
if (account_email_registered($pdo, $email)) {
    duplicate_account_email();
}

$otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
$otpHash = password_hash($otp, PASSWORD_DEFAULT);
$save = $pdo->prepare(
    'INSERT INTO email_signup_verifications (email, otp_hash, expires_at, attempts, verification_token_hash, verification_expires_at, created_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 5 MINUTE), 0, NULL, NULL, NOW())
     ON DUPLICATE KEY UPDATE otp_hash = VALUES(otp_hash), expires_at = VALUES(expires_at), attempts = 0,
         verification_token_hash = NULL, verification_expires_at = NULL, created_at = NOW()'
);
$save->execute([$email, $otpHash]);

try {
    send_signup_otp_email($email, $otp);
} catch (Throwable $error) {
    $remove = $pdo->prepare('DELETE FROM email_signup_verifications WHERE email = ? AND otp_hash = ?');
    $remove->execute([$email, $otpHash]);
    fail($error->getMessage(), 503);
}

json_response(['message' => 'A 6-digit verification code was sent to your email.']);
