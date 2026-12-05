<?php
/**
 * Admin helpers: hardened session, login guard, CSRF, flash messages,
 * validated uploads and the shared page layout.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(403);
    exit;
}

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

session_name('solap_admin');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/admin',
    'secure'   => $https,
    'httponly' => true,
    'samesite' => 'Strict',
]);
ini_set('session.use_strict_mode', '1');
session_start();

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

const ADMIN_IDLE_SECONDS = 7200;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MIN = 15;

function is_logged_in(): bool
{
    if (empty($_SESSION['admin']) || empty($_SESSION['last_seen'])) {
        return false;
    }
    if (time() - $_SESSION['last_seen'] > ADMIN_IDLE_SECONDS) {
        $_SESSION = [];
        session_regenerate_id(true);
        return false;
    }
    $_SESSION['last_seen'] = time();
    return true;
}

function require_login(): void
{
    if (!is_logged_in()) {
        header('Location: index.php');
        exit;
    }
}

function login_attempts_exceeded(): bool
{
    $stmt = db()->prepare('SELECT COUNT(*) FROM admin_login_attempts WHERE ip_address = ? AND attempted_at > (NOW() - INTERVAL ? MINUTE)');
    $stmt->execute([client_ip(), LOGIN_WINDOW_MIN]);
    return (int) $stmt->fetchColumn() >= LOGIN_MAX_ATTEMPTS;
}

function attempt_login(string $username, string $password): string|true
{
    if (ADMIN_PASSWORD_HASH === '') {
        return 'Admin login is disabled until ADMIN_PASSWORD_HASH is set in config/config.php.';
    }
    if (login_attempts_exceeded()) {
        return 'Too many failed attempts. Try again in ' . LOGIN_WINDOW_MIN . ' minutes.';
    }
    if (hash_equals(ADMIN_USERNAME, $username) && password_verify($password, ADMIN_PASSWORD_HASH)) {
        session_regenerate_id(true);
        $_SESSION['admin'] = $username;
        $_SESSION['last_seen'] = time();
        db()->prepare('DELETE FROM admin_login_attempts WHERE ip_address = ?')->execute([client_ip()]);
        return true;
    }
    db()->prepare('INSERT INTO admin_login_attempts (ip_address) VALUES (?)')->execute([client_ip()]);
    return 'Incorrect username or password.';
}

// ------------------------------------------------------------------ CSRF

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '">';
}

function verify_csrf(): void
{
    $token = $_POST['csrf'] ?? '';
    if (!is_string($token) || !hash_equals(csrf_token(), $token)) {
        http_response_code(400);
        exit('Your session expired. Go back, reload the page and try again.');
    }
}

// ------------------------------------------------------------------ Flash messages

function flash(string $type, string $message): void
{
    $_SESSION['flash'][] = [$type, $message];
}

function redirect(string $url): never
{
    header('Location: ' . $url);
    exit;
}

// ------------------------------------------------------------------ Input helpers

function post_str(string $key, int $max = 255): string
{
    $v = $_POST[$key] ?? '';
    return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
}

function post_int(string $key, int $default = 0): int
{
    $v = preg_replace('/[^\d-]/', '', (string) ($_POST[$key] ?? ''));
    return $v === '' || $v === '-' ? $default : (int) $v;
}

function post_float(string $key, float $default = 0.0): float
{
    $v = preg_replace('/[^\d.\-]/', '', (string) ($_POST[$key] ?? ''));
    return is_numeric($v) ? (float) $v : $default;
}

function post_date(string $key): ?string
{
    $v = post_str($key, 10);
    $d = DateTimeImmutable::createFromFormat('!Y-m-d', $v);
    return $d && $d->format('Y-m-d') === $v ? $v : null;
}

function slugify(string $text): string
{
    $text = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text) ?? '', '-'));
    return substr($text, 0, 150) ?: 'item-' . bin2hex(random_bytes(3));
}

/** Non-empty trimmed lines of a textarea. */
function text_lines(string $key): array
{
    return array_values(array_filter(array_map('trim', preg_split('/\R/', (string) ($_POST[$key] ?? '')) ?: []), 'strlen'));
}

