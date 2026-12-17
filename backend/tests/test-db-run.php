<?php
declare(strict_types=1);

// Isolated lifecycle for test databases and temporary runtime artifacts.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

function fail(string $message): never { fwrite(STDERR, $message . PHP_EOL); exit(1); }
function quotedDb(string $name): string {
    if (!preg_match('/\Athpt_tmp_[a-f0-9]{24}\z/', $name)) { throw new RuntimeException('Invalid disposable database name.'); }
    return '`' . $name . '`';
}
function connect(): PDO {
    $dir = dirname(__DIR__) . '/config';
    $file = is_file($dir . '/database.local.php') ? $dir . '/database.local.php' : $dir . '/database.example.php';
    $config = require $file;
    foreach ($config as $key => $value) {
        $env = getenv('THPT_DB_' . strtoupper($key));
        if ($env !== false) { $config[$key] = $env; }
    }
    if (!in_array(strtolower((string)$config['host']), ['localhost', '127.0.0.1', '::1'], true)) {
        throw new RuntimeException('Only a local database server is allowed.');
    }
    $port = filter_var($config['port'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]]);
    if ($port === false) { throw new RuntimeException('Invalid local database port.'); }
    $pdo = new PDO(sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $config['host'], $port), $config['username'], $config['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 3]);
    // Without PROCESS, PROCESSLIST may hide another user's active connection.
    $visible = false;
    foreach ($pdo->query('SHOW GRANTS')->fetchAll(PDO::FETCH_COLUMN) as $grant) {
        if (preg_match('/GRANT (.*?) ON \*\.\*/i', $grant, $match) && preg_match('/\b(ALL PRIVILEGES|PROCESS)\b/i', $match[1])) { $visible = true; }
    }
    if (!$visible) { throw new RuntimeException('Global PROCESS privilege is required to detect active connections; no changes made.'); }
    return $pdo;
}
function statePath(string $id): string {
    if (!preg_match('/\A[a-f0-9]{24}\z/', $id)) { throw new RuntimeException('Invalid run ID.'); }
    return dirname(__DIR__) . '/storage/private/test-db-runs/' . $id . '.json';
}
function acquire(PDO $pdo, string $id): bool {
    $query = $pdo->prepare('SELECT GET_LOCK(?, 0)');
    $query->execute(['thpt_tmp_' . $id]);
    return (int)$query->fetchColumn() === 1;
}
function marker(PDO $pdo, string $id, array $state): array {
    $db = 'thpt_tmp_' . $id;
    if (($state['database'] ?? null) !== $db || !isset($state['token']) || !is_string($state['token'])) { throw new RuntimeException('Invalid private ownership record.'); }
    $row = $pdo->query('SELECT token_hash, run_status FROM ' . quotedDb($db) . '.__test_run_owner WHERE id = 1')->fetch(PDO::FETCH_ASSOC);
    if (!$row || !hash_equals($row['token_hash'], hash('sha256', $state['token']))) { throw new RuntimeException('Ownership marker does not match.'); }
    return $row;
}
function connections(PDO $pdo, string $name): int {
    $query = $pdo->prepare('SELECT COUNT(*) FROM information_schema.PROCESSLIST WHERE DB = ? AND ID <> CONNECTION_ID()');
    $query->execute([$name]);
    return (int)$query->fetchColumn();
}
function privateState(string $id): array {
    $path = statePath($id);
    if (!is_file($path)) { throw new RuntimeException('Private ownership record not found.'); }
    $state = json_decode((string)file_get_contents($path), true, 16, JSON_THROW_ON_ERROR);
    if (!is_array($state)) { throw new RuntimeException('Invalid private ownership record.'); }
    return $state;
}
function executeChild(array $command, array $env, string $log): int {
    $process = proc_open($command, [0 => ['file', PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null', 'r'], 1 => ['file', $log, 'a'], 2 => ['redirect', 1]], $pipes, dirname(__DIR__), $env, ['bypass_shell' => true]);
    if (!is_resource($process)) { throw new RuntimeException('Could not start test process.'); }
    return proc_close($process);
}
function cleanup(PDO $pdo, string $id, array $state, bool $discardFailed = false): void {
    $name = 'thpt_tmp_' . $id;
    $row = marker($pdo, $id, $state);
    if ($row['run_status'] !== 'completed' && !($row['run_status'] === 'failed' && $discardFailed && is_file(dirname(statePath($id)) . '/' . $id . '.log'))) {
        throw new RuntimeException('Run is not completed; database retained for diagnostics.');
    }
    if (connections($pdo, $name) !== 0) { throw new RuntimeException('Database has active connections; retained.'); }
    $pdo->exec('DROP DATABASE ' . quotedDb($name));
    foreach (['-sessions', '-work'] as $suffix) {
        $root = realpath(dirname(statePath($id)));
        $directory = $root . DIRECTORY_SEPARATOR . $id . $suffix;
        if (!is_dir($directory) || realpath($directory) !== $directory || is_link($directory)) continue;
        foreach (new FilesystemIterator($directory) as $file) {
            if ($file->isFile() && !$file->isLink()) unlink($file->getPathname());
        }
        if (!(new FilesystemIterator($directory))->valid()) rmdir($directory);
    }
}

try {
    if (getenv('APP_ENV') !== 'test') { throw new RuntimeException('Set APP_ENV=test explicitly.'); }
    $action = $argv[1] ?? '';
    if (!in_array($action, ['run', 'preview', 'cleanup'], true)) {
        throw new RuntimeException('Usage: test-db-run.php run -- executable [args...] | preview RUN_ID | cleanup RUN_ID --execute');
    }
    $pdo = connect();
    if ($action === 'run') {
        if (($argv[2] ?? '') !== '--' || !isset($argv[3])) { throw new RuntimeException('Provide the test command after --.'); }
        $id = bin2hex(random_bytes(12));
        $name = 'thpt_tmp_' . $id;
        $path = statePath($id);
        $directory = dirname($path);
        if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) { throw new RuntimeException('Cannot create private run directory.'); }
        $state = ['database' => $name, 'token' => bin2hex(random_bytes(32)), 'created_utc' => gmdate('c')];
        $handle = fopen($path, 'x');
        if ($handle === false) { throw new RuntimeException('Cannot create private ownership record.'); }
        chmod($path, 0600);
        fwrite($handle, json_encode($state, JSON_THROW_ON_ERROR)); fclose($handle);
        if (!acquire($pdo, $id)) { throw new RuntimeException('Could not acquire run lock.'); }
        // No IF NOT EXISTS: never adopt or alter a pre-existing schema.
        $pdo->exec('CREATE DATABASE ' . quotedDb($name) . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        $pdo->exec('CREATE TABLE ' . quotedDb($name) . ".__test_run_owner (id TINYINT PRIMARY KEY, token_hash CHAR(64) NOT NULL, run_status VARCHAR(16) NOT NULL) ENGINE=InnoDB");
        $stmt = $pdo->prepare('INSERT INTO ' . quotedDb($name) . ".__test_run_owner VALUES (1, ?, 'active')");
        $stmt->execute([hash('sha256', $state['token'])]);
        $env = getenv();
        $env['THPT_DB_DATABASE'] = $name;
        $env['APP_ENV'] = 'test';
        $env['THPT_SESSION_PATH'] = $directory . '/' . $id . '-sessions';
        $env['THPT_TEST_WORK_DIR'] = $directory . '/' . $id . '-work';
        foreach ([$env['THPT_SESSION_PATH'], $env['THPT_TEST_WORK_DIR']] as $runDirectory) {
            if (!mkdir($runDirectory, 0700)) throw new RuntimeException('Could not create per-run runtime directory.');
        }
        $log = $directory . '/' . $id . '.log';
        echo 'RUN_ID=' . $id . PHP_EOL . 'DATABASE=' . $name . PHP_EOL . 'PRIVATE_LOG=' . $log . PHP_EOL;
        // The legacy migration runner uses one global schema lock even for
        // separate databases. Serialize our own migrations to avoid its
        // ten-second timeout when isolated test runs start together.
        if ((int)$pdo->query("SELECT GET_LOCK('thpt_tmp_migration_gate', 120)")->fetchColumn() !== 1) {
            file_put_contents($log, "Could not acquire migration gate.\n", FILE_APPEND);
            $migration = 1;
        } else {
            try { $migration = executeChild([PHP_BINARY, 'database/migrate.php'], $env, $log); }
            finally { $pdo->query("SELECT RELEASE_LOCK('thpt_tmp_migration_gate')"); }
        }
        $result = $migration === 0 ? executeChild(array_slice($argv, 3), $env, $log) : $migration;
        $status = $result === 0 ? 'completed' : 'failed';
        $pdo->exec('UPDATE ' . quotedDb($name) . ".__test_run_owner SET run_status = '" . $status . "' WHERE id = 1");
        if ($result !== 0) { echo "FAILED: database retained for diagnostics.\n"; exit(1); }
        cleanup($pdo, $id, $state);
        echo "PASS: disposable database removed; private diagnostic log retained.\n";
        exit(0);
    }
    $id = $argv[2] ?? '';
    $state = privateState($id);
    if ($action === 'cleanup' && ($argv[3] ?? '') !== '--execute') { throw new RuntimeException('Explicit --execute is required.'); }
    if (!acquire($pdo, $id)) { throw new RuntimeException('Run is active or locked; no changes made.'); }
    $row = marker($pdo, $id, $state);
    echo 'DATABASE=thpt_tmp_' . $id . PHP_EOL . 'STATUS=' . $row['run_status'] . PHP_EOL . 'CONNECTIONS=' . connections($pdo, 'thpt_tmp_' . $id) . PHP_EOL;
    if ($action === 'cleanup') { cleanup($pdo, $id, $state, in_array('--discard-failed', $argv, true)); echo "Removed verified disposable database; private diagnostic log retained.\n"; }
} catch (Throwable $e) {
    fail($e instanceof PDOException ? 'Database operation failed; no further changes made. Inspect private configuration and logs.' : $e->getMessage());
}
