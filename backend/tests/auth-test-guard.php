<?php
declare(strict_types=1);

/** Restrict mutable authentication fixtures to their legacy DB or a live owned test run. */
function requireAuthTestDatabase(PDO $pdo, array $legacy): void
{
    $database = getenv('THPT_DB_DATABASE');
    if (!is_string($database) || $pdo->query('SELECT DATABASE()')->fetchColumn() !== $database) {
        throw new RuntimeException('An explicit matching test database is required.');
    }
    if (in_array($database, $legacy, true)) return;
    if (getenv('APP_ENV') !== 'test' || !preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', $database, $matches)) {
        throw new RuntimeException('This database is not an approved authentication test database.');
    }
    $id = $matches[1];
    $path = dirname(__DIR__) . '/storage/private/test-db-runs/' . $id . '.json';
    if (!is_file($path)) throw new RuntimeException('Test run ownership record not found.');
    $state = json_decode((string)file_get_contents($path), true, 16, JSON_THROW_ON_ERROR);
    if (!is_array($state) || ($state['database'] ?? null) !== $database || !is_string($state['token'] ?? null)) {
        throw new RuntimeException('Invalid test run ownership record.');
    }
    $owner = $pdo->query('SELECT token_hash,run_status FROM __test_run_owner WHERE id=1')->fetch(PDO::FETCH_ASSOC);
    $lock = $pdo->prepare('SELECT IS_USED_LOCK(?)');
    $lock->execute([$database]);
    if (!$owner || $owner['run_status'] !== 'active' || !hash_equals($owner['token_hash'], hash('sha256', $state['token'])) || $lock->fetchColumn() === null) {
        throw new RuntimeException('Test database ownership or active lock is invalid.');
    }
}

function authTestSessionDirectory(string $legacyPath): string
{
    $database = (string)getenv('THPT_DB_DATABASE');
    if (!preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', $database, $matches)) return $legacyPath;
    $expected = dirname(__DIR__) . '/storage/private/test-db-runs/' . $matches[1] . '-sessions';
    $actual = getenv('THPT_SESSION_PATH');
    if (!is_string($actual) || !is_dir($expected) || realpath($actual) !== realpath($expected)) {
        throw new RuntimeException('A private session directory specific to this test run is required.');
    }
    return $expected;
}

function requireAuthTestServer(int $port): void
{
    $database = (string)getenv('THPT_DB_DATABASE');
    if (!str_starts_with($database, 'thpt_tmp_')) return;
    $curl = curl_init('http://127.0.0.1:' . $port . '/__test_identity');
    curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER=>true, CURLOPT_CONNECTTIMEOUT=>2, CURLOPT_TIMEOUT=>3]);
    $raw = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $value = is_string($raw) ? json_decode($raw, true) : null;
    if ($status !== 200 || !is_array($value) || ($value['database'] ?? null) !== $database) {
        throw new RuntimeException('Test HTTP server does not identify this owned database.');
    }
}
