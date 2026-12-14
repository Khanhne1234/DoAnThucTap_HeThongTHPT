<?php
declare(strict_types=1);

// CLI only: never register this script as an HTTP route.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once dirname(__DIR__) . '/src/Database/Connection.php';

function schemaDefinition(string $sql): array
{
    // Compare every column, key, FK, CHECK and table option, ignoring only
    // MariaDB's formatting, integer display widths and next auto-increment value.
    $sql = strtolower(str_replace(chr(96), '', trim($sql)));
    $sql = preg_replace('/auto_increment=\d+\s*/', '', $sql);
    $sql = preg_replace('/\b(bigint|int|tinyint)\(\d+\)/', '$1', $sql);
    $sql = str_replace(['if not exists ', 'default charset', 'current_timestamp()', ' on delete restrict', ' on update restrict', ' default null'], ['', 'default character set', 'current_timestamp', '', '', ''], $sql);
    $sql = preg_replace("/default '([0-9]+)'/", 'default $1', $sql);
    $sql = preg_replace('/(?<!not) null(?=,|\s*\))/', '', $sql);
    $sql = preg_replace('/\s+/', '', $sql);
    $sql = rtrim($sql, ';');
    $start = strpos($sql, '(');
    $end = strrpos($sql, ')');
    $definitions = [];
    $depth = 0;
    $part = '';
    foreach (str_split(substr($sql, $start + 1, $end - $start - 1)) as $char) {
        if ($char === ',' && $depth === 0) {
            $definitions[] = $part;
            $part = '';
            continue;
        }
        $depth += ($char === '(' ? 1 : ($char === ')' ? -1 : 0));
        $part .= $char;
    }
    $definitions[] = $part;
    sort($definitions);
    return [substr($sql, 0, $start), $definitions, substr($sql, $end + 1)];
}

function migrate(PDO $pdo): void
{
    $locked = $pdo->query("SELECT GET_LOCK('thpt_day02_schema', 10)")->fetchColumn();
    if ((int) $locked !== 1) {
        throw new RuntimeException('Cannot acquire migration lock');
    }
    try {
        foreach (glob(__DIR__ . '/migrations/00[2-4]_*.sql') as $file) {
            $statements = array_filter(array_map('trim', explode(';', file_get_contents($file))));
            foreach ($statements as $sql) {
                if (!preg_match('/CREATE TABLE IF NOT EXISTS ([a-z_]+)/', $sql, $match)) {
                    throw new RuntimeException('Unexpected DDL');
                }
                $table = $match[1];
                $exists = $pdo->prepare('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?');
                $exists->execute([$table]);
                if (!(int) $exists->fetchColumn()) {
                    $pdo->exec($sql);
                    echo "CREATED $table\n";
                }
                $actual = $pdo->query("SHOW CREATE TABLE $table")->fetch(PDO::FETCH_NUM)[1];
                if (schemaDefinition($sql) !== schemaDefinition($actual)) {
                    throw new RuntimeException("Schema conflict: $table. Preserve data; inspect SHOW CREATE TABLE before continuing.");
                }
                echo "VERIFIED $table\n";
            }
        }
        $pdo->beginTransaction();
        try {
            $pdo->exec(file_get_contents(__DIR__ . '/seeds/001_roles.sql'));
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        echo "SEEDED roles\n";
    } finally {
        $pdo->query("SELECT RELEASE_LOCK('thpt_day02_schema')");
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    try {
        migrate(App\Database\Connection::open());
    } catch (Throwable $exception) {
        // Detailed PDO errors may include local connection information.
        fwrite(STDERR, $exception instanceof PDOException ? "Database operation failed; inspect configuration privately.\n" : $exception->getMessage() . "\n");
        exit(1);
    }
}
