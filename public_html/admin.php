<?php
declare(strict_types=1);
require __DIR__ . '/api/lib.php';

session_start();
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');

if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: admin.php');
    exit;
}

if (($_POST['password'] ?? null) !== null) {
    usleep(400000); // يبطّئ التخمين
    if (hash_equals((string)cfg('admin_password'), (string)$_POST['password'])
        && cfg('admin_password') !== 'change-me-please') {
        $_SESSION['admin'] = true;
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
    } else {
        $loginError = cfg('admin_password') === 'change-me-please'
            ? 'غيّر كلمة السر الافتراضية في private/config.php أولاً.'
            : 'كلمة السر غير صحيحة.';
    }
}

$isAdmin = !empty($_SESSION['admin']);
$flash = null;
$newCodes = [];

if ($isAdmin && ($_POST['action'] ?? '') === 'generate'
    && hash_equals($_SESSION['csrf'] ?? '', (string)($_POST['csrf'] ?? ''))) {
    $count = max(1, min(500, (int)($_POST['count'] ?? 10)));
    $days  = max(1, min(400, (int)($_POST['days'] ?? 30)));
    $note  = mb_substr(trim((string)($_POST['note'] ?? '')), 0, 80);
    $st = db()->prepare('INSERT OR IGNORE INTO codes(code, days, created_at, note) VALUES(?,?,?,?)');
    while (count($newCodes) < $count) {
        $c = new_code();
        $st->execute([$c, $days, now_iso(), $note]);
        if ($st->rowCount()) $newCodes[] = $c;
    }
    $flash = "تم إنشاء {$count} كود لمدة {$days} يوم.";
}

