<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

// يقدّم ملفات المحتوى، ويحذف الأجزاء المعلّمة "premium": true لغير المشتركين.
// مجلد content/ نفسه ممنوع من المتصفح (.htaccess) حتى لا تُقرأ الأجزاء المدفوعة مباشرة.

$f = (string)($_GET['f'] ?? '');
if (!preg_match('#^(curriculum|index|lessons/[a-z0-9-]+|exams/[a-z0-9-]+)\.json$#', $f)) {
    json_out(['error' => 'ملف غير معروف'], 404);
}
$path = CONTENT_DIR . '/' . $f;
if (!is_file($path)) {
    json_out(['error' => 'غير موجود'], 404);
}

$deviceId = (string)($_GET['deviceId'] ?? '');
$premium = preg_match('/^[a-zA-Z0-9-]{16,64}$/', $deviceId) && premium_until($deviceId) !== null;

$etag = '"' . md5($f . filemtime($path) . ($premium ? 'p' : 'f')) . '"';
header('ETag: ' . $etag);
header('Cache-Control: private, no-cache');
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}

$data = json_decode((string)file_get_contents($path), true);
if (!$premium) {
    $data = strip_premium($data);
}
json_out($data);

function strip_premium($node)
{
    if (!is_array($node)) return $node;
    if (($node['premium'] ?? false) === true) {
        return ['locked' => true];
    }
    foreach ($node as $k => $v) {
        $node[$k] = strip_premium($v);
    }
    return $node;
}
