<?php
declare(strict_types=1);
namespace App\Modules\Auth;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

final class AccountSecurity
{
    private static function checkProof(PDO $db, array $proof): void
    {
        $hash = Otp::query($db,'SELECT password_hash FROM users WHERE id=?',[$proof['id']])->fetchColumn();
        if (!hash_equals((string)$hash,$proof['proof'])) throw new HttpException(401,'PASSWORD_CHANGED');
    }

    public static function login(array $input): array
    {
        $proof = AuthService::verifyPassword($input);
        Otp::cancel();
        Session::reset();
        $result = Otp::locked($proof['id'], static function ($db,$s) use ($proof) {
            self::checkProof($db,$proof);
            if ($s['email_otp_enabled']) {
                if (!$s['email_verified_at']) throw new HttpException(409,'VERIFIED_EMAIL_REQUIRED');
                return Otp::deliver($db,$s,'login',$s['email']);
            }
            return ['user'=>AuthService::user($db,$proof['id']), 'version'=>(int)$s['session_version']];
        });
        if (isset($result['user'])) {
            Session::establish($proof['id'],$result['version'],'password');
            unset($result['version']);
        }
        return $result;
    }

    public static function verifyLogin(string $code): array
    {
        $f = Otp::context(['login']);
        $user = Otp::locked($f['uid'],static function ($db,$s) use ($f,$code) {
            Otp::consume($db,$s,$f,$code);
            return AuthService::user($db,$f['uid']);
        });
        $method = ($f['action']['method'] ?? null) === 'google' ? 'google_otp' : 'password_otp';
        Session::establish($f['uid'],$f['version'],$method);
        return ['user'=>$user];
    }

    public static function status(array $user): array
    {
        return Otp::locked($user['id'],static function ($db,$s) {
            return ['email'=>$s['email'], 'verified'=>(bool)$s['email_verified_at'], 'enabled'=>(bool)$s['email_otp_enabled'],
                'challenge'=>in_array($_SESSION['flow']['purpose'] ?? '', ['verify_email','security'],true) ? self::pending() : null];
        });
    }

    public static function pending(): array
    {
        if (empty($_SESSION['flow'])) return ['pending'=>false];
        $f = $_SESSION['flow'];
        $active = Otp::query(Connection::open(),"SELECT 1 FROM auth_otp_challenges c JOIN user_security_settings s ON s.user_id=c.user_id WHERE c.challenge_id=? AND c.status='pending' AND s.session_version=?",[$f['id'],$f['version']])->fetchColumn();
        if (!$active) {unset($_SESSION['flow']); return ['pending'=>false];}
        return Otp::view();
    }

    public static function resend(array $purposes): array
    {
        $f = Otp::context($purposes);
        return Otp::locked($f['uid'],static function ($db,$s) use ($f) {
            if ($f['version'] !== (int)$s['session_version'] || !self::pending()['pending']) throw new HttpException(409,'OTP_NO_CHALLENGE');
            return Otp::deliver($db,$s,$f['purpose'],$f['email'],$f['action'],$f['resends']+1);
        });
    }

    public static function change(array $user, string $action, array $body): array
    {
        $proof = AuthService::verifyPassword(['username'=>$user['username'],'password'=>$body['password'] ?? null]);
        $email = $body['email'] ?? '';
        if ($action === 'email' && (!is_string($email) || strlen($email)>254 || !filter_var($email,FILTER_VALIDATE_EMAIL))) throw new HttpException(422,'EMAIL_INVALID');
        return Otp::locked($user['id'],static function ($db,$s) use ($proof,$action,$email) {
            self::checkProof($db,$proof);
            if ((int)$s['session_version'] !== ($_SESSION['session_version'] ?? 1)) throw new HttpException(401,'SESSION_EXPIRED');
            if ($action === 'enable' && $s['email_otp_enabled']) return ['done'=>true];
            if ($action === 'disable' && !$s['email_otp_enabled']) return ['done'=>true];
            $plan = ['type'=>$action,'target'=>$action === 'email' ? $email : null];
            if ($s['email_otp_enabled']) return Otp::deliver($db,$s,'security',$s['email'],$plan);
            return self::applyChange($db,$s,$plan);
        });
    }

    private static function applyChange(PDO $db,array $s,array $plan): array
    {
        $uid = (int)$s['user_id'];
        switch ($plan['type']) {
            case 'email':
                return Otp::deliver($db,$s,'verify_email',$plan['target']);
            case 'google_link':
                return ['authorization_url'=>GoogleOAuth::start('link',$uid)];
            case 'enable':
            case 'disable':
                if (!$s['email_verified_at']) throw new HttpException(409,'VERIFIED_EMAIL_REQUIRED');
                Otp::query($db,'UPDATE user_security_settings SET email_otp_enabled=? WHERE user_id=?',[(int)($plan['type']==='enable'),$uid]);
                break;
            default:
                throw new HttpException(409,'OTP_NO_CHALLENGE');
        }
        self::rotateVersion($db,$uid,(int)$s['session_version']);
        return ['done'=>true];
    }

