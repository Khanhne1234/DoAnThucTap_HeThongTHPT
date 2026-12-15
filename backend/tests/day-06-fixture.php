<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(2);
require dirname(__DIR__).'/src/Database/Connection.php';
require __DIR__.'/auth-test-guard.php';
$p=App\Database\Connection::open();
requireAuthTestDatabase($p, ['thpt_day06_test']);
$d=json_decode(stream_get_contents(STDIN),true,8,JSON_THROW_ON_ERROR);
if (!preg_match('/^d6-[a-f0-9]+$/D',$d['name'])) exit(2);
$q=$p->prepare('SELECT id FROM users WHERE username=?');
$q->execute([$d['name']]);
$id=$q->fetchColumn();
switch ($d['action']) {
    case 'create':
        $p->prepare('INSERT INTO users(username,password_hash) VALUES(?,?)')->execute([$d['name'],password_hash($d['password'],PASSWORD_DEFAULT)]);
        $id=$p->lastInsertId();
        $p->prepare("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='STUDENT'")->execute([$id]);
        break;
    case 'advance':
        $p->prepare('UPDATE auth_otp_challenges SET sent_at=sent_at-901 WHERE user_id=?')->execute([$id]);
        break;
    case 'expire':
        $p->prepare("UPDATE auth_otp_challenges SET expires_at=0 WHERE user_id=? AND status='pending'")->execute([$id]);
        break;
    case 'cooldown':
        $p->prepare("UPDATE auth_otp_challenges SET sent_at=sent_at-61 WHERE user_id=? AND status='pending'")->execute([$id]);
        break;
    case 'cleanup':
        $p->prepare('DELETE FROM user_roles WHERE user_id=?')->execute([$id]);
        $p->prepare('DELETE FROM users WHERE id=?')->execute([$id]);
        $p->prepare('DELETE FROM login_limits WHERE bucket_key IN (?,?,?,?)')->execute(array_map(static fn($v)=>hash('sha256',$v),['account:'.$id,'ip:127.0.0.1','otp-ip:127.0.0.1','reset-request:127.0.0.1']));
        break;
    default: exit(2);
}
