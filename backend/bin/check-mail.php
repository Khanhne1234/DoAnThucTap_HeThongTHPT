<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
require dirname(__DIR__) . '/src/Http/HttpException.php';
require dirname(__DIR__) . '/src/Modules/Auth/EmailService.php';
use App\Modules\Auth\EmailService;
$c = EmailService::config();
$missing = EmailService::missing($c);
if (!preg_match('/^[0-9a-f]{64}$/D', $c['otp_key'])) $missing[] = 'otp_key';
if ($missing) {
    fwrite(STDERR, 'Missing/invalid: ' . implode(', ', $missing) . PHP_EOL);
    exit(1);
}
try {
    $to = $argv[1] ?? null;
    if ($to !== null && !filter_var($to, FILTER_VALIDATE_EMAIL)) exit("Use a confirmed recipient address.\n");
    EmailService::smtp($to, 'THPT Tự Do — Kiểm tra email', 'Đây là email kiểm tra cấu hình gửi thư của trường. Thư không chứa mã OTP.');
    echo $to === null ? "SMTP TLS and authentication OK.\n" : "SMTP accepted test message; confirm delivery in the inbox.\n";
} catch (Throwable) {
    fwrite(STDERR, "SMTP failed. Check host, port, TLS trust, network and SMTP credentials.\n");
    exit(1);
}
