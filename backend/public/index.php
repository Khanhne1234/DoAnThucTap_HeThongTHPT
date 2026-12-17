<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'App\\')) {
            $file = dirname(__DIR__) . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
            if (is_file($file)) {
                require_once $file;
            }
        }
    });
    require_once dirname(__DIR__) . '/src/Database/Connection.php';
    $routes = array_merge(require dirname(__DIR__) . '/routes/api.php', require dirname(__DIR__) . '/routes/auth.php', require dirname(__DIR__) . '/routes/security.php');
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $methods = $routes[$path] ?? [];
    if (!$methods && is_string($path) && str_starts_with($path, '/api/documents')) {
        $resolveDocuments = require dirname(__DIR__) . '/routes/documents.php';
        $methods = $resolveDocuments($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/leave-requests')) {
        $resolveLeaveRequests = require dirname(__DIR__) . '/routes/leave-requests.php';
        $methods = $resolveLeaveRequests($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/management-report')) {
        $resolveManagementReport = require dirname(__DIR__) . '/routes/management-report.php';
        $methods = $resolveManagementReport($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/homeroom-tracking')) {
        $resolveHomeroomTracking = require dirname(__DIR__) . '/routes/homeroom-tracking.php';
        $methods = $resolveHomeroomTracking($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/learning-results')) {
        $resolveLearningResults = require dirname(__DIR__) . '/routes/learning-results.php';
        $methods = $resolveLearningResults($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/grade-workflows')) {
        $resolveGradeWorkflow = require dirname(__DIR__) . '/routes/grade-workflows.php';
        $methods = $resolveGradeWorkflow($path);
    }
    if (!$methods && is_string($path) && str_starts_with($path, '/api/gradebooks')) {
        $resolveGradebooks = require dirname(__DIR__) . '/routes/gradebooks.php';
        $methods = $resolveGradebooks($path);
    }
    if (!$methods && is_string($path) && str_contains($path, '/attendance')) {
        $resolveAttendance = require dirname(__DIR__) . '/routes/attendance.php';
        $methods = $resolveAttendance($path);
    }
    if (!$methods && is_string($path)) {
        $resolveScheduleRequests = require dirname(__DIR__) . '/routes/schedule-requests.php';
        $methods = $resolveScheduleRequests($path);
    }
    if (!$methods && is_string($path)) {
        $resolveTimetables = require dirname(__DIR__) . '/routes/timetables.php';
        $methods = $resolveTimetables($path);
    }
    if (!$methods && is_string($path)) {
        $resolveCatalog = require dirname(__DIR__) . '/routes/catalog.php';
        $methods = $resolveCatalog($path);
    }
    if (!$methods && is_string($path)) {
        $resolveAssignments = require dirname(__DIR__) . '/routes/assignments.php';
        $methods = $resolveAssignments($path);
    }
    if (!$methods && is_string($path)) {
        $resolveClasses = require dirname(__DIR__) . '/routes/classes.php';
        $methods = $resolveClasses($path);
    }
    if (!$methods && is_string($path)) {
        $resolveTeachers = require dirname(__DIR__) . '/routes/teachers.php';
        $methods = $resolveTeachers($path);
    }
    if (!$methods && is_string($path)) {
        $resolveProfiles = require dirname(__DIR__) . '/routes/profiles.php';
        $methods = $resolveProfiles($path);
    }
    $method = $_SERVER['REQUEST_METHOD'];

    if (!$methods) {
        $result = [404, 'error', 'Không tìm thấy đường dẫn API'];
    } elseif (!isset($methods[$method])) {
        header('Allow: ' . implode(', ', array_keys($methods)));
        $result = [405, 'error', 'Phương thức không được hỗ trợ'];
    } else {
        $result = $methods[$method]();
    }
} catch (App\Http\HttpException $exception) {
    $result = [$exception->status, 'error', $exception->getMessage()];
    if (preg_match('/^[A-Z_]+$/D', $exception->getMessage())) {
        $result[3] = ['code' => $exception->getMessage()] + $exception->details;
    }
} catch (PDOException) {
    $result = [503, 'error', 'Dịch vụ dữ liệu không khả dụng'];
} catch (Throwable) {
    $result = [500, 'error', 'API không thể xử lý yêu cầu'];
}

[$code, $status, $message] = $result;
http_response_code($code);
$body = ['status' => $status, 'message' => $message];
if (isset($result[3])) {
    $body['data'] = $result[3];
}
echo json_encode($body, JSON_UNESCAPED_UNICODE);
