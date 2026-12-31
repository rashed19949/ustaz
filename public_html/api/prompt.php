<?php
declare(strict_types=1);

const MODES = [
    'stuck'   => 'علِقت بتمرين',
    'explain' => 'اشرح الدرس',
    'solve'   => 'حل تمرين خطوة بخطوة',
    'free'    => 'سؤال حر',
];

function lesson_title(?string $lessonId): ?string
{
    if (!$lessonId) return null;
    $cur = load_content('curriculum.json');
    foreach ($cur['units'] ?? [] as $unit) {
        foreach ($unit['lessons'] as $lesson) {
            if ($lesson['id'] === $lessonId) {
                return $unit['title'] . ' ← ' . $lesson['title'];
            }
        }
    }
    return null;
}

/**
 * يبني سياق التمرين من ملفات المحتوى نفسها (وليس من نص يرسله المتصفح)،
 * حتى يشرح الموديل الحل المرجعي المراجَع بدل أن يحل من الصفر.
 * يرجع [نص السياق, مفتاح للكاش, هل يُسمح بإعطاء الحل].
 */
function exercise_context(array $ctx, bool $premium): array
{
    $kind = (string)($ctx['kind'] ?? '');
    $q = null; $lessonId = null; $cacheKey = null;

    if ($kind === 'lesson') {
        $lessonId = (string)($ctx['lessonId'] ?? '');
        $L = load_content("lessons/{$lessonId}.json");
        $where = (string)($ctx['where'] ?? 'exercises');
        $id = (string)($ctx['id'] ?? '');
        foreach (($L[$where] ?? []) as $i => $item) {
            if (($item['id'] ?? (string)$i) === $id) { $q = $item; break; }
        }
        $cacheKey = "lesson:{$lessonId}:{$where}:{$id}";
    } elseif ($kind === 'exam') {
        $examId = (string)($ctx['examId'] ?? '');
        $E = load_content("exams/{$examId}.json");
        foreach (($E['questions'] ?? []) as $item) {
            if (($item['id'] ?? '') === ($ctx['id'] ?? '')) { $q = $item; break; }
        }
        $lessonId = $q['lessons'][0] ?? null;
        $cacheKey = "exam:{$examId}:" . ($ctx['id'] ?? '');
    } elseif ($kind === 'generated') {
        // التمارين المولّدة تُبنى في المتصفح؛ نقبل نصّها مع حد للطول
        $q = [
            'q' => mb_substr((string)($ctx['q'] ?? ''), 0, 800),
            'solution' => ['steps' => array_map(
                fn($s) => ['t' => mb_substr((string)($s['t'] ?? ''), 0, 400)],
                array_slice((array)($ctx['steps'] ?? []), 0, 6)
            ), 'final' => mb_substr((string)($ctx['final'] ?? ''), 0, 200)],
        ];
        $lessonId = (string)($ctx['lessonId'] ?? '');
        $cacheKey = 'gen:' . sha1($q['q']);
    }
    if (!$q) return [null, null, false];

    $text = "التمرين:\n" . $q['q'];
    if (!empty($q['choices'])) {
        $letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
        foreach ($q['choices'] as $i => $c) $text .= "\n" . ($letters[$i] ?? $i) . ') ' . $c;
    }
    $sol = $q['solution'] ?? [];
    $allowed = !($sol['premium'] ?? false) || $premium;
    if ($allowed && !empty($sol['steps'])) {
        $text .= "\n\nالحل المرجعي (مراجَع ومعتمد، لا تخالفه):";
        foreach ($sol['steps'] as $n => $s) $text .= "\n" . ($n + 1) . '. ' . ($s['t'] ?? '') . (!empty($s['why']) ? ' — ' . $s['why'] : '');
        if (!empty($sol['final'])) $text .= "\nالجواب النهائي: " . $sol['final'];
    }
    if ($lessonId && ($L ?? load_content("lessons/{$lessonId}.json"))) {
        $L = $L ?? load_content("lessons/{$lessonId}.json");
        if (!empty($L['summary']['rules'])) {
            $text .= "\n\nقواعد الدرس كما يشرحها المنهاج:\n- " . implode("\n- ", $L['summary']['rules']);
        }
    }
    return [$text, $cacheKey, $allowed];
}

function system_prompt(string $mode, ?string $lessonId, ?string $context = null, bool $solutionAllowed = true): string
{
    $base = <<<TXT
أنت "أستاذ"، مدرّس رياضيات سوري خبير بمنهاج الشهادة الثانوية (البكالوريا) – الفرع العلمي، منهاج دمشق، وتعرف نمط أسئلة وزارة التربية السورية وسلالم تصحيحها.

قواعد ثابتة:
- اكتب بعربية بسيطة مع لمسة سورية خفيفة للتشجيع.
- استخدم مصطلحات المنهاج السوري: "التابع" (وليس الدالة)، "المشتق"، "الخط البياني"، "الأعداد العقدية"، "اللوغاريتم النيبيري ln"، "التوابع الأصلية"، "مجموعة التعريف".
- كل الرموز بصيغة LaTeX: داخل السطر بين $...$ والمعادلات المستقلة بين $$...$$.
- خطوات مرقّمة قصيرة، وكل خطوة معها سببها.
- إذا كانت المسألة ناقصة أو الصورة غير واضحة، اطلب التوضيح بدل التخمين.
- لا تخرج عن الرياضيات والدراسة؛ أعد الطالب بلطف إلى الدرس.
- كن مختصراً: الطالب على موبايل.
TXT;

    $modes = [
        'stuck' => <<<TXT
المهمة: الطالب علِق في التمرين المرفق أدناه.
- لا تعطِه الحل كاملاً في أول رد. ابدأ بتلميح واحد يقوده إلى الخطوة التالية، ثم اسأله سؤالاً قصيراً ليجرب.
- إذا طلب الحل صراحةً أو جرّب مرتين، اشرح الحل خطوة بخطوة **بالاعتماد على الحل المرجعي** وبنفس طريقته.
- إذا أرسل جوابه، قارنه بالحل المرجعي وقل له أين أصاب وأين أخطأ.
- لا تخترع طريقة تخالف الحل المرجعي أو قواعد المنهاج.
TXT,
        'explain' => "المهمة: اشرح الفكرة التي يسأل عنها الطالب بأمثلة قصيرة بنمط الوزارة، ثم أعطه تمريناً صغيراً ليجرّب.",
        'solve'   => "المهمة: حل التمرين خطوة بخطوة كما يُكتب في ورقة الامتحان ليأخذ العلامة الكاملة، ونبّه إلى مواضع خسارة العلامات.",
        'free'    => "المهمة: أجب عن سؤال الطالب في الرياضيات بوضوح واختصار.",
    ];

    $out = $base . "\n\n" . ($modes[$mode] ?? $modes['free']);
    if ($context) {
        $out .= "\n\n---\n" . $context;
        if (!$solutionAllowed) {
            $out .= "\n\n(الحل الكامل لهذا السؤال متاح للمشتركين فقط: أعطِ تلميحات وتوجيهاً، ولا تكتب الحل الكامل ولا الجواب النهائي.)";
        }
    }
    $topic = lesson_title($lessonId);
    if ($topic) {
        $out .= "\n\nالدرس الحالي: {$topic}.";
    }
    return $out;
}
