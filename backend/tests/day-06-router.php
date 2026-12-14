<?php
declare(strict_types=1);
// Isolated test entry point: never loaded by the normal public router.
if (PHP_SAPI !== 'cli-server' || getenv('THPT_DB_DATABASE') !== 'thpt_day06_test' || !is_dir((string)getenv('THPT_TEST_MAILBOX'))) exit;
final class DaySixMailbox {
    public static function config(): array { return ['otp_key'=>hash('sha256','test mailbox key; not a production secret')]; }
    public static function send(string $to,string $subject,string $body): void {
        $dir = getenv('THPT_TEST_MAILBOX');
        if (!preg_match('/^d6-[a-f0-9]+@example\.invalid$/D',$to) || is_file($dir.'/offline')) {
            throw new App\Http\HttpException(503,'MAIL_UNAVAILABLE');
        }
        if (!preg_match('/\b[0-9]{6}\b/',$body,$matches)) throw new RuntimeException();
        file_put_contents($dir.'/'.hash('sha256',$to),$matches[0],LOCK_EX);
    }
}
class_alias(DaySixMailbox::class,'App\Modules\Auth\EmailService');
require dirname(__DIR__).'/public/index.php';
