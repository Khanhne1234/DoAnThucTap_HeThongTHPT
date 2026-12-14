<?php
declare(strict_types=1);

namespace App\Modules\Auth;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

final class AuthService
{
    public static function user(PDO $pdo, int $id, ?int &$version = null): ?array
    {
        $query = $pdo->prepare('SELECT u.id, u.username, COALESCE(sec.session_version,1) AS session_version,
            COALESCE(t.full_name, s.full_name, g.full_name, u.username) AS name
            FROM users u
            LEFT JOIN user_security_settings sec ON sec.user_id=u.id
            LEFT JOIN teachers t ON t.user_id=u.id
            LEFT JOIN students s ON s.user_id=u.id
            LEFT JOIN guardians g ON g.user_id=u.id
            WHERE u.id=? AND u.is_active=1');
        $query->execute([$id]);
        $user = $query->fetch(PDO::FETCH_ASSOC);
        if (!$user) {
            return null;
        }
        $version = (int)$user['session_version'];
        unset($user['session_version']);
        $query = $pdo->prepare('SELECT r.code, r.name FROM roles r
            JOIN user_roles ur ON ur.role_id=r.id WHERE ur.user_id=? ORDER BY r.code');
        $query->execute([$id]);
        $user['id'] = (int) $user['id'];
        $user['roles'] = $query->fetchAll(PDO::FETCH_ASSOC);
        return $user;
    }

    public static function verifyPassword(array $input): array
    {
        $username = $input['username'] ?? null;
        $password = $input['password'] ?? null;
        if (!is_string($username) || !is_string($password) || trim($username) === '' ||
            $password === '' || mb_strlen($username) > 100 || strlen($password) > 1024) {
            throw new HttpException(422, 'Vui lòng nhập tên đăng nhập và mật khẩu hợp lệ');
        }

        $pdo = Connection::open();
        $query = $pdo->prepare('SELECT id, password_hash, is_active FROM users WHERE username=?');
        $query->execute([trim($username)]);
        $account = $query->fetch(PDO::FETCH_ASSOC);
        // Existing accounts are keyed by ID: collation/case aliases share one limit.
        $accountKey = hash('sha256', 'account:' . ($account['id'] ?? mb_strtolower(trim($username))));
        $ipKey = hash('sha256', 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
        $config = require dirname(__DIR__, 3) . '/config/auth.php';
        $limits = [$accountKey => $config['account_failure_limit'], $ipKey => $config['ip_failure_limit']];
        ksort($limits);
        $now = time();
        $pdo->beginTransaction();
        try {
            foreach ($limits as $key => $limit) {
                $pdo->prepare('INSERT IGNORE INTO login_limits(bucket_key, window_started) VALUES (?,?)')->execute([$key, $now]);
                $query = $pdo->prepare('SELECT failures, window_started FROM login_limits WHERE bucket_key=? FOR UPDATE');
                $query->execute([$key]);
                $bucket = $query->fetch(PDO::FETCH_ASSOC);
                if ($now - (int) $bucket['window_started'] >= $config['login_window_seconds']) {
                    $pdo->prepare('UPDATE login_limits SET failures=0, window_started=? WHERE bucket_key=?')->execute([$now, $key]);
                } elseif ((int) $bucket['failures'] >= $limit) {
                    header('Retry-After: ' . max(1, $config['login_window_seconds'] - ($now - (int) $bucket['window_started'])));
                    throw new HttpException(429, 'Đã vượt số lần đăng nhập, vui lòng thử lại sau');
                }
            }
            // A fixed dummy hash avoids skipping password verification for unknown users.
            $valid = password_verify($password, $account['password_hash'] ??
                '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.');
            if (!$account || !$valid || !(int) $account['is_active']) {
                foreach (array_keys($limits) as $key) {
                    $pdo->prepare('UPDATE login_limits SET failures=failures+1 WHERE bucket_key=?')->execute([$key]);
                }
                $pdo->commit();
                throw new HttpException(401, 'Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản không khả dụng');
            }
            $pdo->prepare('UPDATE login_limits SET failures=0 WHERE bucket_key=?')->execute([$accountKey]);
            $pdo->commit();
        } catch (\Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        // Internal proof, rechecked under the account lock; never serialize it.
        return ['id'=>(int)$account['id'], 'proof'=>$account['password_hash']];
    }
}
