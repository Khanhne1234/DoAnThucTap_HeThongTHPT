<?php
declare(strict_types=1);

use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Attendance\Attendance;
use App\Modules\Auth\Session;

return static function (string $path): array {
    if ($path === '/api/attendance/report') {
        return ['GET' => static fn() => [200, 'ok', 'Attendance', Attendance::report(Authenticate::user(), $_GET)]];
    }
    if ($path === '/api/students/me/attendance') {
        return ['GET' => static fn() => [200, 'ok', 'Attendance', Attendance::report(Authenticate::user(), $_GET, 'student')]];
    }
    if (preg_match('#^/api/guardians/me/students/([1-9][0-9]{0,17})/attendance$#D', $path, $match)) {
        return ['GET' => static fn() => [200, 'ok', 'Attendance', Attendance::report(Authenticate::user(), $_GET, 'guardian', (int) $match[1])]];
    }
    if (!preg_match('#^/api/timetables/([1-9][0-9]{0,17})/attendance$#D', $path, $match)) {
        return [];
    }
    $id = (int) $match[1];
    return [
        'GET' => static fn() => [200, 'ok', 'Attendance', Attendance::register(Authenticate::user(), $id, $_GET['history_before'] ?? null)],
        'PUT' => static function () use ($id): array {
            $user = Authenticate::user();
            Session::checkCsrf();
            if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            $raw = file_get_contents('php://input', false, null, 0, 262145);
            if ($raw === false || strlen($raw) > 262144) {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            try {
                $body = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            if (!is_array($body)) {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            return [200, 'ok', 'Attendance', Attendance::save($user, $id, $body)];
        },
    ];
};
