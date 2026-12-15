<?php
declare(strict_types=1);
require dirname(__DIR__).'/src/Database/Connection.php';
require __DIR__.'/day-11-13-isolation.php';
$in=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);$tag=$in['tag']??'';if(!preg_match('/^[a-f0-9]{12}$/D',$tag))exit(2);
preflightScheduleTestDatabase('thpt_day11_classes_test');$db=App\Database\Connection::open();requireScheduleTestDatabase($db,'thpt_day11_classes_test');$prefix='D11-'.strtoupper($tag);function q(PDO $db,string $sql,array $v=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($v);return $s;}
switch($in['action']??''){
case 'create':
 foreach(['ACADEMIC_AFFAIRS','MANAGEMENT','STUDENT','GUARDIAN'] as $role){q($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d11-'.$tag.'-'.$role,password_hash($in['password'],PASSWORD_DEFAULT)]);q($db,'INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?',[$db->lastInsertId(),$role]);}
 q($db,"INSERT INTO academic_years(code,starts_on,ends_on) VALUES(?,DATE_SUB(CURDATE(),INTERVAL 30 DAY),DATE_ADD(CURDATE(),INTERVAL 330 DAY))",[$prefix]);$year=(int)$db->lastInsertId();
 q($db,"INSERT INTO academic_years(code,starts_on,ends_on) VALUES(?,DATE_ADD(CURDATE(),INTERVAL 335 DAY),DATE_ADD(CURDATE(),INTERVAL 695 DAY))",[$prefix.'-N']);$year2=(int)$db->lastInsertId();
 $students=[];for($i=0;$i<7;$i++){q($db,"INSERT INTO students(code,full_name,date_of_birth,gender,is_active) VALUES(?,?,'2010-01-01','female',1)",[$prefix.'-S'.$i,'Fixture '.$i]);$students[]=(int)$db->lastInsertId();}q($db,"INSERT INTO student_details(student_id,status) VALUES(?,'reserved')",[$students[6]]);
 echo json_encode(['year'=>$year,'year2'=>$year2,'students'=>$students],JSON_THROW_ON_ERROR);break;
case 'cleanup':
 $ids=q($db,'SELECT id FROM classes WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);foreach($ids as $id){q($db,'DELETE ee FROM enrollment_events ee JOIN class_enrollments e ON e.id=ee.enrollment_id WHERE e.class_id=?',[$id]);q($db,'DELETE ed FROM enrollment_details ed JOIN class_enrollments e ON e.id=ed.enrollment_id WHERE e.class_id=?',[$id]);q($db,'DELETE FROM class_enrollments WHERE class_id=?',[$id]);q($db,'DELETE FROM class_events WHERE class_id=?',[$id]);q($db,'DELETE FROM class_details WHERE class_id=?',[$id]);q($db,'DELETE FROM classes WHERE id=?',[$id]);}
 $students=q($db,'SELECT id FROM students WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);foreach($students as $id){q($db,'DELETE FROM student_details WHERE student_id=?',[$id]);q($db,'DELETE FROM students WHERE id=?',[$id]);}q($db,'DELETE FROM academic_years WHERE code IN (?,?)',[$prefix,$prefix.'-N']);$users=q($db,'SELECT id FROM users WHERE username LIKE ?',['d11-'.$tag.'-%'])->fetchAll(PDO::FETCH_COLUMN);foreach($users as $id){q($db,'DELETE FROM user_roles WHERE user_id=?',[$id]);q($db,'DELETE FROM users WHERE id=?',[$id]);q($db,'DELETE FROM login_limits WHERE bucket_key=?',[hash('sha256','account:'.$id)]);}break;
default:exit(2);
}
