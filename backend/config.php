<?php
declare(strict_types=1);

function get_env_var(string $key, ?string $default = null): ?string
{
    $val = getenv($key);
    if ($val === false || $val === '') {
        $val = $_ENV[$key] ?? $_SERVER[$key] ?? $default;
    }
    return ($val !== null && $val !== '') ? (string) $val : $default;
}

// Local XAMPP defaults. Render/TiDB Cloud values are supplied with DB_* env vars.
define('DB_HOST', (string) get_env_var('DB_HOST', 'localhost'));
define('DB_PORT', (int) get_env_var('DB_PORT', '3307'));
define('DB_NAME', (string) get_env_var('DB_NAME', 'tripti'));
define('DB_USER', (string) get_env_var('DB_USER', 'root'));
define('DB_PASS', (string) get_env_var('DB_PASS', ''));
define('DB_PERSISTENT', filter_var(get_env_var('DB_PERSISTENT', 'false'), FILTER_VALIDATE_BOOLEAN));

$dbHostLower = strtolower(DB_HOST);
$sslDefault = (DB_PORT === 4000 || str_contains($dbHostLower, 'tidbcloud.com')) ? 'true' : 'false';
define('DB_SSL', filter_var(get_env_var('DB_SSL', $sslDefault), FILTER_VALIDATE_BOOLEAN));
define('DB_SSL_VERIFY', filter_var(get_env_var('DB_SSL_VERIFY', 'true'), FILTER_VALIDATE_BOOLEAN));
define('DB_SSL_CA', (string) get_env_var('DB_SSL_CA', ''));

// Origins are exact and comma-separated. Set CORS_ALLOWED_ORIGINS on Render
// to the deployed Vercel origin(s); wildcards are never accepted.
$defaultCorsOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost',
    'http://127.0.0.1',
];
$corsOrigins = $defaultCorsOrigins;
$configuredCors = trim((string) get_env_var('CORS_ALLOWED_ORIGINS', ''));
if ($configuredCors !== '') {
    $corsOrigins = [];
    foreach (explode(',', $configuredCors) as $allowedOrigin) {
        $allowedOrigin = rtrim(trim($allowedOrigin), '/');
        if ($allowedOrigin !== '' && $allowedOrigin !== '*' && filter_var($allowedOrigin, FILTER_VALIDATE_URL)) {
            $corsOrigins[] = $allowedOrigin;
        }
    }
}

$origin = rtrim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), '/');
$originParts = $origin !== '' ? parse_url($origin) : false;
$originHost = is_array($originParts) ? strtolower((string) ($originParts['host'] ?? '')) : '';
$isVercelOrigin = is_array($originParts)
    && strtolower((string) ($originParts['scheme'] ?? '')) === 'https'
    && !isset($originParts['port'])
    && preg_match('/(?:^|\.)vercel\.app$/', $originHost) === 1
    && $originHost !== 'vercel.app';
header('Vary: Origin');
if ($origin !== '' && (in_array($origin, $corsOrigins, true) || $isVercelOrigin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
}

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Max-Age: 86400');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

set_exception_handler(static function (Throwable $e): void {
    error_log(sprintf('[Tripti API] Unhandled exception: %s in %s:%d', $e->getMessage(), $e->getFile(), $e->getLine()));
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['error' => 'Server error. Check the backend logs for details.']);
});