if ($isAdmin && isset($_GET['csv'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="codes.csv"');
    echo "\xEF\xBB\xBF" . "code,days,note,created_at,redeemed_at\n";
    foreach (db()->query('SELECT * FROM codes ORDER BY created_at DESC') as $r) {
        echo "{$r['code']},{$r['days']},\"" . str_replace('"', '""', (string)$r['note']) . "\",{$r['created_at']},{$r['redeemed_at']}\n";
    }
    exit;
}
?>
<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>لوحة الإدارة</title>
<style>
  body{font-family:system-ui,"Segoe UI",Tahoma,sans-serif;background:#f6f5f1;color:#1f2a2e;margin:0;padding:24px}
  .wrap{max-width:900px;margin:auto}
  .card{background:#fff;border:1px solid #e4e1d8;border-radius:14px;padding:20px;margin-bottom:16px}
  h1{font-size:22px} h2{font-size:17px;margin-top:0}
  input,button{font:inherit;padding:8px 12px;border-radius:8px;border:1px solid #cfcabd}
  button{background:#1d6b57;color:#fff;border:0;cursor:pointer}
  table{width:100%;border-collapse:collapse;font-size:14px}
  td,th{padding:6px 8px;border-bottom:1px solid #eee;text-align:right}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
  .stat b{display:block;font-size:26px}
  code{direction:ltr;display:inline-block;font-size:15px}
  .err{color:#b3261e} .ok{color:#1d6b57}
  textarea{width:100%;height:140px;direction:ltr;font-family:monospace}
</style>
</head>
<body><div class="wrap">
<h1>لوحة إدارة <?= $h(cfg('app_name')) ?></h1>

<?php if (!$isAdmin): ?>
  <form class="card" method="post">
    <h2>تسجيل الدخول</h2>
    <?php if (!empty($loginError)): ?><p class="err"><?= $h($loginError) ?></p><?php endif; ?>
    <input type="password" name="password" placeholder="كلمة السر" autofocus>
    <button>دخول</button>
  </form>
<?php else:
  $pdo = db();
  $today = today();
  $msgsToday = (int)$pdo->query("SELECT COALESCE(SUM(count),0) FROM usage WHERE key LIKE 'd:%' AND day='{$today}'")->fetchColumn();
  $devToday  = (int)$pdo->query("SELECT COUNT(*) FROM usage WHERE key LIKE 'd:%' AND day='{$today}'")->fetchColumn();
  $subs      = (int)$pdo->query("SELECT COUNT(*) FROM subscriptions WHERE expires_at > '" . now_iso() . "'")->fetchColumn();
  $unused    = (int)$pdo->query("SELECT COUNT(*) FROM codes WHERE redeemed_by IS NULL")->fetchColumn();
  $errors    = (int)$pdo->query("SELECT COUNT(*) FROM log WHERE ok=0 AND ts >= datetime('now','-1 day')")->fetchColumn();
  $cacheHits = (int)$pdo->query("SELECT COALESCE(SUM(hits),0) FROM cache")->fetchColumn();
  $topTopics = $pdo->query("SELECT topic, COUNT(*) n FROM log WHERE ok=1 AND topic IS NOT NULL GROUP BY topic ORDER BY n DESC LIMIT 8")->fetchAll();
  $modes     = $pdo->query("SELECT mode, COUNT(*) n FROM log WHERE ok=1 GROUP BY mode ORDER BY n DESC")->fetchAll();
?>
  <p><a href="?logout=1">خروج</a></p>
  <?php $k = (string)cfg('gemini_api_key'); if ($k === '' || $k === 'PUT-YOUR-KEY-HERE') { ?>
  <div class="card" style="background:#fdecea;color:#b3261e">⚠️ مفتاح Gemini مش محطوط بـ private/config.php، فزر «علّقت؟» وصفحة «اسأل» ما بيشتغلوا.</div>
  <?php } ?>
  <div class="card stats">
    <div class="stat"><b><?= $msgsToday ?></b>رسائل اليوم</div>
    <div class="stat"><b><?= $devToday ?></b>أجهزة نشطة اليوم</div>
    <div class="stat"><b><?= $subs ?></b>اشتراكات فعّالة</div>
    <div class="stat"><b><?= $unused ?></b>أكواد غير مستخدمة</div>
    <div class="stat"><b class="<?= $errors ? 'err' : '' ?>"><?= $errors ?></b>أخطاء آخر 24 ساعة</div>
    <div class="stat"><b><?= $cacheHits ?></b>ردود من الذاكرة (بدون API)</div>
  </div>

  <form class="card" method="post">
    <h2>إنشاء بطاقات اشتراك</h2>
    <?php if ($flash): ?><p class="ok"><?= $h($flash) ?></p><?php endif; ?>
    <input type="hidden" name="action" value="generate">
    <input type="hidden" name="csrf" value="<?= $h($_SESSION['csrf']) ?>">
    العدد <input type="number" name="count" value="20" min="1" max="500" style="width:90px">
    المدة (أيام) <input type="number" name="days" value="30" min="1" max="400" style="width:90px">
    ملاحظة <input name="note" placeholder="مثلاً: مكتبة النور – حلب">
    <button>إنشاء</button>
    <?php if ($newCodes): ?>
      <p>الأكواد الجديدة (انسخها للطباعة):</p>
      <textarea readonly><?= $h(implode("\n", $newCodes)) ?></textarea>
    <?php endif; ?>
    <p><a href="?csv=1">تنزيل كل الأكواد CSV</a></p>
  </form>

  <div class="card">
    <h2>الدروس اللي بيعلق فيها الطلاب أكتر</h2>
    <table><tr><th>الدرس</th><th>عدد الأسئلة</th></tr>
    <?php foreach ($topTopics as $t): ?><tr><td><?= $h($t['topic']) ?></td><td><?= (int)$t['n'] ?></td></tr><?php endforeach; ?>
    </table>
    <h2 style="margin-top:16px">الأوضاع</h2>
    <table><tr><th>الوضع</th><th>العدد</th></tr>
    <?php foreach ($modes as $m): ?><tr><td><?= $h($m['mode']) ?></td><td><?= (int)$m['n'] ?></td></tr><?php endforeach; ?>
    </table>
  </div>
<?php endif; ?>
</div></body></html>
