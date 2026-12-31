<?php
// انسخ هذا الملف إلى config.php في نفس المجلد وعدّل القيم.
// هذا المجلد محمي بـ .htaccess ولا يمكن فتحه من المتصفح.
return [
    // اسم المنصة كما يظهر للطالب
    'app_name'        => 'أستاذ',

    // مفتاح Gemini من https://aistudio.google.com/apikey
    'gemini_api_key'  => 'PUT-YOUR-KEY-HERE',

    // الموديلات بالترتيب: إذا فشل الأول (غير موجود أو تجاوز الحد) يجرّب التالي
    'gemini_models'   => ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'],

    // true = ردود تجريبية بدون اتصال بـ Gemini (للتجربة المحلية فقط)
    'mock'            => false,

    // الحد المجاني: عدد الرسائل باليوم لكل جهاز
    'free_daily_limit'    => 10,
    // حد المشترك باليوم (حماية من الاستهلاك المفرط لـ API)
    'premium_daily_limit' => 150,
    // حد لكل عنوان IP باليوم (يمنع التحايل بمسح بيانات المتصفح)
    'ip_daily_limit'      => 300,

    // كلمة سر لوحة الإدارة admin.php — غيّرها!
    'admin_password'  => 'change-me-please',

    // رقم واتساب للتواصل وشراء البطاقات (يظهر للطالب)
    'contact_whatsapp' => '',

    // عدد الرسائل السابقة التي ترسل كسياق مع كل سؤال
    'history_turns'   => 12,
];
