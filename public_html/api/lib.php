<?php
declare(strict_types=1);

const PRIVATE_DIR = __DIR__ . '/../private';
const CONTENT_DIR = __DIR__ . '/../content';

function cfg(?string $key = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $file = PRIVATE_DIR . '/config.php';
        if (!is_file($file)) {
            $file = PRIVATE_DIR . '/config.sample.php';
        }
        $cfg = require $file;
    }
    return $key === null ? $cfg : ($cfg[$key] ?? null);
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . PRIVATE_DIR . '/data.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL');
    $pdo->exec('CREATE TABLE IF NOT EXISTS usage (
        key TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (key, day))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS codes (
        code TEXT PRIMARY KEY, days INTEGER NOT NULL, created_at TEXT NOT NULL,
        note TEXT, redeemed_by TEXT, redeemed_at TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS subscriptions (
        device_id TEXT PRIMARY KEY, expires_at TEXT NOT NULL, code TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS cache (
        key TEXT PRIMARY KEY, reply TEXT NOT NULL, created_at TEXT NOT NULL, hits INTEGER NOT NULL DEFAULT 0)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, device_id TEXT,
        mode TEXT, topic TEXT, has_image INTEGER, model TEXT, ok INTEGER, ms INTEGER, cached INTEGER DEFAULT 0)');
    $cols = array_column($pdo->query('PRAGMA table_info(log)')->fetchAll(), 'name');
    if (!in_array('cached', $cols, true)) {
        $pdo->exec('ALTER TABLE log ADD COLUMN cached INTEGER DEFAULT 0');
    }
    return $pdo;
}

function today(): string
{
    return (new DateTime('now', new DateTimeZone('Asia/Damascus')))->format('Y-m-d');
}

function now_iso(): string
{
    return (new DateTime('now', new DateTimeZone('UTC')))->format('Y-m-d H:i:s');
}

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 8_000_000) {
        json_out(['error' => 'الطلب كبير جداً.'], 413);
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function valid_device(?string $id): string
{
    $id = (string)$id;
    if (!preg_match('/^[a-zA-Z0-9-]{16,64}$/', $id)) {
        json_out(['error' => 'معرّف الجهاز غير صالح.'], 400);
    }
    return $id;
}

function client_ip(): string
{
    // Hostinger و Cloudflare يمرّران IP الحقيقي بهذه الترويسات
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $h) {
        if (!empty($_SERVER[$h])) {
            return trim(explode(',', $_SERVER[$h])[0]);
        }
    }
    return '0.0.0.0';
}

function usage_get(string $key): int
{
    $st = db()->prepare('SELECT count FROM usage WHERE key=? AND day=?');
    $st->execute([$key, today()]);
    return (int)($st->fetchColumn() ?: 0);
}

function usage_inc(string $key): void
{
    db()->prepare('INSERT INTO usage(key, day, count) VALUES(?, ?, 1)
        ON CONFLICT(key, day) DO UPDATE SET count = count + 1')
        ->execute([$key, today()]);
}

function premium_until(string $deviceId): ?string
{
    $st = db()->prepare('SELECT expires_at FROM subscriptions WHERE device_id=?');
    $st->execute([$deviceId]);
    $exp = $st->fetchColumn();
    if ($exp && $exp > now_iso()) return $exp;
    return null;
}

function status_for(string $deviceId): array
{
    $premium = premium_until($deviceId);
    $limit = $premium ? (int)cfg('premium_daily_limit') : (int)cfg('free_daily_limit');
    $used = usage_get('d:' . $deviceId);
    return [
        'premium'      => $premium !== null,
        'premiumUntil' => $premium,
        'limit'        => $limit,
        'used'         => $used,
        'remaining'    => max(0, $limit - $used),
    ];
}

function new_code(): string
{
    // بدون أحرف متشابهة (0/O و 1/I)
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $s = '';
    for ($i = 0; $i < 12; $i++) {
        $s .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return substr($s, 0, 4) . '-' . substr($s, 4, 4) . '-' . substr($s, 8, 4);
}

function load_content(string $rel): ?array
{
    if (!preg_match('#^(curriculum|lessons/[a-z0-9-]+|exams/[a-z0-9-]+)\.json$#', $rel)) return null;
    $p = CONTENT_DIR . '/' . $rel;
    if (!is_file($p)) return null;
    $d = json_decode((string)file_get_contents($p), true);
    return is_array($d) ? $d : null;
}