    private static function rotateVersion(PDO $db,int $uid,int $previous): void
    {
        Otp::query($db,'UPDATE user_security_settings SET session_version=session_version+1 WHERE user_id=?',[$uid]);
        Otp::query($db,"UPDATE auth_otp_challenges SET status='cancelled' WHERE user_id=? AND status='pending'",[$uid]);
        unset($_SESSION['flow'],$_SESSION['google_oauth'],$_SESSION['reset_grant']);
        if (($_SESSION['user_id'] ?? null) === $uid) $_SESSION['session_version']=$previous+1;
    }

    public static function verifyChange(array $user,string $code,string $purpose): array
    {
        $f = Otp::context([$purpose]);
        if ($user['id'] !== $f['uid']) throw new HttpException(403,'OTP_NO_CHALLENGE');
        return Otp::locked($user['id'],static function ($db,$s) use ($f,$code) {
            Otp::consume($db,$s,$f,$code);
            if ($f['purpose']==='security') return self::applyChange($db,$s,$f['action']);
            Otp::query($db,'UPDATE user_security_settings SET email=?,email_verified_at=CURRENT_TIMESTAMP WHERE user_id=?',[$f['email'],$f['uid']]);
            self::rotateVersion($db,$f['uid'],$f['version']);
            return ['done'=>true];
        });
    }

    public static function recover(string $username): void
    {
        unset($_SESSION['reset_grant']);
        if (($_SESSION['recovery_username'] ?? null) !== $username) Otp::cancel();
        $_SESSION['recovery_username'] = $username;
        $db = Connection::open();
        // Count anonymous recovery requests even for unknown or ineligible accounts.
        $ip = hash('sha256','reset-request:' . ($_SERVER['REMOTE_ADDR'] ?? 'cli'));
        $now = time();
        Otp::query($db,'INSERT INTO login_limits(bucket_key,window_started,failures) VALUES (?,?,1)
            ON DUPLICATE KEY UPDATE failures=IF(window_started<=?,1,LEAST(100,failures+1)), window_started=IF(window_started<=?,?,window_started)',[$ip,$now,$now-900,$now-900,$now]);
        $n = Otp::query($db,'SELECT failures FROM login_limits WHERE bucket_key=?',[$ip])->fetchColumn();
        if ($n > 3) return;
        $uid = Otp::query($db,'SELECT id FROM users WHERE username=? AND is_active=1',[mb_substr($username,0,100)])->fetchColumn();
        if (!$uid) return;
        try {
            Otp::locked((int)$uid, static function ($db,$s) {
                if ($s['email_verified_at']) Otp::deliver($db,$s,'recovery',$s['email']);
            });
        } catch (HttpException) {
            // Identical public acknowledgement for cooldown, delivery failure and ineligibility.
        }
    }

    public static function verifyRecovery(string $code): void
    {
        try {
            $f = Otp::context(['recovery']);
            Otp::locked($f['uid'],static fn($db,$s)=>Otp::consume($db,$s,$f,$code));
        } catch (HttpException) {
            throw new HttpException(422,'RECOVERY_INVALID');
        }
        Session::reset();
        $_SESSION['reset_grant']=['uid'=>$f['uid'],'version'=>$f['version'],'expires'=>time()+300];
    }

    public static function resetPassword(array $input): void
    {
        $grant = $_SESSION['reset_grant'] ?? [];
        if (($grant['expires'] ?? 0) <= time()) throw new HttpException(409,'RECOVERY_INVALID');
        $pwd = $input['password'] ?? null;
        if (!is_string($pwd) || mb_strlen($pwd)<12 || strlen($pwd)>72 || str_contains($pwd,chr(0)) || $pwd !== ($input['confirmation'] ?? null)) throw new HttpException(422,'PASSWORD_POLICY');
        Otp::locked($grant['uid'],static function ($db,$s) use ($grant,$pwd) {
            if ((int)$s['session_version'] !== $grant['version']) throw new HttpException(409,'RECOVERY_INVALID');
            Otp::query($db,'UPDATE users SET password_hash=? WHERE id=?',[password_hash($pwd,PASSWORD_DEFAULT),$grant['uid']]);
            self::rotateVersion($db,$grant['uid'],$grant['version']);
        });
        Session::reset();
    }
}
