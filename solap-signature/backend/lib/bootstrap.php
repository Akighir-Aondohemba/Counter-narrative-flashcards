<?php
/**
 * Shared bootstrap for the API, admin panel, SEO bridge and sitemap.
 * No Composer, no framework: PDO + a handful of helpers.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/config.php';

if (APP_ENV === 'development') {
    error_reporting(E_ALL);
    ini_set('display_errors', '1');
} else {
    error_reporting(E_ALL);
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
}
date_default_timezone_set('Africa/Lagos');
mb_internal_encoding('UTF-8');

/** Shared PDO connection with real prepared statements. */
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, DB_NAME);
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ]);
        $pdo->exec("SET time_zone = '+01:00'");
    }
    return $pdo;
}

/** HTML-escape for templates. */
function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function absolute_url(string $path): string
{
    if ($path === '' || preg_match('#^https?://#i', $path)) {
        return $path;
    }
    return SITE_URL . '/' . ltrim($path, '/');
}

function client_ip(): string
{
    // REMOTE_ADDR only: forwarded headers are client-controlled unless you sit behind a trusted proxy.
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

/** Settings table values, falling back to config.php defaults. */
function settings(): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $cache = [
        'usd_rate'        => USD_RATE,
        'whatsapp_number' => WHATSAPP_NUMBER,
        'sales_phone'     => SALES_PHONE,
        'sales_email'     => SALES_EMAIL,
    ];
    try {
        foreach (db()->query('SELECT setting_key, setting_value FROM settings') as $row) {
            if (array_key_exists($row['setting_key'], $cache) && $row['setting_value'] !== '') {
                $cache[$row['setting_key']] = $row['setting_value'];
            }
        }
    } catch (Throwable $e) {
        error_log('settings(): ' . $e->getMessage());
    }
    $cache['usd_rate'] = (float) $cache['usd_rate'];
    $cache['whatsapp_number'] = preg_replace('/\D+/', '', (string) $cache['whatsapp_number']);
    return $cache;
}

const PROPERTY_JSON_FIELDS = ['features', 'payment_plans', 'landmarks', 'gallery'];

/** Convert a properties row into the API shape (typed numbers, decoded JSON). */
function present_property(array $row): array
{
    foreach (PROPERTY_JSON_FIELDS as $field) {
        $decoded = isset($row[$field]) ? json_decode((string) $row[$field], true) : null;
        $row[$field] = is_array($decoded) ? $decoded : [];
    }
    foreach (['id', 'price_ngn', 'bedrooms', 'bathrooms', 'is_featured', 'is_active', 'sort_order'] as $f) {
        if (isset($row[$f])) {
            $row[$f] = (int) $row[$f];
        }
    }
    foreach (['size_sqm', 'appreciation_pct', 'rental_yield_pct'] as $f) {
        if (isset($row[$f])) {
            $row[$f] = (float) $row[$f];
        }
    }
    foreach (['latitude', 'longitude'] as $f) {
        $row[$f] = isset($row[$f]) && $row[$f] !== null ? (float) $row[$f] : null;
    }
    return $row;
}

const PROPERTY_STATUS_LABELS = [
    'off-plan'           => 'Off-Plan',
    'under-construction' => 'Under Construction',
    'ready'              => 'Ready / Completed',
    'sold-out'           => 'Sold Out',
];

function format_naira(int|float $amount): string
{
    return '₦' . number_format((float) $amount, 0, '.', ',');
}

// ------------------------------------------------------------------ JSON API helpers

function api_headers(array $methods = ['GET']): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && in_array($origin, ALLOWED_ORIGINS, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: ' . implode(', ', array_merge($methods, ['OPTIONS'])));
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Max-Age: 86400');
    }

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    if (!in_array($method, $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_error('Method not allowed', 405);
    }
}

function json_response(array $payload, int $status = 200, int $cacheSeconds = 0): never
{
    http_response_code($status);
    header($cacheSeconds > 0
        ? "Cache-Control: public, max-age={$cacheSeconds}, stale-while-revalidate=300"
        : 'Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): never
{
    json_response(['success' => false, 'error' => $message] + $extra, $status);
}

/** Run an API handler and turn unexpected exceptions into a generic 500. */
function run_api(callable $handler): void
{
    try {
        $handler();
    } catch (Throwable $e) {
        error_log('[api] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
        json_error(APP_ENV === 'development' ? $e->getMessage() : 'Server error. Please try again.', 500);
    }
}

function query_string(string $key, int $maxLength = 120): string
{
    $value = $_GET[$key] ?? '';
    return is_string($value) ? mb_substr(trim($value), 0, $maxLength) : '';
}

function query_int(string $key, int $default, int $min, int $max): int
{
    $value = filter_var($_GET[$key] ?? null, FILTER_VALIDATE_INT);
    return $value === false || $value === null ? $default : max($min, min($max, $value));
}

function is_valid_slug(string $slug): bool
{
    return (bool) preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug) && strlen($slug) <= 160;
}

/** Escape LIKE wildcards in user input. */
function like_escape(string $value): string
{
    return '%' . addcslashes($value, '%_\\') . '%';
}
