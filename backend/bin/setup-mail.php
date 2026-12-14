<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
$dir = dirname(__DIR__) . '/config/';
if (is_file($dir . 'mail.local.php')) exit("Existing configuration preserved.\n");
$config = require $dir . 'mail.example.php';
$config['otp_key'] = bin2hex(random_bytes(32));
$fp = fopen($dir . 'mail.local.php', 'xb');
if (!$fp) exit(1);
fwrite($fp, "<?php\nreturn " . var_export($config, true) . ";\n");
fclose($fp);
echo "Created backend/config/mail.local.php. Enter SMTP credentials privately.\n";