function db_options(bool $allowPersistent = true): array
{
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        // Avoid hanging API workers when the configured MySQL server is unreachable.
        PDO::ATTR_TIMEOUT => max(1, (int) get_env_var('DB_CONNECT_TIMEOUT', '10')),
    ];

    if ($allowPersistent && DB_PERSISTENT) {
        // PHP/Apache has no pool; persistent connections reuse one per worker process.
        $options[PDO::ATTR_PERSISTENT] = true;
    }

    if (DB_SSL) {
        $caPath = DB_SSL_CA;
        if ($caPath !== '' && !is_file($caPath)) {
            throw new RuntimeException('DB_SSL_CA points to a file that does not exist.');
        }
        if ($caPath === '') {
            foreach ([
                '/etc/ssl/certs/ca-certificates.crt',
                '/etc/ssl/cert.pem',
                '/etc/pki/tls/certs/ca-bundle.crt',
                '/etc/ssl/ca-bundle.pem',
            ] as $systemCaPath) {
                if (is_file($systemCaPath)) {
                    $caPath = $systemCaPath;
                    break;
                }
            }
        }

        if ($caPath === '') {
            throw new RuntimeException('TLS is enabled but no trusted CA bundle was found. Set DB_SSL_CA.');
        }
        if (!defined('PDO::MYSQL_ATTR_SSL_CA')) {
            throw new RuntimeException('The PDO MySQL driver does not support TLS options.');
        }
        $options[PDO::MYSQL_ATTR_SSL_CA] = $caPath;

        if (DB_SSL_VERIFY) {
            if (!defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
                throw new RuntimeException('The PDO MySQL driver cannot verify the database TLS certificate.');
            }
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        }
    }

    return $options;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, db_options());
    return $pdo;
}

function json_response(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function fail(string $message, int $status = 400): void
{
    json_response(['error' => $message], $status);
}

function account_email_registered(PDO $pdo, string $email): bool
{
    $stmt = $pdo->prepare(
        'SELECT EXISTS(SELECT 1 FROM account_emails WHERE email = ?)
             OR EXISTS(SELECT 1 FROM users WHERE email = ?)
             OR EXISTS(SELECT 1 FROM admins WHERE email = ?)'
    );
    $stmt->execute([$email, $email, $email]);
    return (bool) $stmt->fetchColumn();
}

function claim_account_email(PDO $pdo, string $email): void
{
    $stmt = $pdo->prepare('INSERT INTO account_emails (email) VALUES (?)');
    $stmt->execute([$email]);
}

function duplicate_account_email(): void
{
    fail('This email is already registered under an existing role. Please log in instead or use a different email address.', 409);
}

function body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return $_POST;
    }
    $data = json_decode($raw, true);
    if (is_array($data)) {
        return $data;
    }
    if (str_contains(strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? '')), 'application/x-www-form-urlencoded')) {
        parse_str($raw, $formData);
        return is_array($formData) ? $formData : [];
    }
    return $_POST;
}

function clean($value, int $max = 255): string
{
    return mb_substr(trim((string) $value), 0, $max);
}

function bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';

    if ($header === '' && function_exists('apache_request_headers')) {
        foreach (apache_request_headers() as $key => $value) {
            if (strtolower((string) $key) === 'authorization') {
                $header = (string) $value;
                break;
            }
        }
    }

    if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
        return trim($matches[1]);
    }
    return null;
}

function current_user(): ?array
{
    static $loaded = false;
    static $user = null;

    if ($loaded) {
        return $user;
    }
    $loaded = true;

    $token = bearer_token();
    if (!$token) {
        return null;
    }

    $stmt = db()->prepare(
        "SELECT COALESCE(u.id, a.id) AS id, u.custom_id,
                COALESCE(u.role, 'admin') AS role, COALESCE(u.name, a.name) AS name,
                COALESCE(u.email, a.email) AS email, COALESCE(u.phone, '') AS phone,
                COALESCE(u.address, '') AS address, COALESCE(u.restaurant_name, '') AS restaurant_name,
                u.logo, COALESCE(u.is_open, 0) AS is_open, COALESCE(u.vehicle_type, '') AS vehicle_type,
                COALESCE(u.created_at, a.created_at) AS created_at,
                COALESCE(r.status, d.status, 'approved') AS approval_status
         FROM api_tokens t
         LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN admins a ON a.id = t.admin_id
         LEFT JOIN restaurant r ON r.user_id = u.id AND u.role = 'restaurant'
         LEFT JOIN rider d ON d.user_id = u.id AND u.role = 'rider'
         WHERE t.token_hash = ? AND t.expires_at > NOW() AND (u.id IS NOT NULL OR a.id IS NOT NULL)
         LIMIT 1"
    );
    $stmt->execute([hash('sha256', $token)]);
    $row = $stmt->fetch();
    $user = $row ?: null;

    return $user;
}

