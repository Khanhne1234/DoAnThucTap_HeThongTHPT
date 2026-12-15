<?php
declare(strict_types=1);

// Reject any other target before even opening a database connection.
function preflightScheduleTestDatabase(string $legacy): void
{
    $name = getenv('THPT_DB_DATABASE');
    if (PHP_SAPI !== 'cli' || !is_string($name)) exit(2);
    $configDir = dirname(__DIR__) . '/config';
    $file = is_file($configDir . '/database.local.php') ? $configDir . '/database.local.php' : $configDir . '/database.example.php';
    $config = require $file;
    $host = getenv('THPT_DB_HOST');
    if (!in_array(strtolower((string)($host === false ? $config['host'] : $host)), ['localhost', '127.0.0.1', '::1'], true)) exit(2);
    if ($name === $legacy) return;
    if (getenv('APP_ENV') !== 'test' || !preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', $name, $match)) exit(2);
    $stateFile = dirname(__DIR__) . '/storage/private/test-db-runs/' . $match[1] . '.json';
    $state = is_file($stateFile) ? json_decode((string)file_get_contents($stateFile), true) : null;
    if (!is_array($state) || ($state['database'] ?? '') !== $name || !is_string($state['token'] ?? null)) exit(2);
}

// Fixtures accept the legacy dedicated schema or an active, utility-owned run.
// Call after opening Connection and before any fixture reads or writes.
function requireScheduleTestDatabase(PDO $db, string $legacy): void
{
    $name = getenv('THPT_DB_DATABASE');
    if (PHP_SAPI !== 'cli' || $db->query('SELECT DATABASE()')->fetchColumn() !== $name) exit(2);
    $configDir = dirname(__DIR__) . '/config';
    $file = is_file($configDir . '/database.local.php') ? $configDir . '/database.local.php' : $configDir . '/database.example.php';
    $config = require $file;
    $host = getenv('THPT_DB_HOST');
    if (!in_array(strtolower((string)($host === false ? $config['host'] : $host)), ['localhost', '127.0.0.1', '::1'], true)) exit(2);
    if ($name === $legacy) return;
    if (getenv('APP_ENV') !== 'test' || !is_string($name) || !preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/', $name, $match)) exit(2);
    $stateFile = dirname(__DIR__) . '/storage/private/test-db-runs/' . $match[1] . '.json';
    $state = is_file($stateFile) ? json_decode((string)file_get_contents($stateFile), true) : null;
    if (!is_array($state) || ($state['database'] ?? '') !== $name || !is_string($state['token'] ?? null)) exit(2);
    try {
        $marker = $db->query('SELECT token_hash,run_status FROM __test_run_owner WHERE id=1')->fetch(PDO::FETCH_ASSOC);
        $stmt = $db->prepare('SELECT IS_USED_LOCK(?)');
        $stmt->execute([$name]);
        if (!$marker || $marker['run_status'] !== 'active' || !hash_equals($marker['token_hash'], hash('sha256', $state['token'])) || $stmt->fetchColumn() === null) exit(2);
    } catch (Throwable $e) { exit(2); }
}
