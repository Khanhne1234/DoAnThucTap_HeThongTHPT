<?php
declare(strict_types=1);

return [
    'host' => 'smtp.gmail.com',
    'port' => 587,
    'encryption' => 'starttls', // starttls or smtps
    'username' => '',
    'password' => '', // SMTP app password, not Google OAuth client secret
    'from_email' => '',
    'from_name' => 'THPT Tự Do',
    'otp_key' => '', // Generate once: php bin/setup-mail.php
];
