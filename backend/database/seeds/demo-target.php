<?php
declare(strict_types=1);

use App\Database\Connection;

/** A demo seed may only write to the local development database or an owned test run. */
function demoTarget(): PDO
{
    $root = dirname(__DIR__, 2);
    $local = $root . '/config/database.local.php';
    $config = require (is_file($local) ? $local : $root . '/config/database.example.php');
    $host = getenv('THPT_DB_HOST');
    $name = getenv('THPT_DB_DATABASE');
    $host = strtolower((string) ($host === false ? $config['host'] : $host));
    $name = $name === false ? $config['database'] : $name;
    if (PHP_SAPI === 'cli' && getenv('THPT_SEED_DEMO') === '1' && in_array($host, ['localhost', '127.0.0.1', '::1'], true)) {
        if (getenv('APP_ENV') === 'development' && $name === 'thpt_management') {
            require_once $root . '/src/Database/Connection.php';
            return Connection::open();
        }
        if (getenv('APP_ENV') === 'test') {
            require_once $root . '/tests/day-08-10-guard.php';
            return day0810Database();
        }
    }
    fwrite(STDERR, "Demo seeding requires the opted-in local development database or an active test-db-run.\n");
    exit(1);
}