/** "a | b | c" lines → arrays of trimmed cells. */
function pipe_rows(string $key): array
{
    return array_map(fn($line) => array_map('trim', explode('|', $line)), text_lines($key));
}

function number_only(string $value): float
{
    $v = preg_replace('/[^\d.]/', '', $value);
    return is_numeric($v) ? (float) $v : 0.0;
}

// ------------------------------------------------------------------ Uploads

const IMAGE_TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

/**
 * Validate and store one uploaded file. Returns the public URL path, null when no
 * file was sent, or throws RuntimeException with a user-facing message.
 */
function store_upload(array $file, string $subdir, string $kind = 'image'): ?string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        throw new RuntimeException('Upload failed (error ' . (int) $file['error'] . '). Check the file size.');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);

    if ($kind === 'pdf') {
        if ($mime !== 'application/pdf') {
            throw new RuntimeException('Brochures must be PDF files.');
        }
        if ($file['size'] > MAX_PDF_BYTES) {
            throw new RuntimeException('PDF is larger than ' . (MAX_PDF_BYTES / 1048576) . ' MB.');
        }
        $ext = 'pdf';
    } else {
        if (!isset(IMAGE_TYPES[$mime]) || @getimagesize($file['tmp_name']) === false) {
            throw new RuntimeException('Images must be JPG, PNG or WebP.');
        }
        if ($file['size'] > MAX_IMAGE_BYTES) {
            throw new RuntimeException('Image is larger than ' . (MAX_IMAGE_BYTES / 1048576) . ' MB.');
        }
        $ext = IMAGE_TYPES[$mime];
    }

    $subdir = preg_replace('/[^a-z0-9\-]/', '', $subdir);
    $dir = UPLOAD_DIR . '/' . $subdir . '/' . date('Y/m');
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        throw new RuntimeException('Could not create the upload folder. Check permissions on /uploads.');
    }
    $base = slugify(pathinfo((string) $file['name'], PATHINFO_FILENAME));
    $name = substr($base, 0, 50) . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (!move_uploaded_file($file['tmp_name'], "$dir/$name")) {
        throw new RuntimeException('Could not save the uploaded file.');
    }
    @chmod("$dir/$name", 0644);
    return UPLOAD_URL . '/' . $subdir . '/' . date('Y/m') . '/' . $name;
}

/** Normalise $_FILES['x'] multi-upload into a list of single-file arrays. */
function files_list(string $key): array
{
    if (empty($_FILES[$key]) || !is_array($_FILES[$key]['name'])) {
        return [];
    }
    $out = [];
    foreach ($_FILES[$key]['name'] as $i => $name) {
        $out[] = [
            'name' => $name, 'type' => $_FILES[$key]['type'][$i], 'tmp_name' => $_FILES[$key]['tmp_name'][$i],
            'error' => $_FILES[$key]['error'][$i], 'size' => $_FILES[$key]['size'][$i],
        ];
    }
    return $out;
}

// ------------------------------------------------------------------ Layout

