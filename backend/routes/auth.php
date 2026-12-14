<?php
declare(strict_types=1);

use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Http\Middleware\Authorize;
use App\Modules\Auth\AuthService;
use App\Modules\Auth\Session;
use App\Modules\Auth\GoogleOAuth;
use App\Modules\Auth\AccountSecurity;
use App\Modules\Auth\Otp;

return [
    '/api/auth/providers' => ['GET' => static fn(): array =>
        [200, 'ok', 'Trạng thái nhà cung cấp', ['google' => ['configured' => GoogleOAuth::configured(GoogleOAuth::config())]]]],
    '/api/auth/google/status' => ['GET' => static fn(): array =>
        [200, 'ok', 'Trạng thái liên kết', GoogleOAuth::status(Authenticate::user())]],
    '/api/auth/google/start' => ['POST' => static function (): array {
        Session::start();
        Session::checkCsrf();
        if (isset($_SESSION['user_id'])) {
            throw new HttpException(409, 'Vui lòng đăng xuất trước khi đăng nhập Google');
        }
        $url = GoogleOAuth::start('login');
        Otp::cancel();
        return [200, 'ok', 'Bắt đầu đăng nhập Google', ['authorization_url' => $url]];
    }],
    '/api/auth/google/link' => ['POST' => static function (): array {
        $user = Authenticate::user();
        Session::checkCsrf();
        if (!GoogleOAuth::configured(GoogleOAuth::config())) {
            throw new HttpException(503, 'Google chưa được cấu hình');
        }
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
            throw new HttpException(415, 'Yêu cầu phải dùng JSON');
        }
        $raw = file_get_contents('php://input', false, null, 0, 8193);
        if (strlen($raw) > 8192) throw new HttpException(413, 'Dữ liệu gửi quá lớn');
        try {
            $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new HttpException(400, 'JSON không hợp lệ');
        }
        if (!is_array($input) || !is_string($input['password'] ?? null) || $input['password'] === '') {
            throw new HttpException(422, 'Vui lòng nhập mật khẩu');
        }
        try {
            // Reuse login throttling and require OTP when the account has enabled it.
            $result = AccountSecurity::change($user, 'google_link', $input);
        } catch (HttpException $exception) {
            if ($exception->status === 401) {
                return [401, 'error', 'Mật khẩu xác thực lại không đúng', ['code' => 'GOOGLE_REAUTH_FAILED']];
            }
            throw $exception;
        }
        return [200, 'ok', 'Bắt đầu liên kết Google', $result];
    }],
    '/api/auth/google/callback' => ['GET' => static function (): never {
        GoogleOAuth::callback($_GET);
    }],
    '/api/auth/csrf' => ['GET' => static function (): array {
        Session::start();
        return [200, 'ok', 'Đã tạo mã kiểm tra bảo mật', ['csrf_token' => Session::token()]];
    }],
    '/api/auth/login' => ['POST' => static function (): array {
        Session::start();
        Session::checkCsrf();
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
            throw new HttpException(415, 'Yêu cầu phải dùng JSON');
        }
        $raw = file_get_contents('php://input', false, null, 0, 8193);
        if (strlen($raw) > 8192) {
            throw new HttpException(413, 'Dữ liệu gửi quá lớn');
        }
        try {
            $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new HttpException(400, 'JSON không hợp lệ');
        }
        if (!is_array($input)) {
            throw new HttpException(422, 'Vui lòng nhập thông tin đăng nhập');
        }
        return [200, 'ok', 'Đã kiểm tra mật khẩu', AccountSecurity::login($input)];
    }],
    '/api/auth/me' => ['GET' => static fn(): array =>
        [200, 'ok', 'Phiên đăng nhập hợp lệ', ['user' => Authenticate::user()]]],
    '/api/auth/logout' => ['POST' => static function (): array {
        Session::start();
        if (empty($_SESSION['flow'])) Authenticate::user();
        Session::checkCsrf();
        Otp::cancel();
        Session::logout();
        return [200, 'ok', 'Đã đăng xuất'];
    }],
    // Permission probe only; it never reads a full profile or changes grades.
    '/api/auth/access' => ['GET' => static function (): array {
        $user = Authenticate::user();
        $action = $_GET['action'] ?? '';
        $id = filter_var($_GET['id'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        switch ($action) {
            case 'approve_grades':
                Authorize::role($user, ['MANAGEMENT']);
                break;
            case 'read_student':
            case 'manage_student':
                if (!$id) {
                    throw new HttpException(422, 'Mã hồ sơ không hợp lệ');
                }
                Authorize::student($user, $id, $action === 'manage_student');
                break;
            case 'teaching_assignment':
                if (!$id) {
                    throw new HttpException(422, 'Mã phân công không hợp lệ');
                }
                Authorize::teaching($user, $id);
                break;
            default:
                throw new HttpException(422, 'Thao tác kiểm tra quyền không hợp lệ');
        }
        return [200, 'ok', 'Đủ quyền trong phạm vi đã kiểm tra', ['allowed' => true]];
    }],
];
