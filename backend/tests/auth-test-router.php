<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli-server') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
try {
    $pdo = App\Database\Connection::open();
    requireAuthTestDatabase($pdo, []);
    authTestSessionDirectory('');
} catch (Throwable $error) { http_response_code(503); exit; }
if (parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) === '/__test_identity') {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['database'=>getenv('THPT_DB_DATABASE')], JSON_THROW_ON_ERROR);
    exit;
}
require dirname(__DIR__) . '/public/index.php';
