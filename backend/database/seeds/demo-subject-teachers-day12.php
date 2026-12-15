<?php
declare(strict_types=1);

// Development-only. Never send mail, replace passwords or elevate existing users.
if (PHP_SAPI !== 'cli' || getenv('APP_ENV') !== 'development' || getenv('THPT_SEED_DEMO') !== '1') {
    fwrite(STDERR, "Set APP_ENV=development and THPT_SEED_DEMO=1; CLI only.\n"); exit(1);
}
$root=dirname(__DIR__,2); $local=$root.'/config/database.local.php';
$config=require (is_file($local)?$local:$root.'/config/database.example.php');
foreach($config as $key=>$value) { $override=getenv('THPT_DB_'.strtoupper($key)); if($override!==false)$config[$key]=$override; }
if(!in_array(strtolower((string)$config['host']),['localhost','127.0.0.1','::1'],true)
    || !in_array($config['database'],['thpt_management','thpt_day12_seed_test'],true)) {
    fwrite(STDERR,"Refusing non-local or unapproved database.\n"); exit(1);
}
require_once $root.'/src/Database/Connection.php';
$db=App\Database\Connection::open();
function query12(PDO $db,string $sql,array $args=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($args);return $s;}
function value12(PDO $db,string $sql,array $args=[]): mixed {return query12($db,$sql,$args)->fetchColumn();}
function mark12(PDO $db,string $key): void {query12($db,'INSERT IGNORE INTO catalog_seed_state(id) VALUES(?)',[$key]);}
function marked12(PDO $db,string $key): bool {return (bool)value12($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$key]);}
$path=$root.'/storage/private/'.($config['database']==='thpt_management'?'dev-day12-users.local.json':'day12-seed-test-users.local.json');
$temporary=$path.'.tmp'; $counts=['users'=>0,'teachers'=>0,'linked'=>0,'assignments'=>0]; $newCredentials=[];
$originalCredentials=null; $credentialsPublished=false;
try {
    if((int)value12($db,"SELECT GET_LOCK('thpt-demo-seed-12',5)")!==1)throw new RuntimeException('Seed busy');
    $db->beginTransaction();
    if(!value12($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE'))throw new RuntimeException('Migration missing');
    $credentials=[];
    if(is_file($path)) {$originalCredentials=file_get_contents($path);if($originalCredentials===false)throw new RuntimeException('Cannot read credential file');$credentials=json_decode($originalCredentials,true,32,JSON_THROW_ON_ERROR); if(!is_array($credentials))throw new RuntimeException('Invalid credential file');}
    $role=value12($db,"SELECT id FROM roles WHERE code='SUBJECT_TEACHER'");
    if(!$role)throw new RuntimeException('Subject teacher role missing');
    $current=query12($db,'SELECT y.id year_id,s.id semester_id,s.starts_on,s.ends_on FROM academic_catalog_current c JOIN academic_years y ON y.id=c.academic_year_id JOIN semesters s ON s.id=c.semester_id AND s.academic_year_id=y.id WHERE c.id=1 AND CURDATE() BETWEEN s.starts_on AND s.ends_on')->fetch(PDO::FETCH_ASSOC);
    if(!$current)throw new RuntimeException('No current semester');
    $rows=[
        ['demo.literature','NGUVAN','D12-GV007','Trần Ngọc Mai'],
        ['demo.physics','VATLY','D9-GV004',null],
        ['demo.chemistry','HOAHOC','D9-GV005',null],
        ['demo.biology','SINHHOC','D9-GV006',null],
    ];
    foreach($rows as [$username,$subjectCode,$teacherCode,$newTeacherName]) {
        $subject=value12($db,'SELECT id FROM subjects WHERE code=? AND is_active=1',[$subjectCode]);
        if(!$subject){echo "SKIP $username: subject unavailable\n";continue;}
        $key='demo12:user:'.$username;
        $teacher=query12($db,'SELECT t.id,t.user_id,t.is_active,d.status,d.main_subject_id FROM teachers t LEFT JOIN teacher_details d ON d.teacher_id=t.id WHERE t.code=?',[$teacherCode])->fetch(PDO::FETCH_ASSOC);
        $existingUser=value12($db,'SELECT id FROM users WHERE username=?',[$username]);
        if(!marked12($db,$key)) {
            if($existingUser || isset($credentials[$username])) {echo "SKIP $username: existing account or local credential is not seed-owned\n";continue;}
            if($newTeacherName===null && (!$teacher || $teacher['user_id']!==null || !(int)$teacher['is_active'] || $teacher['status']!=='active' || (int)$teacher['main_subject_id']!==(int)$subject || !marked12($db,'demo09:teacher:'.$teacher['id']))) {echo "SKIP $username: existing demo profile unavailable or changed\n";continue;}
            if($newTeacherName!==null && $teacher) {echo "SKIP $username: teacher code already used\n";continue;}
            $password=bin2hex(random_bytes(18));
            query12($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',[$username,password_hash($password,PASSWORD_DEFAULT)]);$user=(int)$db->lastInsertId();
            query12($db,'INSERT INTO user_roles(user_id,role_id) VALUES(?,?)',[$user,$role]);$counts['users']++;
            if($newTeacherName!==null){query12($db,'INSERT INTO teachers(code,user_id,full_name,is_active) VALUES(?,?,?,1)',[$teacherCode,$user,$newTeacherName]);$teacherId=(int)$db->lastInsertId();query12($db,"INSERT INTO teacher_details(teacher_id,main_subject_id,status) VALUES(?,?,'active')",[$teacherId,$subject]);mark12($db,'demo12:teacher:'.$teacherId);$counts['teachers']++;}
            else {$teacherId=(int)$teacher['id'];$s=query12($db,'UPDATE teachers SET user_id=? WHERE id=? AND user_id IS NULL',[$user,$teacherId]);if($s->rowCount()!==1)throw new RuntimeException('Teacher link changed');$counts['linked']++;}
            $credentials[$username]=['password'=>$password,'roles'=>['SUBJECT_TEACHER']];$newCredentials[$username]=true;mark12($db,$key);
        }
        // On rerun, never repair, replace, elevate, or recreate a deliberately changed account/profile.
        $teacher=query12($db,"SELECT t.id FROM teachers t JOIN teacher_details d ON d.teacher_id=t.id JOIN users u ON u.id=t.user_id JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE t.code=? AND u.username=? AND u.is_active=1 AND t.is_active=1 AND d.status='active' AND d.main_subject_id=? AND r.code='SUBJECT_TEACHER'",[$teacherCode,$username,$subject])->fetchColumn();
        if(!$teacher){echo "SKIP $username: account/profile no longer eligible\n";continue;}
        if(!isset($credentials[$username]))echo "NOTICE $username: credential file missing entry; password was not changed\n";
        foreach(['10A1','11A1','12A1'] as $classCode){
            $class=value12($db,'SELECT id FROM classes WHERE academic_year_id=? AND code=? AND is_active=1',[$current['year_id'],$classCode]);
            if(!$class || !marked12($db,'demo09:class:'.$class))continue;
            $assignKey='demo12:teach:'.$teacher.':'.$class.':'.$subject.':'.$current['semester_id'];
            if(marked12($db,$assignKey))continue;
            $existing=value12($db,'SELECT id FROM teaching_assignments WHERE class_id=? AND subject_id=? AND semester_id=?',[$class,$subject,$current['semester_id']]);
            if(!$existing){query12($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES(?,?,?,?,1)',[$teacher,$class,$subject,$current['semester_id']]);$id=(int)$db->lastInsertId();query12($db,'INSERT INTO teaching_assignment_details(assignment_id,starts_on,ends_on,notes) VALUES(?,?,?,?)',[$id,$current['starts_on'],$current['ends_on'],'Dữ liệu minh họa phát triển']);mark12($db,'demo12:assignment-owned:'.$id);$counts['assignments']++;}
            mark12($db,$assignKey);
        }
    }
    if($newCredentials){
        $encoded=json_encode($credentials,JSON_UNESCAPED_UNICODE|JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR)."\n";
        if(file_put_contents($temporary,$encoded,LOCK_EX)!==strlen($encoded))throw new RuntimeException('Cannot write credential file');
        @chmod($temporary,0600);
        // Publishing the private file before commit ensures a failure cannot leave accounts without their generated passwords.
        if(!rename($temporary,$path))throw new RuntimeException('Cannot publish credential file');
        $credentialsPublished=true;
    }
    $db->commit();echo 'Inserted: '.json_encode($counts,JSON_THROW_ON_ERROR)."\n";
    echo "Credentials: backend/storage/private/".basename($path)." (local only)\n";
} catch(Throwable $e) {
    if($db->inTransaction())$db->rollBack();
    if(is_file($temporary))@unlink($temporary);
    if($credentialsPublished){
        // If commit fails, restore the previous local file so a subsequent run is not blocked by orphaned passwords.
        if($originalCredentials===null)@unlink($path);
        else if(file_put_contents($temporary,$originalCredentials,LOCK_EX)===strlen($originalCredentials))@rename($temporary,$path);
    }
    fwrite(STDERR,'Seed failed; transaction rolled back. '.get_class($e)."\n");exit(1);
} finally {try {value12($db,"SELECT RELEASE_LOCK('thpt-demo-seed-12')");}catch(Throwable $ignored){}}
