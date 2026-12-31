<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

$deviceId = valid_device($_GET['deviceId'] ?? null);
json_out([
    'appName'  => cfg('app_name'),
    'whatsapp' => cfg('contact_whatsapp'),
    'status'   => status_for($deviceId),
]);
