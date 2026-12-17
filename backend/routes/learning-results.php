<?php
declare(strict_types=1);

use App\Http\Middleware\Authenticate;
use App\Modules\Grades\PublishedResults;

return static function (string $path): array {
    if ($path === '/api/learning-results/children') {
        return ['GET' => static fn(): array => [200, 'ok', 'Linked students', PublishedResults::children(Authenticate::user())]];
    }
    if (!preg_match('#^/api/learning-results/(me|children/([1-9][0-9]{0,17}))/(periods|snapshots/([1-9][0-9]{0,17}))$#D', $path, $m)) return [];
    $child = $m[1] === 'me' ? null : (int) $m[2];
    if ($m[3] === 'periods') {
        return ['GET' => static fn(): array => [200, 'ok', 'Learning result periods', PublishedResults::periods(Authenticate::user(), $child)]];
    }
    return ['GET' => static fn(): array => [200, 'ok', 'Published learning result', PublishedResults::snapshot(Authenticate::user(), $child, (int) $m[4])]];
};
