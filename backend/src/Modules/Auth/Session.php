<?php
declare(strict_types=1);

namespace App\Modules\Auth;

final class Session
{
    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $config = require dirname(__DIR__, 3) . '/config/auth.php';
        if (!is_dir($config['session_path'])) {
            mkdir($config['session_path'], 0700, true);
        }
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.gc_maxlifetime', (string) $config['idle_seconds']);
        session_save_path($config['session_path']);
        session_name($config['cookie_name']);
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/api',
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
        if ((isset($_SESSION['user_id']) && time() - (int) ($_SESSION['last_activity'] ?? 0) >= $config['idle_seconds'])
            || (isset($_SESSION['flow']) && time() - $_SESSION['flow']['sent'] >= $config['idle_seconds'])) {
            Otp::cancel();
            self::reset();
        }
    }

    public static function reset(): void
    {
        $_SESSION = [];
        session_regenerate_id(true);
    }

    public static function establish(int $id, int $version, string $method): void
    {
        self::reset();
        $_SESSION['user_id'] = $id;
        $_SESSION['session_version'] = $version;
        $_SESSION['auth_method'] = $method;
        $_SESSION['last_activity'] = time();
    }

    public static function token(): string
    {
        $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
        return $_SESSION['csrf'];
    }

    public static function checkCsrf(): void
    {
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($token) || !isset($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $token)) {
            throw new \App\Http\HttpException(403, 'Phiên kiểm tra bảo mật không hợp lệ, vui lòng thử lại');
        }
    }

    public static function logout(): void
    {
        $_SESSION = [];
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 3600,
            'path' => $params['path'],
            'secure' => $params['secure'],
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_destroy();
    }
}
