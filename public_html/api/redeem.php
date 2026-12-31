<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'POST فقط'], 405);
}
$in = read_json();
$deviceId = valid_device($in['deviceId'] ?? null);

// حماية بسيطة من تخمين الأكواد: 10 محاولات باليوم لكل IP
$tryKey = 'redeem:' . client_ip();
if (usage_get($tryKey) >= 10) {
    json_out(['error' => 'محاولات كثيرة. جرّب بكرا.'], 429);
}
usage_inc($tryKey);

$code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string)($in['code'] ?? '')));
if (strlen($code) !== 12) {
    json_out(['error' => 'الكود يتكوّن من 12 حرفاً ورقماً.'], 400);
}
$code = substr($code, 0, 4) . '-' . substr($code, 4, 4) . '-' . substr($code, 8, 4);

$pdo = db();
$pdo->beginTransaction();
$st = $pdo->prepare('SELECT * FROM codes WHERE code=?');
$st->execute([$code]);
$row = $st->fetch();

if (!$row) {
    $pdo->rollBack();
    json_out(['error' => 'الكود غير صحيح.'], 404);
}
if ($row['redeemed_by'] && $row['redeemed_by'] !== $deviceId) {
    $pdo->rollBack();
    json_out(['error' => 'هذا الكود مستخدم على جهاز آخر.'], 409);
}
if ($row['redeemed_by'] === $deviceId) {
    $pdo->rollBack();
    json_out(['ok' => true, 'status' => status_for($deviceId), 'message' => 'الكود مفعّل أصلاً على هذا الجهاز.']);
}

// إذا عنده اشتراك شغّال نمدّده، وإلا نبدأ من الآن
$start = premium_until($deviceId) ?? now_iso();
$expires = (new DateTime($start, new DateTimeZone('UTC')))
    ->modify('+' . (int)$row['days'] . ' days')->format('Y-m-d H:i:s');

$pdo->prepare('UPDATE codes SET redeemed_by=?, redeemed_at=? WHERE code=?')
    ->execute([$deviceId, now_iso(), $code]);
$pdo->prepare('INSERT INTO subscriptions(device_id, expires_at, code) VALUES(?,?,?)
    ON CONFLICT(device_id) DO UPDATE SET expires_at=excluded.expires_at, code=excluded.code')
    ->execute([$deviceId, $expires, $code]);
$pdo->commit();

json_out(['ok' => true, 'status' => status_for($deviceId), 'message' => 'تم التفعيل! بالتوفيق 🎉']);
