<?php
declare(strict_types=1);

return [
    'idle_seconds' => 1800,
    'cookie_name' => 'THPTSESSID',
    'session_path' => getenv('THPT_SESSION_PATH') ?: dirname(__DIR__) . '/storage/private/sessions',
    'login_window_seconds' => 900,
    'account_failure_limit' => 5,
    'ip_failure_limit' => 30,
];

