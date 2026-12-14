<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
    require_once dirname(__DIR__) . '/src/Database/Connection.php';
    $routes = require dirname(__DIR__) . '/routes/api.php';
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $methods = $routes[$path] ?? [];
    $method = $_SERVER['REQUEST_METHOD'];

    if (!$methods) {
        $result = [404, 'error', 'Không tìm thấy đường dẫn API'];
    } elseif (!isset($methods[$method])) {
        header('Allow: ' . implode(', ', array_keys($methods)));
        $result = [405, 'error', 'Phương thức không được hỗ trợ'];
    } else {
        $result = $methods[$method]();
    }
} catch (Throwable) {
    $result = [500, 'error', 'API không thể xử lý yêu cầu'];
}

[$code, $status, $message] = $result;
http_response_code($code);
echo json_encode(['status' => $status, 'message' => $message], JSON_UNESCAPED_UNICODE);
