<?php
declare(strict_types=1);
namespace App\Modules\Auth;

use App\Http\HttpException;
use PHPMailer\PHPMailer\PHPMailer;

final class EmailService
{
    public static function config(): array
    {
        $dir = dirname(__DIR__, 3) . '/config/';
        $defaults = require $dir . 'mail.example.php';
        return is_file($dir . 'mail.local.php') ? array_replace($defaults, require $dir . 'mail.local.php') : $defaults;
    }

    public static function missing(array $config): array
    {
        $bad = [];
        foreach (['host','username','password','from_name'] as $key) {
            if (trim((string)$config[$key]) === '') $bad[] = $key;
        }
        if (!filter_var($config['from_email'], FILTER_VALIDATE_EMAIL)) $bad[] = 'from_email';
        if (!in_array($config['encryption'], ['starttls','smtps'], true)) $bad[] = 'encryption';
        if (!filter_var($config['port'], FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>65535]])) $bad[] = 'port';
        return $bad;
    }

    public static function send(string $address, string $subject, string $body): void
    {
        self::smtp($address, $subject, $body);
    }

    public static function smtp(?string $address = null, string $subject = '', string $body = ''): void
    {
        require_once dirname(__DIR__, 3) . '/vendor/autoload.php';
        $c = self::config();
        if (self::missing($c)) throw new HttpException(503, 'MAIL_UNAVAILABLE');
        $mail = new PHPMailer(true);
        try {
            $mail->isSMTP();
            $mail->Host = $c['host'];
            $mail->Port = (int)$c['port'];
            $mail->SMTPSecure = $c['encryption'] === 'starttls' ? PHPMailer::ENCRYPTION_STARTTLS : PHPMailer::ENCRYPTION_SMTPS;
            $mail->SMTPAuth = true;
            $mail->Username = $c['username'];
            $mail->Password = $c['password'];
            $mail->Timeout = 6;
            $mail->CharSet = 'UTF-8';
            $mail->setFrom($c['from_email'], $c['from_name']);
            if ($address === null) {
                if (!$mail->smtpConnect()) throw new \RuntimeException();
            } else {
                $mail->addAddress($address);
                $mail->Subject = $subject;
                $mail->Body = $body;
                $mail->send();
            }
        } catch (\Throwable) {
            throw new HttpException(503, 'MAIL_UNAVAILABLE');
        } finally {
            $mail->smtpClose();
        }
    }
}
