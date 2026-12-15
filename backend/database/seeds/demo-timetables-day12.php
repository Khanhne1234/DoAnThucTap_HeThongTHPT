<?php
declare(strict_types=1);

// CLI demo seed calls the same validation, locking and audit paths as the API.
if(PHP_SAPI!=='cli'||getenv('APP_ENV')!=='development'||getenv('THPT_SEED_DEMO')!=='1'){
    fwrite(STDERR,"Set APP_ENV=development and THPT_SEED_DEMO=1; CLI only.\n");exit(1);
}
$root=dirname(__DIR__,2);$local=$root.'/config/database.local.php';$config=require(is_file($local)?$local:$root.'/config/database.example.php');
foreach($config as $key=>$v){$override=getenv('THPT_DB_'.strtoupper($key));if($override!==false)$config[$key]=$override;}
if(!in_array(strtolower((string)$config['host']),['localhost','127.0.0.1','::1'],true)||!in_array($config['database'],['thpt_management','thpt_day12_seed_test'],true)){
    fwrite(STDERR,"Refusing non-local or unapproved database.\n");exit(1);
}
spl_autoload_register(static function(string $class)use($root):void {if(str_starts_with($class,'App\\')){$file=$root.'/src/'.str_replace('\\','/',substr($class,4)).'.php';if(is_file($file))require_once $file;}});
use App\Database\Connection;
use App\Http\HttpException;
use App\Modules\Timetable\Timetable;
$db=Connection::open();
function q12t(PDO $db,string $sql,array $args=[]):PDOStatement {$s=$db->prepare($sql);$s->execute($args);return $s;}
function v12t(PDO $db,string $sql,array $args=[]):mixed {return q12t($db,$sql,$args)->fetchColumn();}
function seen12t(PDO $db,string $id):bool {return (bool)v12t($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$id]);}
function mark12t(PDO $db,string $id):void {q12t($db,'INSERT IGNORE INTO catalog_seed_state(id) VALUES(?)',[$id]);}
$counts=['periods'=>0,'published'=>0,'pending_review'=>0,'skipped'=>0];
try {
    if((int)v12t($db,"SELECT GET_LOCK('thpt-demo-timetable-12',5)")!==1)throw new RuntimeException('Seed busy');
    $actor=v12t($db,"SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.username='demo.academic' AND u.is_active=1 AND r.code='ACADEMIC_AFFAIRS'");
    if(!$actor)throw new RuntimeException('Active demo.academic actor required');
    $user=['id'=>(int)$actor];
    $cur=q12t($db,'SELECT c.academic_year_id,c.semester_id FROM academic_catalog_current c WHERE c.id=1')->fetch(PDO::FETCH_ASSOC);
    if(!$cur||!$cur['academic_year_id']||!$cur['semester_id'])throw new RuntimeException('Current academic year/semester required');
    $periods=[['07:00','07:45'],['07:50','08:35'],['08:50','09:35'],['09:40','10:25'],['10:30','11:15'],['13:00','13:45'],['13:50','14:35'],['14:50','15:35'],['15:40','16:25']];$periodIds=[];
    foreach($periods as $i=>[$start,$end]){
        $number=$i+1;$code=sprintf('D12-P%02d',$number);$marker='demo12:period:'.$code;
        $old=q12t($db,'SELECT id,is_active,start_time,end_time FROM lesson_periods WHERE code=?',[$code])->fetch(PDO::FETCH_ASSOC);
        if(!$old&&!seen12t($db,$marker)){
            try{$old=Timetable::periodSave($user,null,['code'=>$code,'name'=>'Tiết '.$number,'display_order'=>$number,'session'=>$number<=5?'morning':'afternoon','start_time'=>$start,'end_time'=>$end,'is_active'=>true]);$counts['periods']++;mark12t($db,$marker);}catch(HttpException $e){echo "SKIP $code: incompatible existing period\n";$counts['skipped']++;continue;}
        }
        if($old&&(int)$old['is_active']===1){$periodIds[$number]=(int)$old['id'];if(!seen12t($db,$marker))mark12t($db,$marker);}
    }
    $rooms=q12t($db,"SELECT r.id FROM rooms r LEFT JOIN room_details d ON d.room_id=r.id WHERE r.is_active=1 AND COALESCE(d.status,'active')='active' AND COALESCE(d.capacity,9999)>=40 ORDER BY r.id LIMIT 3")->fetchAll(PDO::FETCH_COLUMN);
    if(count($rooms)<3)throw new RuntimeException('At least three active suitable demo rooms required');
    $zone=new DateTimeZone('Asia/Ho_Chi_Minh');$monday=(new DateTimeImmutable('today',$zone))->modify('monday this week');
    foreach(['10A1','11A1','12A1'] as $ci=>$code){
        $class=v12t($db,'SELECT id FROM classes WHERE academic_year_id=? AND code=? AND is_active=1',[$cur['academic_year_id'],$code]);
        if(!$class||!seen12t($db,'demo09:class:'.$class)){echo "SKIP $code: demo class unavailable\n";continue;}
        $assignments=q12t($db,"SELECT a.id FROM teaching_assignments a JOIN teachers t ON t.id=a.teacher_id JOIN teacher_details td ON td.teacher_id=t.id JOIN subjects s ON s.id=a.subject_id JOIN users u ON u.id=t.user_id JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE a.class_id=? AND a.semester_id=? AND a.is_active=1 AND t.is_active=1 AND td.status='active' AND td.main_subject_id=a.subject_id AND s.is_active=1 AND u.is_active=1 AND r.code='SUBJECT_TEACHER' ORDER BY s.code",[$class,$cur['semester_id']])->fetchAll(PDO::FETCH_COLUMN);
        if(!$assignments){echo "SKIP $code: no suitable assignment\n";continue;}
        for($week=0;$week<2;$week++)for($day=0;$day<5;$day++)for($slot=0;$slot<2;$slot++){
            $date=$monday->modify('+'.($week*7+$day).' days')->format('Y-m-d');$periodNo=$ci+1+$slot*3;$periodId=$periodIds[$periodNo]??null;
            if(!$periodId){$counts['skipped']++;continue;}
            $marker='demo12:slot:'.$date.':'.$class.':'.$periodId;
            if(seen12t($db,$marker)){
                // A previous create may have succeeded while publication failed. Never publish an edited draft silently.
                if(v12t($db,"SELECT e.id FROM timetable_entries e JOIN teaching_assignments a ON a.id=e.assignment_id WHERE a.class_id=? AND e.lesson_date=? AND e.period_id=? AND e.status='draft' LIMIT 1",[$class,$date,$periodId]))$counts['pending_review']++;
                continue;
            }
            // Never replace a preexisting user-created lesson in this class/period, regardless of its state.
            if(v12t($db,'SELECT e.id FROM timetable_entries e JOIN teaching_assignments a ON a.id=e.assignment_id WHERE a.class_id=? AND e.lesson_date=? AND e.period_id=? LIMIT 1',[$class,$date,$periodId])){mark12t($db,$marker);$counts['skipped']++;continue;}
            $assignment=(int)$assignments[($day*2+$slot+$ci)%count($assignments)];
            $payload=['assignment_id'=>$assignment,'lesson_date'=>$date,'period_id'=>$periodId,'room_id'=>(int)$rooms[$ci],'notes'=>'Dữ liệu minh họa phát triển — seed CLI'];
            $created=null;
            try {
                $check=Timetable::check($user,$payload);if(!$check['valid']){$counts['skipped']++;continue;}
                $created=Timetable::create($user,$payload);mark12t($db,$marker);
                Timetable::publish($user,(int)$created['id']);$counts['published']++;
            }catch(HttpException $e){if($created){echo "REVIEW $code $date: seed draft was not published\n";$counts['pending_review']++;}else{echo "SKIP $code $date: validation/conflict\n";$counts['skipped']++;}}
        }
    }
    echo 'Seed result: '.json_encode($counts,JSON_THROW_ON_ERROR)."\n";
}catch(Throwable $e){fwrite(STDERR,'Timetable seed failed. '.get_class($e)."\n");exit(1);}
finally{try{v12t($db,"SELECT RELEASE_LOCK('thpt-demo-timetable-12')");}catch(Throwable $ignored){}}
