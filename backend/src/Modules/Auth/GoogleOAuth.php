<?php
declare(strict_types=1);

namespace App\Modules\Auth;

use App\Database\Connection;
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use Firebase\JWT\BeforeValidException;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use PDO;
use PDOException;

final class GoogleProviderError extends \RuntimeException {}

final class GoogleOAuth
{
    private const AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN = 'https://oauth2.googleapis.com/token';
    private const KEYS = 'https://www.googleapis.com/oauth2/v3/certs';
    private const WINDOW = 600;

    public static function config(): array
    {
        $directory = dirname(__DIR__, 3) . '/config';
        $local = $directory . '/google.local.php';
        $config = require (is_file($local) ? $local : $directory . '/google.example.php');
        foreach ($config as $key => $value) {
            $environmentName = match ($key) {
                'client_id' => 'THPT_GOOGLE_CLIENT_ID',
                'client_secret' => 'THPT_GOOGLE_CLIENT_SECRET',
                'redirect_uri' => 'THPT_GOOGLE_REDIRECT_URI',
                'app_origin' => 'THPT_APP_ORIGIN',
            };
            $value = getenv($environmentName);
            if ($value !== false) {
                $config[$key] = $value;
            }
        }
        return $config;
    }

    public static function configured(array $config): bool
    {
        if (!is_string($config['client_id']) || !is_string($config['client_secret'])
            || trim($config['client_id']) === '' || trim($config['client_secret']) === ''
            || !str_ends_with($config['client_id'], '.apps.googleusercontent.com')) {
            return false;
        }
        $origin = parse_url($config['app_origin']);
        if (!$origin || !isset($origin['scheme'], $origin['host']) ||
            isset($origin['user']) || isset($origin['pass']) || isset($origin['query']) ||
            isset($origin['fragment']) || !in_array($origin['path'] ?? '', ['', '/'], true)) {
            return false;
        }
        $secure = $origin['scheme'] === 'https' ||
            ($origin['scheme'] === 'http' && in_array($origin['host'], ['localhost', '127.0.0.1', '[::1]'], true));
        $base = rtrim($config['app_origin'], '/');
        return $secure && $config['redirect_uri'] === $base . '/api/auth/google/callback';
    }

    private static function randomToken(int $bytes): string
    {
        return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', '-_'), '=');
    }

    public static function start(string $mode, ?int $userId = null): string
    {
        $config = self::config();
        if (!self::configured($config)) {
            throw new HttpException(503, 'Google chưa được cấu hình');
        }
        $state = self::randomToken(32);
        $nonce = self::randomToken(32);
        $verifier = self::randomToken(48);
        $_SESSION['google_oauth'] = [
            'state' => $state, 'nonce' => $nonce, 'verifier' => $verifier,
            'started_at' => time(), 'mode' => $mode, 'user_id' => $userId,
        ];
        $query = [
            'client_id' => $config['client_id'], 'redirect_uri' => $config['redirect_uri'],
            'response_type' => 'code', 'scope' => 'openid email', 'state' => $state,
            'nonce' => $nonce, 'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256', 'prompt' => 'select_account',
        ];
        return self::AUTHORIZE . '?' . http_build_query($query, '', '&', PHP_QUERY_RFC3986);
    }

