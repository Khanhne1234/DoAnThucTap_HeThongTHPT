<?php
declare(strict_types=1);
ob_start();
require_once dirname(__DIR__) . '/vendor/autoload.php';
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
require_once dirname(__DIR__) . '/src/Http/HttpException.php';
require_once dirname(__DIR__) . '/src/Modules/Auth/AuthService.php';
require_once dirname(__DIR__) . '/src/Modules/Auth/Session.php';
require_once dirname(__DIR__) . '/src/Modules/Auth/Otp.php';
require_once dirname(__DIR__) . '/src/Modules/Auth/AccountSecurity.php';
require_once dirname(__DIR__) . '/src/Modules/Auth/GoogleOAuth.php';

// In-process fixture mailer; never sends mail or logs the test code.
final class GoogleFixtureMailer {
    public static string $code = '';
    public static bool $fail = false;
    public static function config(): array { return ['otp_key' => hash('sha256', 'google-test-only-key')]; }
    public static function send(string $email, string $subject, string $body): void {
        if (self::$fail) throw new App\Http\HttpException(503, 'MAIL_UNAVAILABLE');
        if (!preg_match('/\b[0-9]{6}\b/', $body, $match)) throw new RuntimeException('Missing fixture code');
        self::$code = $match[0];
    }
}
class_alias(GoogleFixtureMailer::class, App\Modules\Auth\EmailService::class);

use App\Database\Connection;
use App\Modules\Auth\GoogleOAuth;
use Firebase\JWT\JWT;

