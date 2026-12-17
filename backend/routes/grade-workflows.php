<?php
declare(strict_types=1);

use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Grades\GradeWorkflow;

return static function (string $path): array {
    if ($path === '/api/grade-workflows') {
        return ['GET' => static fn(): array => [200, 'ok', 'Grade workflows', GradeWorkflow::listing(Authenticate::user(), $_GET)]];
    }
    if (!preg_match('#^/api/grade-workflows/([1-9][0-9]{0,17})/([1-9][0-9]{0,17})(?:/(check|individual-plans|submit|approve|return|publish|snapshots/([1-9][0-9]{0,17})))?$#D', $path, $match)) return [];
    $semester = (int) $match[1];
    $class = (int) $match[2];
    $action = $match[3] ?? '';
    if ($action === '') {
        return ['GET' => static fn(): array => [200, 'ok', 'Grade workflow', GradeWorkflow::detail(Authenticate::user(), $semester, $class)]];
    }
    if ($action === 'check') {
        return ['GET' => static fn(): array => [200, 'ok', 'Grade workflow preflight', GradeWorkflow::check(Authenticate::user(), $semester, $class)]];
    }
    if (str_starts_with($action, 'snapshots/')) {
        return ['GET' => static fn(): array => [200, 'ok', 'Grade workflow snapshot', GradeWorkflow::readSnapshot(Authenticate::user(), $semester, $class, (int) $match[4])]];
    }
    $method = $action === 'individual-plans' ? 'PUT' : 'POST';
    return [$method => static function () use ($semester, $class, $action): array {
        $user = Authenticate::user();
        Session::checkCsrf();
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') throw new HttpException(400, 'VALIDATION_ERROR');
        $raw = file_get_contents('php://input', false, null, 0, 262145);
        if ($raw === false || strlen($raw) > 262144) throw new HttpException(400, 'VALIDATION_ERROR');
        try { $body = json_decode($raw, true, 12, JSON_THROW_ON_ERROR); }
        catch (JsonException) { throw new HttpException(400, 'VALIDATION_ERROR'); }
        if (!is_array($body)) throw new HttpException(422, 'VALIDATION_ERROR');
        $result = $action === 'individual-plans'
            ? GradeWorkflow::plans($user, $semester, $class, $body)
            : GradeWorkflow::transition($user, $semester, $class, $action, $body);
        return [200, 'ok', 'Grade workflow updated', $result];
    }];
};
