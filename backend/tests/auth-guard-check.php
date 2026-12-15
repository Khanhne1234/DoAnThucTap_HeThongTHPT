<?php
declare(strict_types=1);
// Run only inside the utility-owned temporary database.
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
$pdo = App\Database\Connection::open();
requireAuthTestDatabase($pdo, []);
echo "PASS active owned database accepted\n";
$original = getenv('THPT_DB_DATABASE');
putenv('THPT_DB_DATABASE=thpt_management');
try {
    requireAuthTestDatabase($pdo, ['thpt_day03_test']);
    throw new RuntimeException('Main database accepted');
} catch (RuntimeException $e) {
    if ($e->getMessage() === 'Main database accepted') throw $e;
    echo "PASS mismatched main database rejected\n";
} finally { putenv('THPT_DB_DATABASE=' . $original); }
$pdo->beginTransaction();
try {
    $pdo->exec("UPDATE __test_run_owner SET token_hash='invalid' WHERE id=1");
    try {
        requireAuthTestDatabase($pdo, []);
        throw new RuntimeException('Mismatched marker accepted');
    } catch (RuntimeException $e) {
        if ($e->getMessage() === 'Mismatched marker accepted') throw $e;
        echo "PASS mismatched ownership marker rejected\n";
    }
} finally { $pdo->rollBack(); }
try {
    requireAuthTestServer(8000);
    throw new RuntimeException('Wrong server accepted');
} catch (RuntimeException $e) {
    if ($e->getMessage() === 'Wrong server accepted') throw $e;
    echo "PASS non-test HTTP server rejected\n";
}