$pdo = Connection::open();
requireAuthTestDatabase($pdo);
$port = filter_var(getenv('THPT_GOOGLE_TEST_PORT') ?: '18005', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>65535]]);
if ($port === false) throw new RuntimeException('Invalid test port');
requireAuthTestServer($port);
$sessionDirectory = authTestSessionDirectory();
$passed = 0;
function check(bool $condition, string $name): void {
    global $passed;
    if (!$condition) throw new RuntimeException('FAIL ' . $name);
    $passed++;
    echo "PASS $name\n";
}
function rejectToken(string $token, array $keys, string $client, string $nonce, string $name): void {
    try {
        GoogleOAuth::validateToken($token, $keys, $client, $nonce);
    } catch (Throwable) {
        check(true, $name);
        return;
    }
    throw new RuntimeException('FAIL ' . $name);
}
function b64(string $binary): string {
    return rtrim(strtr(base64_encode($binary), '+/', '-_'), '=');
}
function request(CurlHandle $handle, string $path, string $method = 'GET', ?array $body = null, ?string $csrf = null): array {
    $headers = ['Content-Type: application/json'];
    if ($csrf !== null) $headers[] = 'X-CSRF-Token: ' . $csrf;
    curl_setopt_array($handle, [
        CURLOPT_URL => 'http://127.0.0.1:' . $GLOBALS['port'] . $path,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_POSTFIELDS => $body === null ? null : json_encode($body),
        CURLOPT_HTTPHEADER => $headers, CURLOPT_HEADER => true,
    ]);
    $raw = curl_exec($handle);
    if ($raw === false) throw new RuntimeException('HTTP unavailable');
    $size = curl_getinfo($handle, CURLINFO_HEADER_SIZE);
    return [curl_getinfo($handle, CURLINFO_RESPONSE_CODE), substr($raw, 0, $size), substr($raw, $size)];
}
function client(): CurlHandle {
    $handle = curl_init();
    curl_setopt_array($handle, [CURLOPT_COOKIEFILE => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_FOLLOWLOCATION => false]);
    return $handle;
}
function token(CurlHandle $handle): string {
    [$status, , $body] = request($handle, '/api/auth/csrf');
    if ($status !== 200) throw new RuntimeException('CSRF failed');
    return json_decode($body, true)['data']['csrf_token'];
}
function begin(CurlHandle $handle, string $route, ?array $body = null): array {
    [$status, , $raw] = request($handle, $route, 'POST', $body, token($handle));
    return [$status, json_decode($raw, true)];
}
function location(string $headers): string {
    preg_match('/^Location:\s*(.+)\r?$/mi', $headers, $match);
    return trim($match[1] ?? '');
}
function stateFrom(array $json): array {
    $url = $json['data']['authorization_url'];
    parse_str(parse_url($url, PHP_URL_QUERY), $query);
    return $query;
}
$tag = 'd05_' . bin2hex(random_bytes(6));
$password = bin2hex(random_bytes(20));
$userIds = [];
try {
    foreach ([1, 2, 3] as $number) {
        $query = $pdo->prepare('INSERT INTO users(username,password_hash,is_active) VALUES (?,?,?)');
        $query->execute([$tag . $number, password_hash($password, PASSWORD_DEFAULT), $number === 3 ? 0 : 1]);
        $userIds[] = (int) $pdo->lastInsertId();
    }
    [$user1,$user2,$disabled] = $userIds;
    $keyConfig = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA];
    if (getenv('THPT_TEST_OPENSSL_CONFIG')) $keyConfig['config'] = getenv('THPT_TEST_OPENSSL_CONFIG');
    $key = openssl_pkey_new($keyConfig);
    if (!$key || !openssl_pkey_export($key, $private, null, $keyConfig)) throw new RuntimeException('Cannot generate test key');
    $rsa = openssl_pkey_get_details($key)['rsa'];
    $keys = ['keys' => [['kty' => 'RSA', 'kid' => 'fixture', 'alg' => 'RS256', 'use' => 'sig', 'n' => b64($rsa['n']), 'e' => b64($rsa['e'])]]];
    $clientId = 'fixture.apps.googleusercontent.com';
    $nonce = bin2hex(random_bytes(16));
    $claims = ['iss' => 'https://accounts.google.com', 'aud' => $clientId, 'exp' => time()+300, 'iat' => time()-1, 'nonce' => $nonce, 'sub' => 'fixture-google-sub', 'email' => 'fixture@example.com', 'email_verified' => true];
    $encode = fn(array $payload) => JWT::encode($payload, $private, 'RS256', 'fixture');
    check(GoogleOAuth::validateToken($encode($claims), $keys, $clientId, $nonce)['sub'] === $claims['sub'], 'signed fixture token accepted');
    $future = time() + 18 * 60;
    $earlyToken = $encode(array_replace($claims, ['iat' => $future, 'exp' => $future + 300]));
    try {
        GoogleOAuth::validateToken($earlyToken, $keys, $clientId, $nonce);
        throw new RuntimeException('FAIL Google accepted a token issued 18 minutes in the future');
    } catch (Firebase\JWT\BeforeValidException) {
        check(true, 'signed future token is rejected with a distinct clock error');
    }
    foreach ([
        'wrong issuer' => ['iss'=>'https://wrong.example'],
        'wrong audience' => ['aud'=>'wrong'],
        'expired token' => ['exp'=>time()-1],
        'wrong nonce' => ['nonce'=>'wrong'],
        'unverified email' => ['email_verified'=>false],
        'missing subject' => ['sub'=>''],
        'wrong azp' => ['azp'=>'wrong'],
    ] as $label => $change) rejectToken($encode(array_replace($claims, $change)), $keys, $clientId, $nonce, $label);
    $other = openssl_pkey_new($keyConfig);
    if (!$other || !openssl_pkey_export($other, $otherPrivate, null, $keyConfig)) throw new RuntimeException('Cannot generate second test key');
    rejectToken(JWT::encode($claims, $otherPrivate, 'RS256', 'fixture'), $keys, $clientId, $nonce, 'wrong signature rejected');
    $identity = ['sub'=>'fixture-' . $tag, 'email'=>'fixture@example.com'];
    $link = new ReflectionMethod(GoogleOAuth::class, 'link');
    try {
        $link->invoke(null, $pdo, $user1, $identity, 2);
        throw new RuntimeException('stale session accepted');
    } catch (App\Http\HttpException $e) {
        check($e->status === 401, 'revoked session cannot link a Google identity');
    }
    $link->invoke(null, $pdo, $user1, $identity);
    $link->invoke(null, $pdo, $user1, $identity);
    check((int)$pdo->query("SELECT COUNT(*) FROM auth_identities WHERE user_id=$user1")->fetchColumn() === 1, 'same link idempotent');
    $completion = new ReflectionMethod(GoogleOAuth::class, 'complete');
    session_id(bin2hex(random_bytes(16)));
    session_start();
    $_SESSION['user_id'] = $user1;
    $idBeforeLink = session_id();
    check($completion->invoke(null, $pdo, 'link', ['id' => $user1], $identity) === 'linked' &&
        $_SESSION['user_id'] === $user1 && session_id() === $idBeforeLink, 'verified link keeps current user and session');
    check($completion->invoke(null, $pdo, 'login', null, ['sub' => 'missing-' . $tag]) === 'not_linked', 'unlinked Google subject cannot create account');
    $pdo->prepare("INSERT INTO auth_identities(user_id,provider,provider_subject,provider_email) VALUES (?,'google',?,?)")->execute([$disabled,'disabled-'.$tag,'fixture@example.com']);
    check($completion->invoke(null, $pdo, 'login', null, ['sub' => 'disabled-'.$tag]) === 'inactive', 'disabled linked account cannot log in');
    check($completion->invoke(null, $pdo, 'login', null, $identity) === 'login' &&
        $_SESSION['user_id'] === $user1 && session_id() !== $idBeforeLink, 'verified linked identity logs into correct user and rotates session');
    $pdo->prepare("UPDATE user_security_settings SET email=?, email_verified_at=CURRENT_TIMESTAMP, email_otp_enabled=1 WHERE user_id=?")->execute(['fixture@example.invalid', $user1]);
    App\Modules\Auth\Session::reset();
    $beforeOtp = session_id();
    check($completion->invoke(null, $pdo, 'login', null, $identity) === 'otp_required' &&
        !isset($_SESSION['user_id']) && ($_SESSION['flow']['purpose'] ?? null) === 'login' &&
        ($_SESSION['flow']['action']['method'] ?? null) === 'google', 'Google with 2FA remains unauthenticated pending email OTP');
    try {
        App\Modules\Auth\AccountSecurity::verifyLogin(GoogleFixtureMailer::$code === '000000' ? '111111' : '000000');
        throw new RuntimeException('invalid code accepted');
    } catch (App\Http\HttpException $e) {
        check($e->status === 422 && !isset($_SESSION['user_id']), 'incorrect Google OTP cannot establish session');
    }
    $verified = App\Modules\Auth\AccountSecurity::verifyLogin(GoogleFixtureMailer::$code);
    check($verified['user']['id'] === $user1 && $_SESSION['user_id'] === $user1 &&
        $_SESSION['auth_method'] === 'google_otp' && session_id() !== $beforeOtp, 'valid Google OTP establishes rotated session');
    try {
        App\Modules\Auth\AccountSecurity::verifyLogin(GoogleFixtureMailer::$code);
        throw new RuntimeException('replayed OTP accepted');
    } catch (App\Http\HttpException $e) {
        check($e->status === 409, 'Google OTP cannot be reused');
    }
    App\Modules\Auth\Session::reset();
    $pdo->prepare("UPDATE auth_otp_challenges SET sent_at=sent_at-901 WHERE user_id=?")->execute([$user1]);
    GoogleFixtureMailer::$fail = true;
    try {
        $completion->invoke(null, $pdo, 'login', null, $identity);
        throw new RuntimeException('mailer failure accepted');
    } catch (App\Http\HttpException $e) {
        check($e->status === 503 && !isset($_SESSION['user_id']), 'Google login fails closed when OTP mail fails');
    }
    GoogleFixtureMailer::$fail = false;
    $pdo->prepare("UPDATE user_security_settings SET email_otp_enabled=0 WHERE user_id=?")->execute([$user1]);
    session_destroy();
    foreach ([[$user2,$identity,'same identity second user'], [$user1,['sub'=>'different-'.$tag,'email'=>'fixture@example.com'],'same user other identity'], [$disabled,['sub'=>'another-'.$tag,'email'=>'fixture@example.com'],'disabled account link']] as [$user, $ident, $label]) {
        try { $link->invoke(null, $pdo, $user, $ident); throw new RuntimeException('accepted'); }
        catch (App\Http\HttpException $e) { check(in_array($e->status,[401,409],true), $label . ' rejected'); }
    }
    $handle = client();
    [$status,, $body] = request($handle, '/api/auth/providers');
    check($status===200 && json_decode($body,true)['data']['google']['configured']===true, 'configured providers');
    check(request($handle, '/api/auth/google/start','POST',null,'invalid')[0]===403, 'start checks CSRF');
    [$status, $started] = begin($handle, '/api/auth/google/start');
    check($status===200, 'start authorization');
    $query=stateFrom($started);
    check(($query['code_challenge_method']??'')==='S256' && strlen($query['code_challenge']??'')===43 && !empty($query['state']) && !empty($query['nonce']), 'state nonce and PKCE S256 present');
    check(($query['redirect_uri']??'')==='http://127.0.0.1:5173/api/auth/google/callback', 'exact registered callback');
    [$status,$headers]=request($handle, '/api/auth/google/callback?state=wrong&code=x');
    check($status===303 && str_ends_with(location($headers), '/login?google=invalid_state'), 'invalid state rejected');
    [$status,$headers]=request($handle, '/api/auth/google/callback?state='.urlencode($query['state']).'&code=x');
    check($status===303 && str_ends_with(location($headers), '/login?google=invalid_state'), 'callback state single use');
    [$status,$started]=begin($handle, '/api/auth/google/start');
    $query=stateFrom($started);
    [$status,$headers]=request($handle, '/api/auth/google/callback?state='.urlencode($query['state']).'&error=access_denied');
    check($status===303 && str_ends_with(location($headers), '/login?google=denied'), 'provider denial handled');
    foreach (['invalid_client', 'redirect_uri_mismatch'] as $providerError) {
        [, $started] = begin($handle, '/api/auth/google/start');
        $query = stateFrom($started);
        [$status, $headers] = request($handle, '/api/auth/google/callback?state='.urlencode($query['state']).'&error='.$providerError);
        check($status === 303 && str_ends_with(location($headers), '/login?google='.$providerError), $providerError.' handled');
    }
    [$status,$started]=begin($handle, '/api/auth/google/start');
    $query=stateFrom($started);
    [$status,$headers]=request($handle, '/api/auth/google/callback?state='.urlencode($query['state']).'&code=invalid-fixture-code');
    // Google may reject either the synthetic code or the synthetic client first.
    check($status===303 && in_array(parse_url(location($headers), PHP_URL_QUERY), ['google=unavailable','google=invalid_client'], true)
        && request($handle, '/api/auth/me')[0] === 401, 'rejected exchange does not create a session');
    [$status,$login]=begin($handle,'/api/auth/login',['username'=>$tag.'1','password'=>$password]);
    check($status===200, 'fixture password login');
    [$status,,$body]=request($handle,'/api/auth/google/status');
    check($status===200 && json_decode($body,true)['data']['linked']===true, 'linked status returned for own account');
    [$status,$body]=begin($handle,'/api/auth/google/link',['password'=>'wrong']);
    check($status===401 && ($body['data']['code']??'')==='GOOGLE_REAUTH_FAILED', 'wrong reauth password rejected');
    [$status,$body]=begin($handle,'/api/auth/google/link',['password'=>$password]);
    check($status===200, 'reauth allows link start');
    $query=stateFrom($body);
    [$status,$headers]=request($handle, '/api/auth/google/callback?state='.urlencode($query['state']).'&error=access_denied');
    check($status===303 && str_ends_with(location($headers), '/dashboard?google=denied'), 'link cancellation retains dashboard context');
    for ($i = 0; $i < 5; $i++) {
        [$status] = begin($handle, '/api/auth/google/link', ['password'=>'wrong']);
        check($status===401, 'wrong reauthentication counted');
    }
    [$status] = begin($handle, '/api/auth/google/link', ['password'=>$password]);
    check($status===429, 'reauth throttled by account limit');
    echo "TOTAL $passed checks PASS\n";
} finally {
    foreach ($userIds as $id) {
        $pdo->prepare('DELETE FROM auth_identities WHERE user_id=?')->execute([$id]);
        $pdo->prepare('DELETE FROM users WHERE id=?')->execute([$id]);
    }
    $pdo->exec('DELETE FROM login_limits');
    foreach (glob($sessionDirectory . '/sess_*') as $file) unlink($file);
    echo "CLEANUP fixture data complete\n";
}
