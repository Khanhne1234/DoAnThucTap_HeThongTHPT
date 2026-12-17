<?php
declare(strict_types=1);

// Synthetic data for local development or an active disposable test run.
$root = dirname(__DIR__, 2);
spl_autoload_register(static function(string $class)use($root):void{if(str_starts_with($class,'App\\')){$file=$root.'/src/'.str_replace('\\','/',substr($class,4)).'.php';if(is_file($file))require_once $file;}});
use App\Modules\Timetable\Timetable;
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();
$db->exec("SET time_zone = '+07:00'");
function d13q(PDO $db,string $sql,array $args=[]):PDOStatement{$s=$db->prepare($sql);$s->execute($args);return $s;}
function d13v(PDO $db,string $sql,array $args=[]):mixed{return d13q($db,$sql,$args)->fetchColumn();}
$cases=[['draft','demo.subject','DRAFT'],['submitted','demo.teacher','SUBMITTED'],['revision','demo.physics','REVISION_REQUIRED'],['pending','demo.chemistry','PENDING_APPROVAL'],['approved','demo.biology','APPROVED'],['rejected','demo.literature','REJECTED'],['withdrawn','demo.subject','WITHDRAWN'],['published','demo.teacher','PUBLISHED'],['conflict_teacher','demo.subject','DRAFT'],['conflict_room','demo.physics','DRAFT']];$counts=['requests'=>0,'published'=>0,'skipped'=>0];
try{
 if((int)d13v($db,"SELECT GET_LOCK('thpt-demo-seed-13',5)")!==1)throw new RuntimeException('Seed busy');$db->beginTransaction();if(!d13v($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE'))throw new RuntimeException('Migration missing');
 $actor=d13v($db,"SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.username='demo.academic' AND u.is_active=1 AND r.code='ACADEMIC_AFFAIRS'");if(!$actor)throw new RuntimeException('demo academic unavailable');
 $current=d13q($db,'SELECT c.semester_id,s.starts_on,s.ends_on FROM academic_catalog_current c JOIN semesters s ON s.id=c.semester_id WHERE c.id=1')->fetch(PDO::FETCH_ASSOC);if(!$current)throw new RuntimeException('current semester unavailable');
 $periods=d13q($db,'SELECT id,start_time,end_time FROM lesson_periods WHERE is_active=1 ORDER BY display_order')->fetchAll(PDO::FETCH_ASSOC);$rooms=d13q($db,"SELECT r.id FROM rooms r LEFT JOIN room_details d ON d.room_id=r.id WHERE r.is_active=1 AND COALESCE(d.status,'active')='active' ORDER BY r.id")->fetchAll(PDO::FETCH_COLUMN);if(!$periods||!$rooms)throw new RuntimeException('periods or rooms unavailable');
 $start=new DateTimeImmutable('today',new DateTimeZone('Asia/Ho_Chi_Minh'));$reserved=[];
 foreach($cases as [$name,$username,$status]){
  $mark='demo13:request:'.$name;$code='D13-DEMO-'.strtoupper($name);
  if(d13v($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$mark]))continue;
  if(d13v($db,'SELECT 1 FROM teaching_schedule_requests WHERE code=?',[$code])){$counts['skipped']++;continue;}
  $a=d13q($db,"SELECT a.id,a.teacher_id,a.class_id FROM teaching_assignments a JOIN teachers t ON t.id=a.teacher_id JOIN teacher_details td ON td.teacher_id=t.id JOIN users u ON u.id=t.user_id JOIN user_roles ur ON ur.user_id=u.id JOIN roles role ON role.id=ur.role_id AND role.code='SUBJECT_TEACHER' JOIN subjects sub ON sub.id=a.subject_id WHERE u.username=? AND u.is_active=1 AND t.is_active=1 AND td.status='active' AND td.main_subject_id=a.subject_id AND sub.is_active=1 AND a.is_active=1 AND a.semester_id=? ORDER BY a.id",[$username,$current['semester_id']])->fetch(PDO::FETCH_ASSOC);
  if(!$a){echo "SKIP $name: eligible demo assignment unavailable\n";$counts['skipped']++;continue;}
  $candidate=null;$intentConflict=str_starts_with($name,'conflict_');
  if($intentConflict){$e=d13q($db,"SELECT e.lesson_date,e.period_id,e.room_id FROM timetable_entries e JOIN teaching_assignments ta ON ta.id=e.assignment_id WHERE e.status='published' AND ta.teacher_id=? AND ta.semester_id=? ORDER BY e.lesson_date DESC LIMIT 1",[$a['teacher_id'],$current['semester_id']])->fetch(PDO::FETCH_ASSOC);if($e)$candidate=['assignment_id'=>(int)$a['id'],'lesson_date'=>$e['lesson_date'],'period_id'=>(int)$e['period_id'],'room_id'=>(int)$e['room_id'],'notes'=>'Dữ liệu minh họa seed CLI'];}
  else {for($i=1;$i<=35&&!$candidate;$i++){ $date=$start->modify('+'.$i.' days')->format('Y-m-d');if($date<$current['starts_on']||$date>$current['ends_on'])continue;foreach($periods as $period){foreach($rooms as $room){$key=$date.':'.$period['id'];if(isset($reserved[$key]))continue;$v=['assignment_id'=>(int)$a['id'],'lesson_date'=>$date,'period_id'=>(int)$period['id'],'room_id'=>(int)$room,'notes'=>'Dữ liệu minh họa seed CLI'];try{$check=Timetable::workflowCheck($db,$v);if($check['valid']){$candidate=$v;$reserved[$key]=true;break 2;}}catch(Throwable $ignored){}}}}}
  if(!$candidate){echo "SKIP $name: no valid sample slot\n";$counts['skipped']++;continue;}
  $entry=null;if($status==='PUBLISHED'){$entry=Timetable::workflowApply($db,['id'=>(int)$actor],$candidate);$counts['published']++;}
  d13q($db,'INSERT INTO teaching_schedule_requests(code,teacher_id,assignment_id,`type`,lesson_date,period_id,room_id,reason,`status`,published_entry_id) VALUES(?,?,?,?,?,?,?,?,?,?)',[$code,$a['teacher_id'],$a['id'],'NEW',$candidate['lesson_date'],$candidate['period_id'],$candidate['room_id'],'[DEMO13] Đề xuất minh họa do seed CLI tạo; không phải thao tác người dùng.',$status,$entry['id']??null]);$id=(int)$db->lastInsertId();$snapshot=json_encode(['seed'=>'demo13','status'=>$status,'code'=>$code],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);d13q($db,'INSERT INTO teaching_schedule_request_history(request_id,actor_user_id,action,from_status,to_status,comment,snapshot) VALUES(?,NULL,?,NULL,?,?,?)',[$id,'seed_example',$status,'Dữ liệu mô phỏng seed CLI; không đại diện cho hành động người thật.',$snapshot]);d13q($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',[$mark]);$counts['requests']++;
 }
 $db->commit();echo 'Seed result: '.json_encode($counts,JSON_THROW_ON_ERROR).PHP_EOL;
}catch(Throwable $e){if($db->inTransaction())$db->rollBack();fwrite(STDERR,'Seed failed safely: '.get_class($e).PHP_EOL);exit(1);}finally{try{d13v($db,"SELECT RELEASE_LOCK('thpt-demo-seed-13')");}catch(Throwable $ignored){}}
