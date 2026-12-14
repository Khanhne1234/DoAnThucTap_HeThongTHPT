<?php
declare(strict_types=1);

use App\Database\Connection;

return [
    '/api/health' => [
        'GET' => static fn() => [200, 'ok', 'PHP API đang hoạt động'],
    ],
    '/api/health/db' => [
        'GET' => static function (): array {
            try {
                $value = Connection::open()->query('SELECT 1')->fetchColumn();
                if ((int) $value === 1) {
                    return [200, 'ok', 'Đã kết nối cơ sở dữ liệu'];
                }
            } catch (Throwable) {
                // Only expose service availability to the caller.
            }
            return [503, 'error', 'Cơ sở dữ liệu không khả dụng'];
        },
    ],
];
