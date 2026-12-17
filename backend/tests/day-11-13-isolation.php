<?php
declare(strict_types=1);

require_once __DIR__ . '/day-08-10-guard.php';

function scheduleTestDatabase(): PDO
{
    return day0810Database();
}
