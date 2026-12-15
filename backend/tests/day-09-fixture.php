<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
try {$db=day0810Database(['thpt_day09_test']);} catch (Throwable) {exit(2);}
$in=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);
if (!preg_match('/^[a-f0-9]{12}$/D',$in['tag']??'')) exit(2);
$tag=$in['tag'];$prefix='D9-'.strtoupper($tag);
function q(PDO $db,string $sql,array $args=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($args);return $s;}
if (($in['action']??'')==='create') {
    foreach(['ACADEMIC_AFFAIRS','MANAGEMENT','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN'] as $role) {
        q($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d9-'.$tag.'-'.$role,password_hash($in['password'],PASSWORD_DEFAULT)]);
        q($db,'INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?',[$db->lastInsertId(),$role]);
    }
    q($db,'INSERT INTO subjects(code,name,is_active) VALUES(?,?,1)',[$prefix.'-SUB','Môn giả']);
} elseif (($in['action']??'')==='cleanup') {
    $ids=q($db,'SELECT id FROM teachers WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);
    foreach($ids as $id) {q($db,'DELETE FROM teacher_details WHERE teacher_id=?',[$id]);q($db,'DELETE FROM teachers WHERE id=?',[$id]);}
    q($db,'DELETE FROM subjects WHERE code=?',[$prefix.'-SUB']);
    $ids=q($db,'SELECT id FROM users WHERE username LIKE ?', ['d9-'.$tag.'-%'])->fetchAll(PDO::FETCH_COLUMN);
    foreach($ids as $id) {q($db,'DELETE FROM auth_otp_challenges WHERE user_id=?',[$id]);q($db,'DELETE FROM user_security_settings WHERE user_id=?',[$id]);q($db,'DELETE FROM user_roles WHERE user_id=?',[$id]);q($db,'DELETE FROM users WHERE id=?',[$id]);q($db,'DELETE FROM login_limits WHERE bucket_key=?',[hash('sha256','account:'.$id)]);}
} else exit(2);
