<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\AccountSecurity as Security;
use App\Modules\Auth\Otp;
use App\Modules\Auth\Session;

// Every mutation checks CSRF before parsing a bounded JSON body.
$post = static function (callable $handler, bool $authenticated = false): array {
    return ['POST'=>static function () use ($handler,$authenticated): array {
        Session::start();
        Session::checkCsrf();
        $user = $authenticated ? Authenticate::user() : null;
        if (!$authenticated && isset($_SESSION['user_id'])) throw new HttpException(409,'ALREADY_AUTHENTICATED');
        $raw = file_get_contents('php://input',false,null,0,8193);
        if (strlen($raw)>8192) throw new HttpException(413,'INVALID_INPUT');
        if ($raw !== '' && strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') throw new HttpException(415,'INVALID_INPUT');
        $input = $raw === '' ? [] : json_decode($raw,true);
        if (!is_array($input)) throw new HttpException(400,'INVALID_INPUT');
        $result = $handler($input,$user);
        return [200,'ok','OK',$result ?? []];
    }];
};
$code = static fn(array $data): string => is_string($data['code'] ?? null) ? $data['code'] : '';
$routes = [
    '/api/auth/otp/status'=>['GET'=>static function () {
        Session::start();
        $state = ($_SESSION['flow']['purpose'] ?? null)==='login' ? Security::pending() : ['pending'=>false];
        return [200,'ok','OK',$state];
    }],
    '/api/auth/otp/verify'=>$post(static fn($in)=>Security::verifyLogin($code($in))),
    '/api/auth/otp/resend'=>$post(static fn()=>Security::resend(['login'])),
    '/api/auth/otp/cancel'=>$post(static fn()=>Otp::cancel()),
    '/api/auth/security'=>['GET'=>static fn()=>[200,'ok','OK',Security::status(Authenticate::user())]],
    '/api/auth/security/email/verify'=>$post(static fn($in,$u)=>Security::verifyChange($u,$code($in),'verify_email'),true),
    '/api/auth/security/verify'=>$post(static fn($in,$u)=>Security::verifyChange($u,$code($in),'security'),true),
    '/api/auth/security/resend'=>$post(static fn()=>Security::resend(['verify_email','security']),true),
    '/api/auth/security/cancel'=>$post(static fn()=>Otp::cancel(),true),
    '/api/auth/recovery/start'=>$post(static fn($in)=>Security::recover(is_string($in['username'] ?? null) ? trim($in['username']) : '')),
    '/api/auth/recovery/verify'=>$post(static fn($in)=>Security::verifyRecovery($code($in))),
    '/api/auth/recovery/reset'=>$post(static fn($in)=>Security::resetPassword($in)),
];
foreach (['email/start'=>'email','email-otp/enable'=>'enable','email-otp/disable'=>'disable'] as $path=>$action) {
    $routes['/api/auth/security/'.$path]=$post(static function ($input,$user) use ($action) {
        try {
            return Security::change($user,$action,$input);
        } catch (HttpException $e) {
            if ($e->status===401 && $e->getMessage()!=='SESSION_EXPIRED') throw new HttpException(403,'REAUTH_FAILED');
            throw $e;
        }
    },true);
}
return $routes;
