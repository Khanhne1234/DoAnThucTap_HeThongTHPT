<?php
declare(strict_types=1);
// Invoked as a child of test-db-run.php. Never targets a legacy or application DB.
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
$pdo = App\Database\Connection::open();
requireAuthTestDatabase($pdo, []);
$only = $argv[1] ?? 'all';
if (!in_array($only, ['all', 'otp'], true)) throw new RuntimeException('Usage: auth-per-run.php [all|otp]');
$name = (string)getenv('THPT_DB_DATABASE');
preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', $name, $matches);
$id = $matches[1];
$sessionDirectory = dirname(__DIR__) . '/storage/private/test-db-runs/' . $id . '-sessions';
if (!mkdir($sessionDirectory, 0700)) throw new RuntimeException('Could not create per-run session directory.');
$mailbox = dirname(__DIR__) . '/storage/private/test-db-runs/' . $id . '-mailbox';
if (!mkdir($mailbox, 0700)) throw new RuntimeException('Could not create per-run mailbox.');
$env = getenv();
$env['THPT_SESSION_PATH'] = $sessionDirectory;
$env['THPT_TEST_MAILBOX'] = $mailbox;
$env['THPT_GOOGLE_CLIENT_ID'] = 'test.apps.googleusercontent.com';
$env['THPT_GOOGLE_CLIENT_SECRET'] = 'local-test-only';
$env['THPT_GOOGLE_REDIRECT_URI'] = 'http://127.0.0.1:5173/api/auth/google/callback';
$env['THPT_APP_ORIGIN'] = 'http://127.0.0.1:5173';
if (!isset($env['THPT_TEST_OPENSSL_CONFIG']) && is_file('C:/xampp1/apache/conf/openssl.cnf')) $env['THPT_TEST_OPENSSL_CONFIG'] = 'C:/xampp1/apache/conf/openssl.cnf';

function runAuthTest(string $script, string $portVariable, array $env, string $database, bool $otp = false): void
{
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
    if (!$socket) throw new RuntimeException('Cannot allocate test port');
    $address = stream_socket_get_name($socket, false);
    $port = (int)substr(strrchr($address, ':'), 1);
    fclose($socket);
    $env[$portVariable] = (string)$port;
    $null = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
    $descriptors = [0=>['file',$null,'r'], 1=>['file',$null,'a'], 2=>['file',$null,'a']];
    $router = $otp ? 'tests/day-06-router.php' : 'tests/auth-test-router.php';
    $server = proc_open([PHP_BINARY, '-S', '127.0.0.1:' . $port, '-t', 'public', $router], $descriptors, $pipes, dirname(__DIR__), $env, ['bypass_shell'=>true]);
    if (!is_resource($server)) throw new RuntimeException('Cannot start test server');
    try {
        $ready = false;
        for ($i=0; $i<60; $i++) {
            if (!proc_get_status($server)['running']) break;
            $raw = @file_get_contents('http://127.0.0.1:' . $port . '/__test_identity', false, stream_context_create(['http'=>['timeout'=>1]]));
            $value = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($value) && ($value['database'] ?? null) === $database) { $ready = true; break; }
            usleep(100000);
        }
        if (!$ready) throw new RuntimeException('Test server not ready or database identity mismatch');
        $child = proc_open([$otp ? 'node' : PHP_BINARY, $script], [0=>['file',$null,'r'], 1=>STDOUT, 2=>STDERR], $pipes, dirname(__DIR__), $env, ['bypass_shell'=>true]);
        if (!is_resource($child) || proc_close($child) !== 0) throw new RuntimeException('Authentication regression failed: ' . $script);
    } finally { proc_terminate($server); proc_close($server); }
}

try {
    $guard = proc_open([PHP_BINARY, 'tests/auth-guard-check.php'], [0=>['file',PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null','r'], 1=>STDOUT, 2=>STDERR], $pipes, dirname(__DIR__), $env, ['bypass_shell'=>true]);
    if (!is_resource($guard) || proc_close($guard) !== 0) throw new RuntimeException('Test guard verification failed');
    if ($only === 'all') {
        runAuthTest('tests/day-03.php', 'THPT_AUTH_TEST_PORT', $env, $name);
        runAuthTest('tests/day-05-google.php', 'THPT_GOOGLE_TEST_PORT', $env, $name);
    }
    runAuthTest('tests/day-06-http.cjs', 'THPT_OTP_TEST_PORT', $env, $name, true);
} finally {
    // Only files generated inside these two per-run directories are disposable.
    // Drop mock OTP and session data even after failure; diagnostic log stays private.
    foreach ([$sessionDirectory => '/\Asess_[A-Za-z0-9,-]+\z/', $mailbox => '/\A(?:[a-f0-9]{64}|offline)\z/'] as $directory => $pattern) {
        foreach (new DirectoryIterator($directory) as $entry) {
            if (!$entry->isFile() || $entry->isLink() || !preg_match($pattern, $entry->getFilename())) continue;
            if (dirname((string)realpath($entry->getPathname())) === realpath($directory)) unlink($entry->getPathname());
        }
    }
    @rmdir($sessionDirectory);
    @rmdir($mailbox);
}