function admin_header(string $title, string $active = ''): void
{
    $nav = [
        'dashboard'  => ['index.php', 'Dashboard'],
        'properties' => ['manage-property.php', 'Add property'],
        'insights'   => ['manage-insights.php', 'Insights'],
        'leads'      => ['export-leads.php', 'Export leads (CSV)'],
    ];
    $flashes = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    ?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($title) ?> · <?= e(SITE_NAME) ?> Admin</title>
<style>
  :root { --ink:#0E1B2C; --gold:#C8A45D; --cream:#F7F3EA; --line:#e4dfd3; --danger:#b42318; --ok:#067647; }
  * { box-sizing: border-box; }
  body { margin:0; font:15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background:var(--cream); color:#1d2433; }
  a { color:var(--ink); }
  header.bar { background:var(--ink); color:#fff; padding:12px 24px; display:flex; gap:24px; align-items:center; flex-wrap:wrap; }
  header.bar strong { color:var(--gold); letter-spacing:.04em; }
  header.bar nav a { color:#fff; text-decoration:none; margin-right:16px; opacity:.85; }
  header.bar nav a.active, header.bar nav a:hover { opacity:1; border-bottom:2px solid var(--gold); }
  header.bar form { margin-left:auto; }
  main { max-width:1200px; margin:24px auto; padding:0 20px; }
  h1 { font-size:24px; margin:0 0 16px; }
  h2 { font-size:18px; margin:28px 0 12px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:12px; padding:20px; margin-bottom:20px; }
  .grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); }
  .stat { font-size:28px; font-weight:700; color:var(--ink); }
  label { display:block; font-weight:600; font-size:13px; margin-bottom:4px; }
  .hint { font-weight:400; color:#667085; font-size:12px; }
  input[type=text], input[type=number], input[type=date], input[type=email], input[type=password], input[type=url], select, textarea {
    width:100%; padding:9px 11px; border:1px solid #cfd4dc; border-radius:8px; font:inherit; background:#fff; }
  textarea { min-height:110px; font-family:ui-monospace, Menlo, Consolas, monospace; font-size:13px; }
  .row { display:grid; gap:14px; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); margin-bottom:14px; }
  .btn { display:inline-block; padding:9px 16px; border-radius:8px; border:0; background:var(--ink); color:#fff; font:inherit; font-weight:600; cursor:pointer; text-decoration:none; }
  .btn.gold { background:var(--gold); color:var(--ink); }
  .btn.ghost { background:transparent; color:var(--ink); border:1px solid var(--line); }
  .btn.danger { background:var(--danger); }
  .btn.sm { padding:5px 10px; font-size:13px; }
  table { width:100%; border-collapse:collapse; background:#fff; }
  th, td { text-align:left; padding:9px 10px; border-bottom:1px solid var(--line); font-size:14px; vertical-align:top; }
  th { background:#faf8f3; font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:#475467; }
  .flash { padding:12px 16px; border-radius:8px; margin-bottom:16px; }
  .flash.success { background:#ecfdf3; color:var(--ok); border:1px solid #abefc6; }
  .flash.error { background:#fef3f2; color:var(--danger); border:1px solid #fecdca; }
  .badge { display:inline-block; padding:2px 8px; border-radius:99px; font-size:12px; background:#eef2f6; }
  .badge.new { background:#fff4e5; color:#93370d; }
  .thumbs { display:flex; gap:10px; flex-wrap:wrap; }
  .thumbs figure { margin:0; width:120px; font-size:12px; }
  .thumbs img { width:120px; height:80px; object-fit:cover; border-radius:6px; border:1px solid var(--line); }
  .table-wrap { overflow-x:auto; }
  .inline { display:inline; }
</style>
</head>
<body>
<?php if (is_logged_in()): ?>
<header class="bar">
  <strong>SOLAP SIGNATURE · ADMIN</strong>
  <nav>
    <?php foreach ($nav as $key => [$href, $label]): ?>
      <a href="<?= e($href) ?>" class="<?= $key === $active ? 'active' : '' ?>"><?= e($label) ?></a>
    <?php endforeach; ?>
    <a href="/" target="_blank" rel="noopener">View site ↗</a>
  </nav>
  <form method="post" action="index.php"><?= csrf_field() ?><input type="hidden" name="action" value="logout"><button class="btn sm gold">Log out</button></form>
</header>
<?php endif; ?>
<main>
<?php foreach ($flashes as [$type, $msg]): ?>
  <div class="flash <?= e($type) ?>"><?= e($msg) ?></div>
<?php endforeach;
}

function admin_footer(): void
{
    echo "</main>\n</body>\n</html>";
}