function require_user(array $roles = []): array
{
    $user = current_user();
    if (!$user) {
        fail('Please sign in to continue', 401);
    }
    if ($roles && !in_array($user['role'], $roles, true)) {
        fail('You do not have access to this action', 403);
    }
    return $user;
}

function public_user(array $user): array
{
    $id = !empty($user['custom_id']) ? (string) $user['custom_id'] : (int) $user['id'];
    return [
        'id' => $id,
        'userId' => (int) $user['id'],
        'code' => $user['custom_id'] ?? '',
        'customId' => $user['custom_id'] ?? '',
        'role' => $user['role'],
        'status' => $user['approval_status'] ?? 'approved',
        'name' => $user['name'],
        'email' => $user['email'],
        'phone' => $user['phone'],
        'address' => $user['address'],
        'restaurantName' => $user['restaurant_name'],
        'logo' => $user['logo'],
        'isOpen' => (bool) $user['is_open'],
        'vehicleType' => $user['vehicle_type'],
        'photoURL' => $user['photo_url'] ?? null,
        'createdAt' => $user['created_at'],
    ];
}

function generate_role_id(PDO $pdo, string $role): string
{
    $prefixMap = [
        'customer' => ['table' => 'customer', 'col' => 'Customer_Id', 'prefix' => 'CUS'],
        'restaurant' => ['table' => 'restaurant', 'col' => 'Restaurant_Id', 'prefix' => 'RES'],
        'rider' => ['table' => 'rider', 'col' => 'Rider_Id', 'prefix' => 'RID'],
    ];

    $cfg = $prefixMap[$role] ?? $prefixMap['customer'];
    $datePart = date('ymd');
    $pattern = $cfg['prefix'] . '-' . $datePart . '-%';

    $stmt = $pdo->prepare(
        "SELECT {$cfg['col']} FROM {$cfg['table']} WHERE {$cfg['col']} LIKE ? ORDER BY {$cfg['col']} DESC LIMIT 1"
    );
    $stmt->execute([$pattern]);
    $lastId = $stmt->fetchColumn();

    $nextSeq = 1;
    if ($lastId) {
        $parts = explode('-', (string) $lastId);
        $lastSeq = (int) end($parts);
        $nextSeq = $lastSeq + 1;
    }

    do {
        $candidate = sprintf('%s-%s-%04d', $cfg['prefix'], $datePart, $nextSeq);
        $check = $pdo->prepare("SELECT COUNT(*) FROM {$cfg['table']} WHERE {$cfg['col']} = ?");
        $check->execute([$candidate]);
        $exists = (int) $check->fetchColumn() > 0;
        if ($exists) {
            $nextSeq++;
        }
    } while ($exists);

    return $candidate;
}

function issue_token(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $stmt = db()->prepare(
        'INSERT INTO api_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))'
    );
    $stmt->execute([$userId, hash('sha256', $token)]);
    db()->exec('DELETE FROM api_tokens WHERE expires_at < NOW()');
    return $token;
}

function issue_admin_token(int $adminId): string
{
    $token = bin2hex(random_bytes(32));
    $stmt = db()->prepare(
        'INSERT INTO api_tokens (admin_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))'
    );
    $stmt->execute([$adminId, hash('sha256', $token)]);
    db()->exec('DELETE FROM api_tokens WHERE expires_at < NOW()');
    return $token;
}

function image_data_ok($data): bool
{
    if (!is_string($data) || !preg_match('#^data:image/(jpeg|png|webp);base64,#i', $data)) {
        return false;
    }
    $payload = substr($data, strpos($data, ',') + 1);
    $binary = base64_decode($payload, true);
    return $binary !== false && strlen($binary) > 0 && strlen($binary) <= 2 * 1024 * 1024;
}
