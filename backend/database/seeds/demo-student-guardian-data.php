<?php
declare(strict_types=1);

// Development-only companion to the Day 9 seed. No HTTP entry point.
if (PHP_SAPI !== 'cli' || getenv('APP_ENV') !== 'development' || getenv('THPT_SEED_DEMO') !== '1') {
    fwrite(STDERR, "Set APP_ENV=development and THPT_SEED_DEMO=1; CLI only.\n"); exit(1);
}
$root=dirname(__DIR__,2);
$local=$root.'/config/database.local.php';
$config=require(is_file($local)?$local:$root.'/config/database.example.php');
foreach ($config as $key=>$value) { $env=getenv('THPT_DB_'.strtoupper($key)); if ($env!==false) $config[$key]=$env; }
if (!in_array(strtolower((string)$config['host']),['127.0.0.1','localhost','::1'],true)
    || !in_array($config['database'],['thpt_management','thpt_day10_seed_test'],true)) {
    fwrite(STDERR,"Refusing non-local or unapproved database.\n"); exit(1);
}
require_once $root.'/src/Database/Connection.php';
$db=App\Database\Connection::open();
$counts=[];
function execSeed(PDO $db,string $sql,array $args=[]): PDOStatement { $q=$db->prepare($sql);$q->execute($args);return $q; }
function scalarSeed(PDO $db,string $sql,array $args=[]): mixed { return execSeed($db,$sql,$args)->fetchColumn(); }
function hasMarker(PDO $db,string $key): bool {return (bool)scalarSeed($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$key]);}
function putMarker(PDO $db,string $key): void {execSeed($db,'INSERT IGNORE INTO catalog_seed_state(id) VALUES(?)',[$key]);}
function onceSeed(PDO $db,string $key,callable $action): void {
    if (hasMarker($db,$key)) return;
    $action(); putMarker($db,$key);
}
function existingDemo(PDO $db,string $table,string $code,string $type): ?int {
    if (!in_array($table,['students','guardians','teachers','classes'],true)) throw new RuntimeException('Unexpected table');
    $s=execSeed($db,"SELECT id FROM $table WHERE code=?",[$code]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) {
        if (hasMarker($db,'demo09:'.$type.':'.$id) || hasMarker($db,'demo10:'.$type.':'.$id)) return (int)$id;
    }
    return null;
}
function sampleProfile(PDO $db,string $table,string $type,string $code,array $fields): ?int {
    global $counts;
    if (!in_array($table,['students','guardians'],true)) throw new RuntimeException('Unexpected profile');
    $id=existingDemo($db,$table,$code,$type); if ($id!==null) return $id;
    $key='demo10:created:'.$code;
    if (hasMarker($db,$key)) {echo "SKIP $code: previously removed or renamed\n";return null;}
    if (scalarSeed($db,"SELECT 1 FROM $table WHERE code=?",[$code])) {echo "SKIP $code: code in use\n";return null;}
    $fields=['code'=>$code]+$fields; $names=array_keys($fields);
    execSeed($db,"INSERT INTO $table (".implode(',',$names).") VALUES (".implode(',',array_fill(0,count($names),'?')).')',array_values($fields));
    $id=(int)$db->lastInsertId();putMarker($db,'demo10:'.$type.':'.$id);putMarker($db,$key);
    $counts[$type]=($counts[$type]??0)+1;return $id;
}
try {
    if ((int)scalarSeed($db,"SELECT GET_LOCK('thpt-demo-seed-09',5)")!==1) throw new RuntimeException('Seed busy');
    $db->beginTransaction();
    $students=[]; $guardians=[];
    foreach (['HS001','D9-HS002','D9-HS003','D9-HS004','D9-HS005','D9-HS006'] as $code) {
        $id=existingDemo($db,'students',$code,'student');if ($id!==null) $students[$code]=$id;
    }
    foreach (['PH001','D9-PH002','D9-PH003'] as $code) {
        $id=existingDemo($db,'guardians',$code,'guardian');if ($id!==null) $guardians[$code]=$id;
    }
    $newStudents=[
        ['D10-HS007','Phan Bảo Ngọc','2009-09-09','female','active','11A1'],
        ['D10-HS008','Trần An Khang','2009-10-10','male','active','11A1'],
        ['D10-HS009','Lê Gia Hân','2009-11-11','female','active','11A1'],
        ['D10-HS010','Ngô Nhật Minh','2008-09-12','male','active','12A1'],
        ['D10-HS011','Bùi Diệu Anh','2008-10-13','female','active','12A1'],
        ['D10-HS012','Đặng Hải Nam','2010-03-14','male','active','10A1'],
        ['D10-HS013','Vũ Ngọc Hà','2010-04-15','female','active','10A1'],
        ['D10-HS014','Lý Tuấn Kiệt','2009-05-16','male','reserved',null],
        ['D10-HS015','Trương Khánh Linh','2009-06-17','female','transferred',null],
    ];
    foreach ($newStudents as [$code,$name,$dob,$gender,$status,$class]) {
        $id=sampleProfile($db,'students','student',$code,['full_name'=>$name,'date_of_birth'=>$dob,'gender'=>$gender,'is_active'=>(int)in_array($status,['active','reserved'],true)]);
        if ($id===null) continue;$students[$code]=$id;
        onceSeed($db,'demo10:student-details:'.$id,function()use($db,$id,$status):void{
            execSeed($db,'INSERT IGNORE INTO student_details(student_id,status) VALUES(?,?)',[$id,$status]);
        });
    }
    $newGuardians=[['D10-PH004','Phan Thị Mai'],['D10-PH005','Trần Văn Bình'],['D10-PH006','Lê Thị Ngọc'],
        ['D10-PH007','Ngô Văn Phúc'],['D10-PH008','Bùi Thị An'],['D10-PH009','Đặng Văn Khoa']];
    foreach($newGuardians as [$code,$name]) {
        $id=sampleProfile($db,'guardians','guardian',$code,['full_name'=>$name,'is_active'=>1]);
        if ($id!==null) $guardians[$code]=$id;
    }
    // Fill only values that are empty, exactly once per known demo profile. A later
    // intentional deletion stays deleted on reruns; untouched fields remain untouched.
    foreach($students as $code=>$id) onceSeed($db,'demo10:student-fill:'.$id,function()use($db,$id,$code):void{
        execSeed($db,'UPDATE students SET email=COALESCE(NULLIF(email,\'\'),?) WHERE id=?',[strtolower($code).'@example.invalid',$id]);
        execSeed($db,'INSERT IGNORE INTO student_details(student_id) VALUES(?)',[$id]);
        execSeed($db,"UPDATE student_details SET permanent_address=COALESCE(NULLIF(permanent_address,''),?),admitted_on=COALESCE(admitted_on,?) WHERE student_id=?",['Địa chỉ minh họa, phường Học Đường','2025-09-01',$id]);
    });
    foreach($guardians as $code=>$id) onceSeed($db,'demo10:guardian-fill:'.$id,function()use($db,$id,$code):void{
        execSeed($db,'UPDATE guardians SET email=COALESCE(NULLIF(email,\'\'),?) WHERE id=?',[strtolower($code).'@example.invalid',$id]);
        execSeed($db,'INSERT IGNORE INTO guardian_details(guardian_id) VALUES(?)',[$id]);
        execSeed($db,"UPDATE guardian_details SET address=COALESCE(NULLIF(address,''),?),occupation=COALESCE(NULLIF(occupation,''),?) WHERE guardian_id=?",['Địa chỉ minh họa, phường Học Đường','Nghề nghiệp minh họa',$id]);
    });
    foreach(['GV001','GV002','GV003','D9-GV004','D9-GV005','D9-GV006'] as $code) {
        $id=existingDemo($db,'teachers',$code,'teacher');if ($id===null) continue;
        onceSeed($db,'demo10:teacher-fill:'.$id,function()use($db,$id):void{
            execSeed($db,"UPDATE teacher_details SET department=COALESCE(NULLIF(department,''),?),position=COALESCE(NULLIF(position,''),?),started_on=COALESCE(started_on,?) WHERE teacher_id=?",['Tổ chuyên môn minh họa','Giáo viên','2020-09-01',$id]);
        });
    }
    // Only use pre-existing demo-owned classes for the current academic year.
    $year=scalarSeed($db,'SELECT academic_year_id FROM academic_catalog_current WHERE id=1');
    $yearStart=$year?scalarSeed($db,'SELECT starts_on FROM academic_years WHERE id=?',[$year]):false;
    if ($year && $yearStart) foreach($newStudents as [$code,$name,$dob,$gender,$status,$class]) {
        if (!$class || !isset($students[$code])) continue;
        $classId=scalarSeed($db,'SELECT id FROM classes WHERE academic_year_id=? AND code=?',[$year,$class]);
        if (!$classId || !hasMarker($db,'demo09:class:'.$classId)) continue;
        $studentId=$students[$code];$key='demo10:enroll:'.$studentId.':'.$classId;
        onceSeed($db,$key,function()use($db,$studentId,$classId,$yearStart,&$counts):void{
            if (!scalarSeed($db,"SELECT 1 FROM class_enrollments WHERE student_id=? AND status='active' AND (ends_on IS NULL OR ends_on>=CURDATE())",[$studentId])) {
                execSeed($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES(?,?,?,'active')",[$studentId,$classId,$yearStart]);$counts['enrollment']=($counts['enrollment']??0)+1;
            }
        });
    }
    $links=[['HS001','D9-PH002','Mẹ'],['D9-HS002','PH001','Người giám hộ'],
        ['D9-HS003','D10-PH004','Mẹ'],['D9-HS004','D10-PH005','Cha'],['D9-HS005','D10-PH006','Mẹ'],
        ['D9-HS006','D10-PH007','Cha'],['D10-HS007','D10-PH004','Cha'],['D10-HS008','D10-PH005','Mẹ'],
        ['D10-HS009','D10-PH006','Cha'],['D10-HS010','D10-PH007','Mẹ'],['D10-HS011','D10-PH008','Cha'],
        ['D10-HS012','D10-PH009','Mẹ'],['D10-HS013','D10-PH008','Mẹ']];
    foreach($links as [$sc,$gc,$relationship]) {
        if (!isset($students[$sc],$guardians[$gc])) continue;
        $sid=$students[$sc];$gid=$guardians[$gc];
        onceSeed($db,'demo10:relation:'.$sid.':'.$gid,function()use($db,$sid,$gid,$relationship,&$counts):void{
            if (!scalarSeed($db,'SELECT 1 FROM student_guardians WHERE student_id=? AND guardian_id=?',[$sid,$gid])) {
                execSeed($db,'INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on,is_active) VALUES(?,?,?,?,1)',[$sid,$gid,$relationship,'2025-09-01']);
                $counts['relationship']=($counts['relationship']??0)+1;
            }
        });
    }
    foreach ($students as $sid) onceSeed($db,'demo10:primary:'.$sid,function()use($db,$sid):void {
        if (scalarSeed($db,'SELECT 1 FROM student_guardian_details WHERE student_id=? AND is_primary=1',[$sid])) return;
        $gid=scalarSeed($db,"SELECT guardian_id FROM student_guardians WHERE student_id=? AND is_active=1 AND starts_on<=CURDATE() AND (ends_on IS NULL OR ends_on>=CURDATE()) ORDER BY guardian_id LIMIT 1",[$sid]);
        if ($gid) execSeed($db,'INSERT IGNORE INTO student_guardian_details(student_id,guardian_id,is_primary) VALUES(?,?,1)',[$sid,$gid]);
    });
    $db->commit();echo 'Inserted: '.json_encode($counts,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
    echo "Existing credentials, roles, account security and demo edits were preserved.\n";
} catch(Throwable $e) {
    if($db->inTransaction())$db->rollBack();fwrite(STDERR,'Seed failed; transaction rolled back. '.get_class($e)."\n");exit(1);
} finally {try{scalarSeed($db,"SELECT RELEASE_LOCK('thpt-demo-seed-09')");}catch(Throwable $ignored){}}
