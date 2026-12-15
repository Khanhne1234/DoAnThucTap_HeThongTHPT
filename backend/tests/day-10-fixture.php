<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
try {$db=day0810Database(['thpt_day10_test','thpt_day10_ui_test']);} catch (Throwable) {exit(2);}
$in=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);
if(!preg_match('/^[a-f0-9]{12}$/D',$in['tag']??''))exit(2);
$tag=$in['tag'];$prefix='D10-'.strtoupper($tag);
function q(PDO $db,string $sql,array $args=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($args);return $s;}
function user(PDO $db,string $tag,string $role): int {return (int)q($db,'SELECT id FROM users WHERE username=?',['d10-'.$tag.'-'.$role])->fetchColumn();}
switch($in['action']??'') {
case 'create':
  foreach(['ACADEMIC_AFFAIRS','MANAGEMENT','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN'] as $r){q($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d10-'.$tag.'-'.$r,password_hash($in['password'],PASSWORD_DEFAULT)]);q($db,'INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?',[$db->lastInsertId(),$r]);}
  q($db,"INSERT INTO academic_years(code,starts_on,ends_on) VALUES(?,DATE_SUB(CURDATE(),INTERVAL 1 YEAR),DATE_ADD(CURDATE(),INTERVAL 1 YEAR))",[$prefix]);$year=(int)$db->lastInsertId();
  q($db,"INSERT INTO semesters(academic_year_id,number,starts_on,ends_on) VALUES(?,1,DATE_SUB(CURDATE(),INTERVAL 1 MONTH),DATE_ADD(CURDATE(),INTERVAL 1 MONTH))",[$year]);$sem=(int)$db->lastInsertId();
  q($db,'INSERT INTO classes(academic_year_id,code,name,grade) VALUES(?,?,?,11)',[$year,$prefix,$prefix]);$class=(int)$db->lastInsertId();
  q($db,'INSERT INTO subjects(code,name) VALUES(?,?)',[$prefix,$prefix]);$subject=(int)$db->lastInsertId();
  foreach(['SUBJECT_TEACHER','HOMEROOM_TEACHER'] as $r){q($db,'INSERT INTO teachers(code,user_id,full_name) VALUES(?,?,?)',[$prefix.'-'.$r,user($db,$tag,$r),$r]);$tid=(int)$db->lastInsertId();if($r==='SUBJECT_TEACHER')q($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id) VALUES(?,?,?,?)',[$tid,$class,$subject,$sem]);else q($db,"INSERT INTO homeroom_assignments(teacher_id,class_id,starts_on) VALUES(?,?,DATE_SUB(CURDATE(),INTERVAL 1 DAY))",[$tid,$class]);}
  break;
case 'enroll':
  $class=(int)q($db,'SELECT id FROM classes WHERE code=?',[$prefix])->fetchColumn();q($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on) VALUES(?,?,DATE_SUB(CURDATE(),INTERVAL 1 DAY))",[(int)$in['student_id'],$class]);break;
case 'revoke':
  q($db,"DELETE ur FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? AND r.code='SUBJECT_TEACHER'",[user($db,$tag,'SUBJECT_TEACHER')]);break;
case 'legacy_relation':
  q($db,"INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on,is_active) VALUES(?,?,'Cha','2020-01-01',1)",[(int)$in['student_id'],(int)$in['guardian_id']]);break;
case 'events':
  echo q($db,'SELECT COUNT(*) FROM student_guardian_events WHERE student_id=? AND guardian_id=?',[(int)$in['student_id'],(int)$in['guardian_id']])->fetchColumn();break;
case 'expire_assignment':
  q($db,"UPDATE teaching_assignments a JOIN teachers t ON t.id=a.teacher_id SET a.is_active=0 WHERE t.user_id=?",[user($db,$tag,'SUBJECT_TEACHER')]);break;
case 'expire_semester':
  q($db,"UPDATE semesters sm JOIN academic_years y ON y.id=sm.academic_year_id SET sm.ends_on=DATE_SUB(CURDATE(),INTERVAL 1 DAY) WHERE y.code=?",[$prefix]);break;
case 'restore_semester':
  q($db,"UPDATE semesters sm JOIN academic_years y ON y.id=sm.academic_year_id SET sm.ends_on=DATE_ADD(CURDATE(),INTERVAL 1 MONTH) WHERE y.code=?",[$prefix]);break;
case 'expire_homeroom':
  q($db,"UPDATE homeroom_assignments h JOIN teachers t ON t.id=h.teacher_id SET h.ends_on=DATE_SUB(CURDATE(),INTERVAL 1 DAY) WHERE t.user_id=?",[user($db,$tag,'HOMEROOM_TEACHER')]);break;
case 'revoke_permission':
  q($db,"DELETE rp FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id WHERE r.code='SUBJECT_TEACHER' AND p.code='STUDENTS_SCOPED'");break;
case 'restore_permission':
  q($db,"INSERT IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.code='SUBJECT_TEACHER' AND p.code='STUDENTS_SCOPED'");break;
case 'cleanup':
  $students=q($db,'SELECT id FROM students WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);foreach($students as $id){q($db,'DELETE FROM student_guardian_events WHERE student_id=?',[$id]);q($db,'DELETE FROM student_guardian_details WHERE student_id=?',[$id]);q($db,'DELETE FROM student_guardians WHERE student_id=?',[$id]);q($db,'DELETE FROM class_enrollments WHERE student_id=?',[$id]);q($db,'DELETE FROM student_details WHERE student_id=?',[$id]);q($db,'DELETE FROM students WHERE id=?',[$id]);}
  $guardians=q($db,'SELECT id FROM guardians WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);foreach($guardians as $id){q($db,'DELETE FROM guardian_details WHERE guardian_id=?',[$id]);q($db,'DELETE FROM guardians WHERE id=?',[$id]);}
  $classes=q($db,'SELECT id FROM classes WHERE code=?',[$prefix])->fetchAll(PDO::FETCH_COLUMN);foreach($classes as $id){q($db,'DELETE FROM teaching_assignments WHERE class_id=?',[$id]);q($db,'DELETE FROM homeroom_assignments WHERE class_id=?',[$id]);q($db,'DELETE FROM classes WHERE id=?',[$id]);}
  q($db,'DELETE FROM teachers WHERE code LIKE ?',[$prefix.'%']);q($db,'DELETE FROM subjects WHERE code=?',[$prefix]);$years=q($db,'SELECT id FROM academic_years WHERE code=?',[$prefix])->fetchAll(PDO::FETCH_COLUMN);foreach($years as $id){q($db,'DELETE FROM semesters WHERE academic_year_id=?',[$id]);q($db,'DELETE FROM academic_years WHERE id=?',[$id]);}
  $users=q($db,'SELECT id FROM users WHERE username LIKE ?', ['d10-'.$tag.'-%'])->fetchAll(PDO::FETCH_COLUMN);foreach($users as $id){q($db,'DELETE FROM auth_otp_challenges WHERE user_id=?',[$id]);q($db,'DELETE FROM user_security_settings WHERE user_id=?',[$id]);q($db,'DELETE FROM user_roles WHERE user_id=?',[$id]);q($db,'DELETE FROM users WHERE id=?',[$id]);q($db,'DELETE FROM login_limits WHERE bucket_key=?',[hash('sha256','account:'.$id)]);}
  break;
default:exit(2);
}
