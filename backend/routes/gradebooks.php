<?php
declare(strict_types=1);

use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Grades\Gradebooks;

return static function (string $path): array {
    if ($path === '/api/gradebooks') {
        return ['GET' => static fn() => [200, 'ok', 'Gradebooks', Gradebooks::listing(Authenticate::user(), $_GET)]];
    }
    if (preg_match('#^/api/gradebooks/config/([1-9][0-9]{0,17})(/history)?$#D', $path, $configMatch)) {
        $classId = (int) $configMatch[1];
        if (isset($configMatch[2])) {
            return ['GET' => static fn() => [200, 'ok', 'Grade configuration history',
                Gradebooks::configurationHistory(Authenticate::user(), $classId, $_GET)]];
        }
        return [
            'GET' => static fn() => [200, 'ok', 'Grade configuration', Gradebooks::configuration(Authenticate::user(), $classId)],
            'PUT' => static function () use ($classId): array {
                $user = Authenticate::user();
                Session::checkCsrf();
                if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') throw new HttpException(400, 'VALIDATION_ERROR');
                $raw = file_get_contents('php://input', false, null, 0, 524289);
                if ($raw === false || strlen($raw) > 524288) throw new HttpException(400, 'VALIDATION_ERROR');
                try { $body = json_decode($raw, true, 8, JSON_THROW_ON_ERROR); }
                catch (JsonException) { throw new HttpException(400, 'VALIDATION_ERROR'); }
                if (!is_array($body)) throw new HttpException(422, 'VALIDATION_ERROR');
                return [200, 'ok', 'Grade configuration', Gradebooks::saveConfiguration($user, $classId, $body)];
            },
        ];
    }
    if (!preg_match('#^/api/gradebooks/([1-9][0-9]{0,17})/([1-9][0-9]{0,17})/([1-9][0-9]{0,17})(/history|/summary|/qualitative)?$#D', $path, $match)) {
        return [];
    }
    $key = [(int) $match[1], (int) $match[2], (int) $match[3]];
    if (isset($match[4])) {
        if ($match[4] === '/summary') {
            return ['GET' => static fn() => [200, 'ok', 'Grade summary', Gradebooks::summary(Authenticate::user(), $key, $_GET)]];
        }
        if ($match[4] === '/qualitative') {
            return ['PUT' => static function () use ($key): array {
                $user = Authenticate::user();
                Session::checkCsrf();
                if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
                    throw new HttpException(400, 'VALIDATION_ERROR');
                }
                $raw = file_get_contents('php://input', false, null, 0, 524289);
                if ($raw === false || strlen($raw) > 524288) throw new HttpException(400, 'VALIDATION_ERROR');
                try {
                    $body = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    throw new HttpException(400, 'VALIDATION_ERROR');
                }
                if (!is_array($body)) throw new HttpException(422, 'VALIDATION_ERROR');
                return [200, 'ok', 'Qualitative assessments', Gradebooks::saveQualitative($user, $key, $body)];
            }];
        }
        return ['GET' => static fn() => [200, 'ok', 'Grade history', Gradebooks::history(Authenticate::user(), $key, $_GET)]];
    }
    return [
        'GET' => static fn() => [200, 'ok', 'Gradebook', Gradebooks::detail(Authenticate::user(), $key, $_GET)],
        'PUT' => static function () use ($key): array {
            $user = Authenticate::user();
            Session::checkCsrf();
            if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            $raw = file_get_contents('php://input', false, null, 0, 524289);
            if ($raw === false || strlen($raw) > 524288) {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            try {
                $body = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                throw new HttpException(400, 'VALIDATION_ERROR');
            }
            if (!is_array($body)) {
                throw new HttpException(422, 'VALIDATION_ERROR');
            }
            return [200, 'ok', 'Gradebook', Gradebooks::save($user, $key, $body)];
        },
    ];
};
