<?php
declare(strict_types=1);
require dirname(__DIR__).'/src/Database/Connection.php';
require __DIR__.'/day-11-13-isolation.php';
$in=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);$tag=$in['tag']??'';if(!preg_match('/^[a-f0-9]{12}$/D',$tag))exit(2);
preflightScheduleTestDatabase('thpt_day13_http_test');$db=App\Database\Connection::open();requireScheduleTestDatabase($db,'thpt_day13_http_test');function q(PDO $db,string $sql,array $args=[]):PDOStatement{$s=$db->prepare($sql);$s->execute($args);return $s;}
$pre='D12-'.strtoupper($tag);$name='d12-'.$tag.'-';
if(($in['action']??'')==='create'){
 $db->beginTransaction();try{
  $users=[];foreach(['ACADEMIC_AFFAIRS','MANAGEMENT','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN'] as $role){q($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',[$name.$role,password_hash($in['password'],PASSWORD_DEFAULT)]);$users[$role]=(int)$db->lastInsertId();q($db,'INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?',[$users[$role],$role]);}
  q($db,"INSERT INTO academic_years(code,starts_on,ends_on) VALUES(?,?,?)",[$pre.'-YEAR',date('Y-01-01'),date('Y-12-31')]);$year=(int)$db->lastInsertId();
  q($db,'INSERT INTO semesters(academic_year_id,number,starts_on,ends_on) VALUES(?,1,?,?)',[$year,date('Y-01-01'),date('Y-12-31')]);$semester=(int)$db->lastInsertId();
  q($db,'INSERT INTO academic_years(code,starts_on,ends_on) VALUES(?,?,?)',[$pre.'-OTHER',((int)date('Y')+1).'-01-01',((int)date('Y')+1).'-12-31']);$year2=(int)$db->lastInsertId();q($db,'INSERT INTO semesters(academic_year_id,number,starts_on,ends_on) VALUES(?,1,?,?)',[$year2,((int)date('Y')+1).'-01-01',((int)date('Y')+1).'-12-31']);$semester2=(int)$db->lastInsertId();
  q($db,'INSERT INTO subjects(code,name,is_active) VALUES(?,?,1)',[$pre.'-MATH','D11 Math']);$subject=(int)$db->lastInsertId();
  q($db,'INSERT INTO subjects(code,name,is_active) VALUES(?,?,1)',[$pre.'-OTHER','D11 Other']);$otherSubject=(int)$db->lastInsertId();
  q($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',[$name.'HOMEROOM2',password_hash($in['password'],PASSWORD_DEFAULT)]);$users['HOMEROOM2']=(int)$db->lastInsertId();q($db,"INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='HOMEROOM_TEACHER'",[$users['HOMEROOM2']]);
  $teachers=[];foreach(['SUBJECT_TEACHER','HOMEROOM_TEACHER','HOMEROOM2'] as $role){q($db,'INSERT INTO teachers(code,user_id,full_name,is_active) VALUES(?,?,?,1)',[$pre.'-'.$role,$users[$role],$role]);$teachers[$role]=(int)$db->lastInsertId();q($db,'INSERT INTO teacher_details(teacher_id,main_subject_id,status) VALUES(?,?,?)',[$teachers[$role],$subject,'active']);}
  $classes=[];foreach(['A','B'] as $code){q($db,'INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES(?,?,?,?,1)',[$year,$pre.$code,$pre.$code,11]);$classes[$code]=(int)$db->lastInsertId();q($db,'INSERT INTO class_details(class_id,capacity,status) VALUES(?,40,?)',[$classes[$code],'active']);}
  q($db,'INSERT INTO students(code,user_id,full_name,date_of_birth,gender,is_active) VALUES(?,?,?,?,?,1)',[$pre.'-S',$users['STUDENT'],'Fixture student','2010-01-01','female']);$student=(int)$db->lastInsertId();q($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES(?,?,?,'active')",[$student,$classes['A'],date('Y-01-01')]);
  $unassigned=[];foreach([1,2] as $n){q($db,'INSERT INTO students(code,full_name,date_of_birth,gender,is_active) VALUES(?,?,?,?,1)',[$pre.'-U'.$n,'Fixture unassigned '.$n,'2010-02-01','other']);$unassigned[]=(int)$db->lastInsertId();}
  q($db,'INSERT INTO guardians(code,user_id,full_name,is_active) VALUES(?,?,?,1)',[$pre.'-G',$users['GUARDIAN'],'Fixture guardian']);$guardian=(int)$db->lastInsertId();q($db,"INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on,is_active) VALUES(?,?,'father',?,1)",[$student,$guardian,date('Y-01-01')]);
  q($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES(?,?,?,?,1)',[$teachers['SUBJECT_TEACHER'],$classes['A'],$subject,$semester]);$assignment=(int)$db->lastInsertId();
  q($db,"INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='SUBJECT_TEACHER'",[$users['HOMEROOM_TEACHER']]);
  $extraAssignments=[];foreach([['SUBJECT_TEACHER','B'],['HOMEROOM_TEACHER','A'],['HOMEROOM_TEACHER','B']] as [$teacher,$class]){q($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES(?,?,?,?,1)',[$teachers[$teacher],$classes[$class],$subject,$semester]);$extraAssignments[$teacher.$class]=(int)$db->lastInsertId();}
  $rooms=[];foreach(['A','B','MAINTENANCE','SMALL','INACTIVE'] as $label){q($db,'INSERT INTO rooms(code,name,is_active) VALUES(?,?,?)',[$pre.'-'.$label,$pre.'-'.$label,$label==='INACTIVE'?0:1]);$rooms[$label]=(int)$db->lastInsertId();q($db,"INSERT INTO room_details(room_id,capacity,status) VALUES(?,?,?)",[$rooms[$label],$label==='SMALL'?0:50,$label==='MAINTENANCE'?'maintenance':'active']);}
  $db->commit();echo json_encode(compact('year','semester','semester2','subject','otherSubject','teachers','classes','student','guardian','assignment','unassigned','extraAssignments','rooms'),JSON_THROW_ON_ERROR);
 }catch(Throwable $e){$db->rollBack();throw $e;}
}elseif(($in['action']??'')==='unlink_teacher'){
 q($db,'UPDATE teachers t JOIN users u ON u.id=t.user_id SET t.user_id=NULL WHERE u.username=?',[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='relink_teacher'){
 q($db,'UPDATE teachers SET user_id=(SELECT id FROM users WHERE username=?) WHERE code LIKE ?',[$name.'SUBJECT_TEACHER',$pre.'-SUBJECT%']);echo '{}';
}elseif(($in['action']??'')==='revoke_subject'){
 q($db,"DELETE ur FROM user_roles ur JOIN users u ON u.id=ur.user_id JOIN roles r ON r.id=ur.role_id WHERE u.username=? AND r.code='SUBJECT_TEACHER'",[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='restore_subject_role'){
 q($db,"INSERT IGNORE INTO user_roles(user_id,role_id) SELECT u.id,r.id FROM users u JOIN roles r ON r.code='SUBJECT_TEACHER' WHERE u.username=?",[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='change_owner'){
 q($db,"INSERT IGNORE INTO user_roles(user_id,role_id) SELECT u.id,r.id FROM users u JOIN roles r ON r.code='SUBJECT_TEACHER' WHERE u.username=?",[$name.'HOMEROOM2']);
 q($db,'UPDATE teaching_assignments a JOIN classes c ON c.id=a.class_id JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id SET a.teacher_id=(SELECT tt.id FROM teachers tt JOIN users uu ON uu.id=tt.user_id WHERE uu.username=?) WHERE c.code=? AND u.username=?',[$name.'HOMEROOM2',$pre.'A',$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='restore_owner'){
 q($db,'UPDATE teaching_assignments a JOIN classes c ON c.id=a.class_id JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id SET a.teacher_id=(SELECT tt.id FROM teachers tt JOIN users uu ON uu.id=tt.user_id WHERE uu.username=?) WHERE c.code=? AND u.username=?',[$name.'SUBJECT_TEACHER',$pre.'A',$name.'HOMEROOM2']);echo '{}';
}elseif(($in['action']??'')==='dual_role'){
 q($db,"INSERT INTO user_roles(user_id,role_id) SELECT u.id,r.id FROM users u JOIN roles r ON r.code IN ('MANAGEMENT','ACADEMIC_AFFAIRS') WHERE u.username=?",[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='dual_reviewer'){
 q($db,"INSERT INTO user_roles(user_id,role_id) SELECT u.id,r.id FROM users u JOIN roles r ON r.code='MANAGEMENT' WHERE u.username=?",[$name.'ACADEMIC_AFFAIRS']);echo '{}';
}elseif(($in['action']??'')==='maintenance_room'){
 q($db,"UPDATE room_details d JOIN rooms r ON r.id=d.room_id SET d.status='maintenance' WHERE r.code=?",[$pre.'-B']);echo '{}';
}elseif(($in['action']??'')==='restore_room'){
 q($db,"UPDATE room_details d JOIN rooms r ON r.id=d.room_id SET d.status='active' WHERE r.code=?",[$pre.'-B']);echo '{}';
}elseif(($in['action']??'')==='inactive_class'){
 q($db,'UPDATE classes SET is_active=0 WHERE code=?',[$pre.'A']);echo '{}';
}elseif(($in['action']??'')==='restore_class'){
 q($db,'UPDATE classes SET is_active=1 WHERE code=?',[$pre.'A']);echo '{}';
}elseif(($in['action']??'')==='inactive_subject'){
 q($db,'UPDATE subjects SET is_active=0 WHERE code=?',[$pre.'-MATH']);echo '{}';
}elseif(($in['action']??'')==='restore_subject'){
 q($db,'UPDATE subjects SET is_active=1 WHERE code=?',[$pre.'-MATH']);echo '{}';
}elseif(($in['action']??'')==='inactive_teacher'){
 q($db,"UPDATE teacher_details d JOIN teachers t ON t.id=d.teacher_id JOIN users u ON u.id=t.user_id SET d.status='on_leave' WHERE u.username=?",[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='restore_teacher'){
 q($db,"UPDATE teacher_details d JOIN teachers t ON t.id=d.teacher_id JOIN users u ON u.id=t.user_id SET d.status='active' WHERE u.username=?",[$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='expire_assignment'){
 q($db,"INSERT INTO teaching_assignment_details(assignment_id,starts_on,ends_on) SELECT a.id,DATE_SUB(CURDATE(),INTERVAL 2 DAY),DATE_SUB(CURDATE(),INTERVAL 1 DAY) FROM teaching_assignments a JOIN classes c ON c.id=a.class_id JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id WHERE c.code=? AND u.username=? ON DUPLICATE KEY UPDATE starts_on=VALUES(starts_on),ends_on=VALUES(ends_on)",[$pre.'A',$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='restore_assignment'){
 q($db,"DELETE d FROM teaching_assignment_details d JOIN teaching_assignments a ON a.id=d.assignment_id JOIN classes c ON c.id=a.class_id JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id WHERE c.code=? AND u.username=?",[$pre.'A',$name.'SUBJECT_TEACHER']);echo '{}';
}elseif(($in['action']??'')==='transfer_student'){
 q($db,"UPDATE class_enrollments e JOIN students s ON s.id=e.student_id SET e.status='ended',e.ends_on=DATE_SUB(CURDATE(),INTERVAL 1 DAY) WHERE s.code=? AND e.status='active'",[$pre.'-S']);
 q($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on,status) SELECT s.id,c.id,CURDATE(),'active' FROM students s JOIN classes c ON c.code=? WHERE s.code=?",[$pre.'B',$pre.'-S']);echo '{}';
}elseif(($in['action']??'')==='expire_enrollment'){
 q($db,"UPDATE class_enrollments e JOIN students s ON s.id=e.student_id SET e.starts_on=DATE_SUB(CURDATE(),INTERVAL 2 DAY),e.ends_on=DATE_SUB(CURDATE(),INTERVAL 1 DAY) WHERE s.code=?",[$pre.'-S']);echo '{}';
}elseif(($in['action']??'')==='restore_enrollment'){
 q($db,"UPDATE class_enrollments e JOIN students s ON s.id=e.student_id SET e.starts_on=?,e.ends_on=NULL WHERE s.code=?",[date('Y-01-01'),$pre.'-S']);echo '{}';
}elseif(($in['action']??'')==='cleanup'){
 $db->beginTransaction();try{
  q($db,'DELETE h FROM teaching_schedule_request_history h JOIN teaching_schedule_requests r ON r.id=h.request_id JOIN teachers t ON t.id=r.teacher_id WHERE t.code LIKE ?',[$pre.'%']);
  q($db,'DELETE r FROM teaching_schedule_requests r JOIN teachers t ON t.id=r.teacher_id WHERE t.code LIKE ?',[$pre.'%']);
  q($db,'DELETE h FROM timetable_change_history h JOIN timetable_entries e ON e.id=h.entry_id JOIN teaching_assignments a ON a.id=e.assignment_id JOIN classes c ON c.id=a.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'UPDATE timetable_entries e JOIN teaching_assignments a ON a.id=e.assignment_id JOIN classes c ON c.id=a.class_id SET e.supersedes_id=NULL WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE e FROM timetable_entries e JOIN teaching_assignments a ON a.id=e.assignment_id JOIN classes c ON c.id=a.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE FROM lesson_periods WHERE code LIKE ?',[$pre.'%']);
  q($db,'DELETE d FROM room_details d JOIN rooms r ON r.id=d.room_id WHERE r.code LIKE ?',[$pre.'%']);q($db,'DELETE FROM rooms WHERE code LIKE ?',[$pre.'%']);
  q($db,'DELETE e FROM assignment_events e JOIN users u ON u.id=e.actor_user_id WHERE u.username LIKE ?',[$name.'%']);
  q($db,'DELETE d FROM teaching_assignment_details d JOIN teaching_assignments a ON a.id=d.assignment_id JOIN classes c ON c.id=a.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE a FROM teaching_assignments a JOIN classes c ON c.id=a.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE d FROM homeroom_assignment_details d JOIN homeroom_assignments h ON h.id=d.assignment_id JOIN classes c ON c.id=h.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE h FROM homeroom_assignments h JOIN classes c ON c.id=h.class_id WHERE c.code LIKE ?',[$pre.'%']);
  q($db,'DELETE ev FROM enrollment_events ev JOIN class_enrollments e ON e.id=ev.enrollment_id JOIN students s ON s.id=e.student_id WHERE s.code LIKE ?',[$pre.'%']);q($db,'DELETE d FROM enrollment_details d JOIN class_enrollments e ON e.id=d.enrollment_id JOIN students s ON s.id=e.student_id WHERE s.code LIKE ?',[$pre.'%']);q($db,'DELETE e FROM class_enrollments e JOIN students s ON s.id=e.student_id WHERE s.code LIKE ?',[$pre.'%']);q($db,'DELETE sg FROM student_guardians sg JOIN students s ON s.id=sg.student_id WHERE s.code LIKE ?',[$pre.'%']);
  q($db,'DELETE FROM students WHERE code LIKE ?',[$pre.'%']);q($db,'DELETE FROM guardians WHERE code LIKE ?',[$pre.'%']);q($db,'DELETE ev FROM class_events ev JOIN classes c ON c.id=ev.class_id WHERE c.code LIKE ?',[$pre.'%']);q($db,'DELETE d FROM class_details d JOIN classes c ON c.id=d.class_id WHERE c.code LIKE ?',[$pre.'%']);q($db,'DELETE FROM classes WHERE code LIKE ?',[$pre.'%']);
  q($db,'DELETE d FROM teacher_details d JOIN teachers t ON t.id=d.teacher_id WHERE t.code LIKE ?',[$pre.'%']);q($db,'DELETE FROM teachers WHERE code LIKE ?',[$pre.'%']);q($db,'DELETE FROM subjects WHERE code LIKE ?',[$pre.'%']);q($db,'DELETE s FROM semesters s JOIN academic_years y ON y.id=s.academic_year_id WHERE y.code LIKE ?',[$pre.'%']);q($db,'DELETE FROM academic_years WHERE code LIKE ?',[$pre.'%']);
  $testUsers=q($db,'SELECT id FROM users WHERE username LIKE ?',[$name.'%'])->fetchAll(PDO::FETCH_COLUMN);foreach($testUsers as $id)q($db,'DELETE FROM login_limits WHERE bucket_key=?',[hash('sha256','account:'.$id)]);
  q($db,'DELETE ur FROM user_roles ur JOIN users u ON u.id=ur.user_id WHERE u.username LIKE ?',[$name.'%']);q($db,'DELETE FROM users WHERE username LIKE ?',[$name.'%']);$db->commit();echo '{}';
 }catch(Throwable $e){$db->rollBack();throw $e;}
}else exit(2);
