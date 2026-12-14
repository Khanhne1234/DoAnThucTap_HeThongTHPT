<?php
declare(strict_types=1);

namespace App\Http\Middleware;

use App\Database\Connection;
use App\Http\HttpException;
use App\Modules\Auth\AuthService;
use App\Modules\Auth\Otp;
use App\Modules\Auth\Session;

final class Authenticate
{
    public static function user(): array
    {
        Session::start();
        if (!isset($_SESSION['user_id'])) {
            throw new HttpException(401, 'Vui lòng đăng nhập để tiếp tục');
        }
        $user = AuthService::user(Connection::open(), (int) $_SESSION['user_id'], $version);
        if (!$user || $version !== ($_SESSION['session_version'] ?? 1)) {
            Otp::cancel();
            Session::reset();
            throw new HttpException(401, 'Phiên đăng nhập không còn hợp lệ');
        }
        $_SESSION['last_activity'] = time();
        return $user;
    }
}
