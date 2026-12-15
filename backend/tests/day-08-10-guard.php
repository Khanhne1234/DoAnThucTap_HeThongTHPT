<?php
declare(strict_types=1);

// Verify utility-owned temporary schemas, never trust a disposable-looking name alone.
function day0810Database(array $legacyNames, bool $allowCliServer = false): PDO
{
    if (PHP_SAPI !== 'cli' && !($allowCliServer && PHP_SAPI === 'cli-server')) throw new RuntimeException('CLI only');
    $name = getenv('THPT_DB_DATABASE');
    $temporary = is_string($name) && preg_match('/\Athpt_tmp_([a-f0-9]{24})\z/D', $name, $matches);
    if (!$temporary && !in_array($name, $legacyNames, true)) throw new RuntimeException('Unapproved test database');
    if ($temporary) {
        if (getenv('APP_ENV') !== 'test') throw new RuntimeException('Explicit test environment required');
        $configDir = dirname(__DIR__) . '/config';
        $configFile = is_file($configDir . '/database.local.php') ? $configDir . '/database.local.php' : $configDir . '/database.example.php';
        $config = require $configFile;
        $host = getenv('THPT_DB_HOST');
        if ($host === false) $host = $config['host'];
        if (!in_array(strtolower((string)$host), ['localhost','127.0.0.1','::1'], true)) throw new RuntimeException('Local server required');
        $file = dirname(__DIR__) . '/storage/private/test-db-runs/' . $matches[1] . '.json';
        if (!is_file($file)) throw new RuntimeException('Missing ownership record');
        $state = json_decode((string)file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);
        if (($state['database'] ?? null) !== $name || !is_string($state['token'] ?? null)) throw new RuntimeException('Invalid ownership record');
    }
    require_once dirname(__DIR__) . '/src/Database/Connection.php';
    $db = App\Database\Connection::open();
    if ($db->query('SELECT DATABASE()')->fetchColumn() !== $name) throw new RuntimeException('Unexpected database');
    if ($temporary) {
        $marker = $db->query('SELECT token_hash, run_status FROM __test_run_owner WHERE id=1')->fetch(PDO::FETCH_ASSOC);
        if (!$marker || $marker['run_status'] !== 'active' || !hash_equals($marker['token_hash'], hash('sha256', $state['token']))) throw new RuntimeException('Invalid ownership marker');
        $lock = $db->prepare('SELECT IS_USED_LOCK(?)');
        $lock->execute([$name]);
        if (!$lock->fetchColumn()) throw new RuntimeException('Test run lock absent');
    }
    return $db;
}

// Explicit probe used before starting HTTP servers.
if (realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    try {
        $db = day0810Database([]);
        if (($argv[1] ?? '') === '--drained') {
            $remaining = (int)$db->query('SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE DB = DATABASE() AND ID <> CONNECTION_ID()')->fetchColumn();
            exit($remaining === 0 ? 0 : 3);
        }
        echo "PASS isolated database guard\n";
    }
    catch (Throwable) { fwrite(STDERR, "Refused unsafe test database\n"); exit(2); }
}
