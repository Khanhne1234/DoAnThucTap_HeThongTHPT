<?php
declare(strict_types=1);
namespace App\Modules\Auth;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

// These two failures must persist the attempt or failed delivery, not roll it back.
final class RecordedOtpFailure extends \RuntimeException {}

final class Otp
{
    public static function query(PDO $db, string $sql, array $values): \PDOStatement
    {
        $stmt = $db->prepare($sql);
        $stmt->execute($values);
        return $stmt;
    }

    public static function locked(int $uid, callable $work): mixed
    {
        $db = Connection::open();
        $db->exec('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
        $db->beginTransaction();
        $sessionBefore = $_SESSION;
        try {
            $active = self::query($db, 'SELECT is_active FROM users WHERE id=? FOR UPDATE', [$uid])->fetchColumn();
            if ((int)$active !== 1) throw new HttpException(403, 'ACCOUNT_UNAVAILABLE');
            self::query($db, 'INSERT IGNORE INTO user_security_settings(user_id) VALUES (?)', [$uid]);
            $settings = self::query($db, 'SELECT * FROM user_security_settings WHERE user_id=? FOR UPDATE', [$uid])->fetch(PDO::FETCH_ASSOC);
            $result = $work($db, $settings);
            $db->commit();
            return $result;
        } catch (RecordedOtpFailure $e) {
            $db->commit();
            throw new HttpException($e->getCode(), $e->getMessage());
        } catch (\Throwable $e) {
            if ($db->inTransaction()) $db->rollBack();
            $_SESSION = $sessionBefore;
            throw $e;
        }
    }

    private static function digest(string $id, string $purpose, string $code): string
    {
        $key = EmailService::config()['otp_key'];
        if (!is_string($key) || !preg_match('/^[0-9a-f]{64}$/D', $key)) throw new HttpException(503, 'MAIL_UNAVAILABLE');
        return hash_hmac('sha256', $id . ':' . $purpose . ':' . $code, hex2bin($key));
    }

    private static function failures(PDO $db, int $uid, string $purpose): int
    {
        return (int)self::query($db, 'SELECT COALESCE(SUM(attempt_count),0) FROM auth_otp_challenges WHERE user_id=? AND purpose=? AND sent_at>?', [$uid,$purpose,time()-900])->fetchColumn();
    }

    public static function deliver(PDO $db, array $s, string $purpose, string $email, array $action = [], int $resends = 0): array
    {
        $uid = (int)$s['user_id'];
        $now = time();
        $ip = hash('sha256', 'otp-ip:' . ($_SERVER['REMOTE_ADDR'] ?? 'cli'));
        // Serialize send reservations across accounts on the same IP as well as per user.
        self::query($db, 'INSERT IGNORE INTO login_limits(bucket_key,window_started) VALUES (?,?)', [$ip,$now]);
        self::query($db, 'SELECT bucket_key FROM login_limits WHERE bucket_key=? FOR UPDATE', [$ip]);
        foreach ([['user_id', $uid], ['ip_key', $ip]] as [$column, $value]) {
            $count = self::query($db, "SELECT COUNT(*) FROM auth_otp_challenges WHERE $column=? AND sent_at>?", [$value,$now-900])->fetchColumn();
            if ($count >= 3) throw new HttpException(429, 'OTP_LIMIT');
        }
        $recent = self::query($db, 'SELECT MAX(sent_at) FROM auth_otp_challenges WHERE user_id=? AND purpose=? AND status<>?', [$uid,$purpose,'failed'])->fetchColumn();
        if (($recent && $now - (int)$recent < 60) || self::failures($db,$uid,$purpose) >= 5) throw new HttpException(429, 'OTP_LIMIT');
        $id = bin2hex(random_bytes(32));
        $code = str_pad((string)random_int(0,999999), 6, '0', STR_PAD_LEFT);
        $hash = self::digest($id,$purpose,$code);
        self::query($db, 'INSERT INTO auth_otp_challenges(user_id,challenge_id,purpose,otp_hash,ip_key,expires_at,resend_count,sent_at,status) VALUES (?,?,?,?,?,?,?,?,?)',
            [$uid,$id,$purpose,$hash,$ip,$now+300,$resends,$now,'pending']);
        $label = ['login'=>'đăng nhập','verify_email'=>'xác minh email','security'=>'thay đổi bảo mật','recovery'=>'đặt lại mật khẩu'][$purpose];
        try {
            EmailService::send($email, "THPT Tự Do — Mã $label", "Mã $label của bạn: $code\nMã có hiệu lực 5 phút. Không chia sẻ mã này.");
        } catch (HttpException $e) {
            self::query($db, "UPDATE auth_otp_challenges SET status='failed' WHERE challenge_id=?", [$id]);
            throw new RecordedOtpFailure('MAIL_UNAVAILABLE',503);
        }
        self::query($db, "UPDATE auth_otp_challenges SET status='cancelled' WHERE user_id=? AND purpose=? AND status='pending' AND challenge_id<>?", [$uid,$purpose,$id]);
        $_SESSION['flow'] = ['id'=>$id,'uid'=>$uid,'purpose'=>$purpose,'email'=>$email,'version'=>(int)$s['session_version'],
            'action'=>$action,'sent'=>$now,'resends'=>$resends];
        return self::view();
    }

    public static function view(): array
    {
        $flow = $_SESSION['flow'] ?? null;
        if (!$flow) return ['pending'=>false];
        [$name,$domain] = explode('@',$flow['email'],2);
        return ['pending'=>true,'purpose'=>$flow['purpose'],'masked_email'=>mb_substr($name,0,1).'***@'.$domain,
            'expires_at'=>$flow['sent']+300,'resend_at'=>$flow['sent']+60];
    }

    public static function context(array $purposes): array
    {
        $f = $_SESSION['flow'] ?? [];
        if (!in_array($f['purpose'] ?? null,$purposes,true) || time()-$f['sent'] >= 1800) {
            throw new HttpException(409, 'OTP_NO_CHALLENGE');
        }
        return $f;
    }

    public static function consume(PDO $db, array $s, array $f, string $code): void
    {
        if ($f['version'] !== (int)$s['session_version']) throw new HttpException(409,'OTP_NO_CHALLENGE');
        $row = self::query($db,'SELECT * FROM auth_otp_challenges WHERE challenge_id=? AND user_id=? AND purpose=? FOR UPDATE',[$f['id'],$s['user_id'],$f['purpose']])->fetch(PDO::FETCH_ASSOC);
        if (!$row || $row['status'] !== 'pending') throw new HttpException(409,'OTP_NO_CHALLENGE');
        if (time() >= (int)$row['expires_at']) throw new HttpException(410,'OTP_EXPIRED');
        if (self::failures($db,(int)$s['user_id'],$f['purpose']) >= 5) throw new HttpException(429,'OTP_LIMIT');
        if (!preg_match('/^[0-9]{6}$/D',$code) || !hash_equals($row['otp_hash'], self::digest($f['id'],$f['purpose'],$code))) {
            self::query($db,'UPDATE auth_otp_challenges SET attempt_count=attempt_count+1 WHERE id=?',[$row['id']]);
            throw new RecordedOtpFailure('OTP_INVALID',422);
        }
        self::query($db,"UPDATE auth_otp_challenges SET consumed_at=?,status='used' WHERE id=?",[time(),$row['id']]);
        unset($_SESSION['flow']);
    }

    public static function cancel(): void
    {
        if (isset($_SESSION['flow'])) {
            self::query(Connection::open(),"UPDATE auth_otp_challenges SET status='cancelled' WHERE challenge_id=? AND status='pending'",[$_SESSION['flow']['id']]);
        }
        unset($_SESSION['flow'],$_SESSION['reset_grant']);
    }
}
