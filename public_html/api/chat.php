<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
require __DIR__ . '/prompt.php';
require __DIR__ . '/gemini.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_out(['error' => 'POST فقط'], 405);
}

$in       = read_json();
$deviceId = valid_device($in['deviceId'] ?? null);
$mode     = array_key_exists($in['mode'] ?? '', MODES) ? $in['mode'] : 'free';
$topic    = is_string($in['lessonId'] ?? null) ? substr($in['lessonId'], 0, 40) : null;
$ctx      = is_array($in['context'] ?? null) ? $in['context'] : null;
$messages = is_array($in['messages'] ?? null) ? $in['messages'] : [];
$image    = is_array($in['image'] ?? null) ? $in['image'] : null;

if (!$messages) {
    json_out(['error' => 'لا توجد رسالة.'], 400);
}

// --- السياق والكاش ---
$status = status_for($deviceId);
$context = null; $cacheKey = null; $solutionAllowed = true;
if ($ctx) {
    [$context, $cacheKey, $solutionAllowed] = exercise_context($ctx, $status['premium']);
    if ($context === null) json_out(['error' => 'التمرين غير موجود.'], 404);
}
$userTurns = array_values(array_filter($messages, fn($m) => ($m['role'] ?? '') !== 'assistant'));
$fullKey = null;
if ($cacheKey && count($userTurns) === 1 && !$image) {
    // أول سؤال على تمرين معيّن: نخزّن الرد ونعيده لمن يسأل نفس السؤال
    $norm = preg_replace('/\s+/u', ' ', mb_strtolower(trim((string)$userTurns[0]['text'])));
    $fullKey = sha1($cacheKey . '|' . $mode . '|' . ($solutionAllowed ? 1 : 0) . '|' . $norm);
    $st = db()->prepare('SELECT reply FROM cache WHERE key=?');
    $st->execute([$fullKey]);
    if ($hit = $st->fetchColumn()) {
        db()->prepare('UPDATE cache SET hits = hits + 1 WHERE key=?')->execute([$fullKey]);
        db()->prepare('INSERT INTO log(ts, device_id, mode, topic, has_image, model, ok, ms, cached) VALUES(?,?,?,?,?,?,?,?,1)')
            ->execute([now_iso(), $deviceId, $mode, $topic, 0, 'cache', 1, 0]);
        json_out(['reply' => $hit, 'cached' => true, 'status' => $status]);
    }
}

// --- الحدود اليومية ---
if ($status['remaining'] <= 0) {
    json_out([
        'error'  => $status['premium']
            ? 'وصلت للحد اليومي. ارجع بكرا إن شاء الله.'
            : 'خلصت أسئلتك المجانية لليوم. فعّل بطاقة اشتراك لتكمل بدون توقف.',
        'limit'  => true,
        'status' => $status,
    ], 429);
}
$ipKey = 'ip:' . client_ip();
if (usage_get($ipKey) >= (int)cfg('ip_daily_limit')) {
    json_out(['error' => 'عدد كبير من الطلبات من هذه الشبكة اليوم.', 'limit' => true], 429);
}

// --- بناء المحادثة لـ Gemini ---
$turns = array_slice($messages, -1 * max(2, (int)cfg('history_turns')));
$contents = [];
foreach ($turns as $m) {
    $role = ($m['role'] ?? '') === 'assistant' ? 'model' : 'user';
    $text = trim((string)($m['text'] ?? ''));
    if ($text === '') continue;
    $text = mb_substr($text, 0, 6000);
    // Gemini يحتاج تناوب الأدوار؛ ندمج الرسائل المتتالية من نفس الطرف
    if ($contents && end($contents)['role'] === $role) {
        $contents[count($contents) - 1]['parts'][0]['text'] .= "\n\n" . $text;
    } else {
        $contents[] = ['role' => $role, 'parts' => [['text' => $text]]];
    }
}
if (!$contents || end($contents)['role'] !== 'user') {
    if (!$image) json_out(['error' => 'آخر رسالة يجب أن تكون من الطالب.'], 400);
    $contents[] = ['role' => 'user', 'parts' => [['text' => 'حل التمرين الموجود في الصورة.']]];
}
if (($contents[0]['role'] ?? '') === 'model') {
    array_shift($contents);
}

if ($image) {
    $mime = (string)($image['mime'] ?? '');
    $data = (string)($image['data'] ?? '');
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)
        || strlen($data) > 6_000_000 || !preg_match('/^[A-Za-z0-9+\/=]+$/', $data)) {
        json_out(['error' => 'الصورة غير صالحة أو كبيرة جداً.'], 400);
    }
    $contents[count($contents) - 1]['parts'][] = ['inline_data' => ['mime_type' => $mime, 'data' => $data]];
}

// --- الاتصال ---
$t0 = microtime(true);
$model = null;
$ok = 0;
try {
    [$reply, $model] = gemini_reply(system_prompt($mode, $topic, $context, $solutionAllowed), $contents);
    $ok = 1;
    if ($fullKey) {
        db()->prepare('INSERT OR REPLACE INTO cache(key, reply, created_at, hits) VALUES(?,?,?,0)')
            ->execute([$fullKey, $reply, now_iso()]);
    }
    usage_inc('d:' . $deviceId);
    usage_inc($ipKey);
} catch (Throwable $e) {
    error_log('[ustaz] ' . $e->getMessage());
    $reply = null;
    $errMsg = $e->getMessage();
}
db()->prepare('INSERT INTO log(ts, device_id, mode, topic, has_image, model, ok, ms) VALUES(?,?,?,?,?,?,?,?)')
    ->execute([now_iso(), $deviceId, $mode, $topic, $image ? 1 : 0, $model, $ok,
        (int)((microtime(true) - $t0) * 1000)]);

if (!$ok) {
    // التفاصيل التقنية بتروح لسجل الأخطاء وللوحة الإدارة، والطالب بيشوف رسالة مفهومة
    $public = str_contains($errMsg, 'config.php')
        ? 'الأستاذ مش متاح هلق. جرّب بعد شوي، وإذا ضلّت المشكلة خبّر إدارة المنصة.'
        : 'الأستاذ مشغول هلق، جرّب بعد شوي.';
    json_out(['error' => $public], 503);
}

json_out(['reply' => $reply, 'status' => status_for($deviceId)]);
