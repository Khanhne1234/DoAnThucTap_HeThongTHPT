<?php
declare(strict_types=1);

namespace App\Database;

use PDO;

final class Connection
{
    public static function open(): PDO
    {
        $configDir = dirname(__DIR__, 2) . '/config';
        $local = $configDir . '/database.local.php';
        $config = require (is_file($local) ? $local : $configDir . '/database.example.php');
        foreach ($config as $key => $default) {
            $override = getenv('THPT_DB_' . strtoupper($key));
            if ($override !== false) {
                $config[$key] = $override;
            }
        }

        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $config['host'], $config['port'], $config['database']);
        return new PDO($dsn, $config['username'], $config['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 3,
        ]);
    }
}
