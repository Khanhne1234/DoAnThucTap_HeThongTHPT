<?php
declare(strict_types=1);
// Only the isolated runner uses this local router; never send real email.
require __DIR__ . '/day-08-10-guard.php';
try { day0810Database([], true); } catch (Throwable) { http_response_code(403); exit; }
if (($_SERVER['REQUEST_URI'] ?? '') === '/api/__test/database') {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['database' => getenv('THPT_DB_DATABASE')], JSON_THROW_ON_ERROR);
    exit;
}
final class DayEightTestMailbox {
    public static function config(): array { return ['otp_key' => hash('sha256', 'day eight isolated test only')]; }
    public static function send(string $to, string $subject, string $body): void {
        if (!preg_match('/\Ad6-[a-f0-9]+@example\.invalid\z/D', $to)) throw new RuntimeException('Non-test address refused');
    }
}
class_alias(DayEightTestMailbox::class, App\Modules\Auth\EmailService::class);
require dirname(__DIR__) . '/public/index.php';
