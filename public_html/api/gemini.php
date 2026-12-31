<?php
declare(strict_types=1);

/**
 * يرسل المحادثة إلى Gemini ويرجع [النص, اسم الموديل].
 * يجرّب الموديلات بالترتيب إذا كان الموديل غير موجود أو تجاوز الحد.
 */
function gemini_reply(string $system, array $contents): array
{
    if (cfg('mock')) {
        return [mock_reply($contents), 'mock'];
    }
    $key = (string)cfg('gemini_api_key');
    if ($key === '' || str_starts_with($key, 'PUT-')) {
        throw new RuntimeException('مفتاح Gemini غير مضبوط في private/config.php');
    }

    $payload = [
        'systemInstruction' => ['parts' => [['text' => $system]]],
        'contents'          => $contents,
        'generationConfig'  => [
            'temperature'     => 0.4,
            'maxOutputTokens' => 4096,
        ],
    ];
    $body = json_encode($payload, JSON_UNESCAPED_UNICODE);

    $lastError = 'خطأ غير معروف';
    foreach ((array)cfg('gemini_models') as $model) {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/'
            . rawurlencode($model) . ':generateContent';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 90,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $key,
            ],
        ]);
        $res = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);

        if ($res === false) {
            $lastError = 'تعذّر الاتصال بـ Gemini: ' . $err;
            continue;
        }
        $data = json_decode($res, true);
        if ($code === 200) {
            $parts = $data['candidates'][0]['content']['parts'] ?? [];
            $text = '';
            foreach ($parts as $p) {
                if (!empty($p['thought'])) continue; // تجاهل أجزاء التفكير الداخلي
                $text .= $p['text'] ?? '';
            }
            if (trim($text) === '') {
                $reason = $data['candidates'][0]['finishReason'] ?? ($data['promptFeedback']['blockReason'] ?? '');
                throw new RuntimeException('لم يصل رد من الموديل (' . $reason . ').');
            }
            return [$text, $model];
        }
        $lastError = "Gemini {$model}: HTTP {$code} " . ($data['error']['message'] ?? '');
        // 404 = موديل غير موجود، 429 = تجاوز الحد، 5xx = عطل مؤقت → جرّب التالي
        if (!in_array($code, [404, 429, 500, 503], true)) {
            break;
        }
    }
    throw new RuntimeException($lastError);
}

function mock_reply(array $contents): string
{
    $last = end($contents);
    $q = '';
    foreach ($last['parts'] ?? [] as $p) {
        $q .= $p['text'] ?? '[صورة]';
    }
    return "هذا **رد تجريبي** (وضع mock مفعّل).\n\nسؤالك كان: " . mb_substr($q, 0, 200)
        . "\n\n" . '1. نشتق التابع: $f(x)=x^2\ln x$ المعرّف على $]0,+\infty[$' . "\n"
        . '2. باستخدام قاعدة مشتق جداء تابعين:' . "\n"
        . '$$f\'(x)=2x\ln x + x^2\cdot\frac{1}{x}=2x\ln x + x$$' . "\n\n"
        . '**الجواب النهائي:** $f\'(x)=x(2\ln x+1)$';
}