    private static function request(string $url, ?array $body = null): array
    {
        $curl = curl_init($url);
        $options = [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 15,
            CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        ];
        if ($body !== null) {
            $options[CURLOPT_POST] = true;
            $options[CURLOPT_POSTFIELDS] = http_build_query($body, '', '&', PHP_QUERY_RFC3986);
            $options[CURLOPT_HTTPHEADER] = ['Content-Type: application/x-www-form-urlencoded'];
        }
        curl_setopt_array($curl, $options);
        $result = curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);
        if (!is_string($result) || strlen($result) > 65536) {
            throw new \RuntimeException('Google request failed');
        }
        $json = json_decode($result, true, 16, JSON_THROW_ON_ERROR);
        if ($status !== 200) {
            // Expose only known OAuth codes, never Google's raw response.
            throw new GoogleProviderError(self::providerError($json['error'] ?? null));
        }
        if (!is_array($json)) {
            throw new \RuntimeException('Invalid Google response');
        }
        return $json;
    }

    private static function providerError(mixed $error): string
    {
        return match ($error) {
            'access_denied' => 'denied',
            'invalid_client', 'redirect_uri_mismatch' => $error,
            default => 'unavailable',
        };
    }

    public static function validateToken(string $token, array $keys, string $clientId, string $nonce): array
    {
        require_once dirname(__DIR__, 3) . '/vendor/autoload.php';
        // JWK::parseKeySet binds each key to its advertised algorithm. Only RS256 is accepted.
        foreach ($keys['keys'] ?? [] as $key) {
            if (($key['kty'] ?? null) !== 'RSA' || ($key['alg'] ?? null) !== 'RS256') {
                throw new \RuntimeException('Unsupported signing key');
            }
        }
        if (empty($keys['keys'])) {
            throw new \RuntimeException('Missing signing keys');
        }
        $payload = (array) JWT::decode($token, JWK::parseKeySet($keys, 'RS256'));
        if (!in_array($payload['iss'] ?? '', ['https://accounts.google.com', 'accounts.google.com'], true) ||
            ($payload['aud'] ?? null) !== $clientId ||
            (isset($payload['azp']) && $payload['azp'] !== $clientId) ||
            !isset($payload['exp']) || !is_numeric($payload['exp']) || (int) $payload['exp'] <= time() ||
            !isset($payload['iat']) || !is_numeric($payload['iat']) || (int) $payload['iat'] > time() + 60 ||
            !is_string($payload['nonce'] ?? null) || !hash_equals($nonce, $payload['nonce']) ||
            !is_string($payload['sub'] ?? null) || !preg_match('/^[\x21-\x7e]{1,255}$/D', $payload['sub']) ||
            !is_string($payload['email'] ?? null) || strlen($payload['email']) > 254 ||
            !filter_var($payload['email'], FILTER_VALIDATE_EMAIL) ||
            ($payload['email_verified'] ?? false) !== true) {
            throw new \RuntimeException('Invalid ID token claims');
        }
        return $payload;
    }

    public static function status(array $user): array
    {
        $query = Connection::open()->prepare("SELECT provider_email FROM auth_identities WHERE user_id=? AND provider='google'");
        $query->execute([$user['id']]);
        $email = $query->fetchColumn();
        return ['linked' => $email !== false, 'email' => $email === false ? null : $email];
    }

    private static function link(PDO $pdo, int $userId, array $identity, ?int $sessionVersion = null): void
    {
        $pdo->beginTransaction();
        try {
            $query = $pdo->prepare('SELECT id FROM users WHERE id=? AND is_active=1 FOR UPDATE');
            $query->execute([$userId]);
            if (!$query->fetchColumn()) {
                throw new HttpException(401, 'Tài khoản không khả dụng');
            }
            if ($sessionVersion !== null) {
                $query = $pdo->prepare('SELECT session_version FROM user_security_settings WHERE user_id=?');
                $query->execute([$userId]);
                $version = $query->fetchColumn();
                if ((int)($version === false ? 1 : $version) !== $sessionVersion) {
                    throw new HttpException(401, 'Phiên đăng nhập không còn hợp lệ');
                }
            }
            $query = $pdo->prepare("SELECT provider_subject FROM auth_identities WHERE user_id=? AND provider='google' FOR UPDATE");
            $query->execute([$userId]);
            $current = $query->fetchColumn();
            if ($current !== false && !hash_equals($current, $identity['sub'])) {
                throw new HttpException(409, 'Tài khoản đã liên kết với Google khác');
            }
            if ($current === false) {
                $query = $pdo->prepare("INSERT INTO auth_identities(user_id,provider,provider_subject,provider_email) VALUES (?,'google',?,?)");
                $query->execute([$userId, $identity['sub'], $identity['email']]);
            } else {
                $query = $pdo->prepare("UPDATE auth_identities SET provider_email=? WHERE user_id=? AND provider='google'");
                $query->execute([$identity['email'], $userId]);
            }
            $pdo->commit();
        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            if (($exception->errorInfo[1] ?? null) === 1062) {
                throw new HttpException(409, 'Danh tính Google đã được liên kết');
            }
            throw $exception;
        } catch (\Throwable $exception) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $exception;
        }
    }

    private static function complete(PDO $pdo, string $mode, ?array $user, array $identity): string
    {
        if ($mode === 'link') {
            self::link($pdo, $user['id'], $identity, $_SESSION['session_version'] ?? 1);
            return 'linked';
        }
        $query = $pdo->prepare("SELECT user_id FROM auth_identities WHERE provider='google' AND provider_subject=?");
        $query->execute([$identity['sub']]);
        $id = $query->fetchColumn();
        if ($id === false) return 'not_linked';
        $user = AuthService::user($pdo, (int) $id);
        if (!$user) return 'inactive';
        // Google proves the first factor, but must not bypass an enabled second factor.
        Session::reset();
        return Otp::locked((int) $id, static function (PDO $db, array $settings) use ($id, $identity): string {
            $query = $db->prepare("SELECT 1 FROM auth_identities WHERE user_id=? AND provider='google' AND provider_subject=?");
            $query->execute([$id, $identity['sub']]);
            if (!$query->fetchColumn()) return 'not_linked';
            if ($settings['email_otp_enabled']) {
                if (!$settings['email_verified_at'] || !filter_var($settings['email'], FILTER_VALIDATE_EMAIL)) {
                    throw new HttpException(503, 'MAIL_UNAVAILABLE');
                }
                Otp::deliver($db, $settings, 'login', $settings['email'], ['method' => 'google']);
                return 'otp_required';
            }
            Session::establish((int) $id, (int) $settings['session_version'], 'google');
            return 'login';
        });
    }

    public static function callback(array $parameters): never
    {
        Session::start();
        $pending = $_SESSION['google_oauth'] ?? null;
        unset($_SESSION['google_oauth']); // One attempt, including invalid or denied callbacks.
        $mode = ($pending['mode'] ?? '') === 'link' ? 'link' : 'login';
        $config = self::config();
        $origin = rtrim($config['app_origin'], '/');
        // Never redirect to a malformed or untrusted configuration value.
        if (!self::configured($config)) {
            self::redirect('http://127.0.0.1:5173', 'login', 'unavailable');
        }
        if (!is_array($pending) || !is_string($parameters['state'] ?? null) ||
            !is_string($pending['state'] ?? null) ||
            !hash_equals($pending['state'], $parameters['state']) ||
            time() - (int) ($pending['started_at'] ?? 0) >= self::WINDOW ||
            time() < (int) ($pending['started_at'] ?? 0)) {
            self::redirect($origin, $mode, 'invalid_state');
        }
        if (isset($parameters['error'])) {
            self::redirect($origin, $mode, self::providerError($parameters['error']));
        }
        if (!is_string($parameters['code'] ?? null) || $parameters['code'] === '' || strlen($parameters['code']) > 2048) {
            self::redirect($origin, $mode, 'unavailable');
        }
        try {
            if ($mode === 'link') {
                $user = Authenticate::user();
                if ($user['id'] !== $pending['user_id']) {
                    self::redirect($origin, 'login', 'reauth_required');
                }
            } elseif (isset($_SESSION['user_id'])) {
                self::redirect($origin, 'login', 'invalid_state');
            }
            $token = self::request(self::TOKEN, [
                'code' => $parameters['code'], 'client_id' => $config['client_id'],
                'client_secret' => $config['client_secret'], 'redirect_uri' => $config['redirect_uri'],
                'grant_type' => 'authorization_code', 'code_verifier' => $pending['verifier'],
            ]);
            if (!is_string($token['id_token'] ?? null)) self::redirect($origin, $mode, 'invalid_token');
            $keys = self::request(self::KEYS);
            try {
                $identity = self::validateToken($token['id_token'], $keys, $config['client_id'], $pending['nonce']);
            } catch (BeforeValidException) {
                self::redirect($origin, $mode, 'token_not_yet_valid');
            } catch (\Throwable) {
                self::redirect($origin, $mode, 'invalid_token');
            }
            $pdo = Connection::open();
            $result = self::complete($pdo, $mode, $user ?? null, $identity);
            self::redirect($origin, $mode, $result);
        } catch (GoogleProviderError $exception) {
            self::redirect($origin, $mode, $exception->getMessage());
        } catch (HttpException $exception) {
            if ($exception->status === 409) self::redirect($origin, $mode, 'already_linked');
            if ($exception->status === 401) self::redirect($origin, 'login', 'reauth_required');
            self::redirect($origin, $mode, 'unavailable');
        } catch (\Throwable) {
            self::redirect($origin, $mode, 'unavailable');
        }
    }

    private static function redirect(string $origin, string $mode, string $result): never
    {
        $path = $result === 'otp_required' ? '/login/otp' : ($result === 'login' || $mode === 'link' ? '/dashboard' : '/login');
        header('Referrer-Policy: no-referrer');
        header('Location: ' . $origin . $path . '?google=' . rawurlencode($result), true, 303);
        exit;
    }
}
