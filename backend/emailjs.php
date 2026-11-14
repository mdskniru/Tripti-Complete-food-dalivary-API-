<?php
declare(strict_types=1);

function emailjs_setting(string $key, string $default): string
{
$value = trim((string) (getenv($key) ?: ''));
return $value === '' || str_starts_with($value, 'YOUR_') ? $default : $value;
}

function send_signup_otp_email(string $email, string $otp): void
{
$serviceId = emailjs_setting('EMAILJS_SERVICE_ID', 'service_bih7g63');
 $templateId = emailjs_setting('EMAILJS_TEMPLATE_ID', 'template_nsi23b7');
 $publicKey = emailjs_setting('EMAILJS_PUBLIC_KEY', 'bWKwPmxws3pSmkNhE');

$body = json_encode([
 'service_id' => $serviceId,
 'template_id' => $templateId,
 'user_id' => $publicKey,
 'template_params' => [
 'to_email' => $email,
 'email' => $email,
 'user_email' => $email,
 'recipient_email' => $email,
 'recipient' => $email,
 'to' => $email,
 'otp_code' => $otp,
 'passcode' => $otp,
 'expires_in_minutes' => 5,
 ],
 ]);

$curl = curl_init('https://api.emailjs.com/api/v1.0/email/send');
 curl_setopt_array($curl, [
CURLOPT_POST => true,
CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
 CURLOPT_POSTFIELDS => $body,
CURLOPT_RETURNTRANSFER => true,
CURLOPT_CONNECTTIMEOUT => 10,
CURLOPT_TIMEOUT => 20,
 ]);
$response = curl_exec($curl);
$status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
$curlError = curl_error($curl);
curl_close($curl);

if ($response === false) {
 throw new RuntimeException('Could not connect to EmailJS: ' . $curlError);
}
 if ($status < 200 || $status >= 300) {
 $detail = trim(preg_replace('/\s+/', ' ', strip_tags((string) $response)) ?? '');
 if ($detail === '') {
 $detail = 'EmailJS returned HTTP ' . $status . ' without an error description.';
 }
 throw new RuntimeException('EmailJS rejected the OTP email (HTTP ' . $status . '): ' . substr($detail, 0, 240));
}
}