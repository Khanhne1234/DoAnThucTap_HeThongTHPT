<?php
declare(strict_types=1);
// Isolated test entry point: never loaded by the normal public router.
if (PHP_SAPI !== 'cli-server' || !is_dir((string)getenv('THPT_TEST_MAILBOX'))) exit;
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
try {
    $pdo = App\Database\Connection::open();
    requireAuthTestDatabase($pdo, ['thpt_day06_test']);
    if (preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', (string)getenv('THPT_DB_DATABASE'), $matches)) {
        authTestSessionDirectory('');
        $expected = dirname(__DIR__) . '/storage/private/test-db-runs/' . $matches[1] . '-mailbox';
        if (!is_dir($expected) || realpath((string)getenv('THPT_TEST_MAILBOX')) !== realpath($expected)) throw new RuntimeException('Invalid test mailbox');
        if (parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) === '/__test_identity') {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['database'=>getenv('THPT_DB_DATABASE')], JSON_THROW_ON_ERROR);
            exit;
        }
    }
} catch (Throwable $e) { http_response_code(503); exit; }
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
