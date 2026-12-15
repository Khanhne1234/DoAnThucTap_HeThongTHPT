<?php
declare(strict_types=1);

// Development-only, deliberately restricted to the named local databases.
if (PHP_SAPI !== 'cli' || getenv('APP_ENV') !== 'development' || getenv('THPT_SEED_DEMO') !== '1') {
    fwrite(STDERR, "Set APP_ENV=development and THPT_SEED_DEMO=1; CLI only.\n"); exit(1);
}
$root = dirname(__DIR__, 2);
$local = $root . '/config/database.local.php';
$config = require (is_file($local) ? $local : $root . '/config/database.example.php');
foreach ($config as $key => $value) {
    $override = getenv('THPT_DB_' . strtoupper($key));
    if ($override !== false) $config[$key] = $override;
}
if (!in_array(strtolower((string)$config['host']), ['127.0.0.1','localhost','::1'], true)
    || !in_array($config['database'], ['thpt_management','thpt_day09_seed_test','thpt_day10_seed_test'], true)) {
    fwrite(STDERR, "Refusing non-local or unapproved database.\n"); exit(1);
}
require_once $root . '/src/Database/Connection.php';
$db = App\Database\Connection::open();
$counts = []; $createdRows = [];
function query(PDO $db, string $sql, array $args=[]): PDOStatement { $s=$db->prepare($sql); $s->execute($args); return $s; }
function one(PDO $db, string $sql, array $args=[]): mixed { return query($db,$sql,$args)->fetchColumn(); }
function owned(PDO $db, string $type, int $id): bool { return (bool)one($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',["demo09:$type:$id"]); }
function mark(PDO $db, string $type, int $id): void { query($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',["demo09:$type:$id"]); }
function account(PDO $db, string $username, string $role): ?int {
    $id=one($db, 'SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE u.username=? AND r.code=?', [$username,$role]);
    return $id === false ? null : (int)$id;
}
function sample(PDO $db, string $table, string $type, string $code, array $data, ?int $userId=null): ?int {
    global $counts, $createdRows;
    if (!in_array($table,['teachers','students','guardians','classes'],true)) throw new RuntimeException('Unexpected table');
    if ($userId !== null) {
        $linked=one($db,"SELECT id FROM $table WHERE user_id=?",[$userId]);
        if ($linked !== false) {
            if (owned($db,$type,(int)$linked)) return (int)$linked;
            echo "SKIP $type: account already linked to an existing profile\n"; return null;
        }
    }
    foreach ([$code,'D9-'.$code] as $candidate) {
        $where=$table==='classes' ? 'academic_year_id=? AND code=?' : 'code=?';
        $args=$table==='classes' ? [$data['academic_year_id'],$candidate] : [$candidate];
        $existing=query($db,"SELECT ".($table==='classes'?'id':'id,user_id')." FROM $table WHERE $where",$args)->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            $sameAccount=$table==='classes' || ($userId === null ? $existing['user_id']===null : (int)$existing['user_id']===$userId);
            if ($sameAccount && owned($db,$type,(int)$existing['id'])) return (int)$existing['id'];
            continue;
        }
        $fields=['code'=>$candidate]+$data;
        if ($userId !== null) $fields['user_id']=$userId;
        $names=array_keys($fields);
        query($db,"INSERT INTO $table (".implode(',',$names).") VALUES (".implode(',',array_fill(0,count($names),'?')).')',array_values($fields));
        $id=(int)$db->lastInsertId(); mark($db,$type,$id); $createdRows[$type][$id]=true; $counts[$type]=($counts[$type]??0)+1; return $id;
    }
    echo "SKIP $type: both demo codes already used\n"; return null;
}
try {
    if ((int)one($db,"SELECT GET_LOCK('thpt-demo-seed-09',5)") !== 1) throw new RuntimeException('Seed busy');
    $db->beginTransaction();
    // Reuse Day 8 catalog rows; add only missing illustrative subjects/rooms.
    foreach ([['LICHSU','Lịch sử','History'],['DIALY','Địa lý','Geography'],['GDCD','Giáo dục công dân','Civic education']] as [$code,$name,$en]) {
        if (!one($db,'SELECT id FROM subjects WHERE code=?',[$code])) {
            query($db,'INSERT INTO subjects(code,name,is_active) VALUES(?,?,1)',[$code,$name]); $id=(int)$db->lastInsertId();
            query($db,'INSERT INTO subject_details(subject_id,name_en,description) VALUES(?,?,?)',[$id,$en,'Dữ liệu minh họa phát triển']); mark($db,'subject',$id); $counts['subject']=($counts['subject']??0)+1;
        }
    }
    foreach ([['D9-A104','Phòng A104','A',1,'general'],['D9-LAB01','Phòng thí nghiệm','B',2,'laboratory']] as [$code,$name,$building,$floor,$type]) {
        if (!one($db,'SELECT id FROM rooms WHERE code=?',[$code])) {
            query($db,'INSERT INTO rooms(code,name,description,is_active) VALUES(?,?,?,1)',[$code,$name,'Dữ liệu minh họa phát triển']);$id=(int)$db->lastInsertId();
            query($db,'INSERT INTO room_details(room_id,building,floor,capacity,room_type,status) VALUES(?,?,?,?,?,?)',[$id,$building,$floor,40,$type,'active']); mark($db,'room',$id); $counts['room']=($counts['room']??0)+1;
        }
    }
    // Current selection: preserve anything already set; choose a currently applicable active year only if empty.
    $current=query($db,'SELECT academic_year_id,semester_id FROM academic_catalog_current WHERE id=1 FOR UPDATE')->fetch(PDO::FETCH_ASSOC);
    if (!$current) throw new RuntimeException('Missing catalog singleton');
    $year=$current['academic_year_id'] ? (int)$current['academic_year_id'] : null;
    if (!$year && !$current['semester_id']) {
        $id=one($db,"SELECT y.id FROM academic_years y LEFT JOIN academic_year_details d ON d.academic_year_id=y.id WHERE y.starts_on<=CURDATE() AND y.ends_on>=CURDATE() AND COALESCE(d.status,'active')='active' ORDER BY y.id LIMIT 1");
        if ($id !== false) { $year=(int)$id; $sem=one($db,"SELECT s.id FROM semesters s LEFT JOIN semester_details d ON d.semester_id=s.id WHERE s.academic_year_id=? AND s.starts_on<=CURDATE() AND s.ends_on>=CURDATE() AND COALESCE(d.status,'active')='active' LIMIT 1",[$year]);
            query($db,'UPDATE academic_catalog_current SET academic_year_id=?, semester_id=? WHERE id=1 AND academic_year_id IS NULL AND semester_id IS NULL',[$year,$sem===false?null:(int)$sem]); echo "Current period selected only because previously unset.\n";
        }
    }
    if (!$year) { $id=one($db,"SELECT y.id FROM academic_years y LEFT JOIN academic_year_details d ON d.academic_year_id=y.id WHERE COALESCE(d.status,'active')='active' ORDER BY y.starts_on DESC LIMIT 1"); $year=$id===false?null:(int)$id; }
    $subjects=[];
    foreach (['TOAN','NGUVAN','TIENGANH','VATLY','HOAHOC','SINHHOC'] as $code) { $id=one($db,'SELECT id FROM subjects WHERE code=? AND is_active=1',[$code]); $subjects[$code]=$id===false?null:(int)$id; }
    $teachers=[];
    $teacherRows=[
        ['GV001','Nguyễn Văn Minh','demo.subject','SUBJECT_TEACHER','TOAN','Cử nhân Sư phạm Toán'],
        ['GV002','Trần Thị Lan','demo.homeroom','HOMEROOM_TEACHER','NGUVAN','Cử nhân Sư phạm Ngữ văn'],
        ['GV003','Lê Hoàng Nam','demo.teacher','SUBJECT_TEACHER','TIENGANH','Cử nhân Sư phạm Tiếng Anh'],
        ['D9-GV004','Phạm Thị Hương',null,null,'VATLY','Cử nhân Sư phạm Vật lý'],
        ['D9-GV005','Đỗ Anh Tuấn',null,null,'HOAHOC','Cử nhân Sư phạm Hóa học'],
        ['D9-GV006','Võ Thị Mai',null,null,'SINHHOC','Cử nhân Sư phạm Sinh học'],
    ];
    foreach ($teacherRows as [$code,$name,$username,$role,$subject,$qualification]) {
        $userId=$username ? account($db,$username,$role) : null;
        if ($username && !$userId) { echo "SKIP $username: missing account or required role\n"; continue; }
        $id=sample($db,'teachers','teacher',$code,['full_name'=>$name,'email'=>strtolower(str_replace('-','',$code)).'@example.invalid','is_active'=>1],$userId);
        if (!$id) continue; $teachers[$code]=$id;
        if (!empty($createdRows['teacher'][$id])) {
            query($db,'INSERT INTO teacher_details(teacher_id,main_subject_id,qualification,status) VALUES(?,?,?,?)',[$id,$subjects[$subject],$qualification,'active']);
        }
    }
    $students=[];
    foreach ([['HS001','Nguyễn Minh Anh','demo.student','2009-03-15','female'],['D9-HS002','Phạm Thu Hà',null,'2009-04-16','female'],
        ['D9-HS003','Lê Quốc Bảo',null,'2009-05-17','male'],['D9-HS004','Trần Gia Linh',null,'2008-06-18','female'],
        ['D9-HS005','Đỗ Minh Quân',null,'2008-07-19','male'],['D9-HS006','Võ Khánh An',null,'2010-08-20','other']] as [$code,$name,$username,$dob,$gender]) {
        $uid=$username ? account($db,$username,'STUDENT') : null;
        if ($username && !$uid) { echo "SKIP $username: missing account or required role\n"; continue; }
        $id=sample($db,'students','student',$code,['full_name'=>$name,'date_of_birth'=>$dob,'gender'=>$gender,'is_active'=>1],$uid); if ($id) $students[$code]=$id;
    }
    $guardians=[];
    foreach ([['PH001','Nguyễn Văn An','demo.guardian'],['D9-PH002','Phạm Thị Hồng',null],['D9-PH003','Lê Văn Bình',null]] as [$code,$name,$username]) {
        $uid=$username ? account($db,$username,'GUARDIAN') : null;
        if ($username && !$uid) { echo "SKIP $username: missing account or required role\n"; continue; }
        $id=sample($db,'guardians','guardian',$code,['full_name'=>$name,'is_active'=>1],$uid); if ($id) $guardians[$code]=$id;
    }
    foreach ([['HS001','PH001','Cha'],['D9-HS002','D9-PH002','Mẹ'],['D9-HS003','D9-PH003','Cha']] as [$sc,$gc,$relation]) {
        if (isset($students[$sc],$guardians[$gc])) {
            $marker='demo09:sg:'.$students[$sc].':'.$guardians[$gc];
            if (!one($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$marker])) {
                if (!one($db,'SELECT 1 FROM student_guardians WHERE student_id=? AND guardian_id=?',[$students[$sc],$guardians[$gc]])) {
                    query($db,'INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on,is_active) VALUES(?,?,?,?,1)',[$students[$sc],$guardians[$gc],$relation,'2025-09-01']); $counts['guardian_links']=($counts['guardian_links']??0)+1;
                }
                query($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',[$marker]);
            }
        }
    }
    if ($year) {
        $yearStart=(string)one($db,'SELECT starts_on FROM academic_years WHERE id=?',[$year]); $classes=[];
        foreach ([['10A1',10],['11A1',11],['12A1',12]] as [$code,$grade]) {
            $id=sample($db,'classes','class',$code,['academic_year_id'=>$year,'name'=>$code,'grade'=>$grade,'is_active'=>1]); if ($id) $classes[$code]=$id;
        }
        foreach ([['HS001','11A1'],['D9-HS002','11A1'],['D9-HS003','11A1'],['D9-HS004','12A1'],['D9-HS005','12A1'],['D9-HS006','10A1']] as [$sc,$cc]) {
            if (isset($students[$sc],$classes[$cc])) {
                $marker='demo09:enroll:'.$students[$sc].':'.$classes[$cc];
                if (!one($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$marker])) {
                    if (!one($db,"SELECT 1 FROM class_enrollments WHERE student_id=? AND (status='active' AND (ends_on IS NULL OR ends_on>=CURDATE()) OR (class_id=? AND starts_on=?))",[$students[$sc],$classes[$cc],$yearStart])) {
                        query($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES(?,?,?,'active')",[$students[$sc],$classes[$cc],$yearStart]);$counts['enrollments']=($counts['enrollments']??0)+1;
                    }
                    query($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',[$marker]);
                }
            }
        }
        foreach ([['GV002','11A1'],['GV003','12A1']] as [$tc,$cc]) {
            if (isset($teachers[$tc],$classes[$cc])) {
                $marker='demo09:home:'.$teachers[$tc].':'.$classes[$cc];
                if (!one($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$marker])) {
                    if (!one($db,'SELECT 1 FROM homeroom_assignments WHERE class_id=? AND ((ends_on IS NULL OR ends_on>=CURDATE()) OR (teacher_id=? AND starts_on=?))',[$classes[$cc],$teachers[$tc],$yearStart])) {
                        query($db,'INSERT INTO homeroom_assignments(teacher_id,class_id,starts_on) VALUES(?,?,?)',[$teachers[$tc],$classes[$cc],$yearStart]);$counts['homeroom']=($counts['homeroom']??0)+1;
                    }
                    query($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',[$marker]);
                }
            }
        }
        $semester=one($db,'SELECT id FROM semesters WHERE academic_year_id=? ORDER BY number LIMIT 1',[$year]);
        if ($semester && isset($teachers['GV001'],$classes['11A1'],$subjects['TOAN']) && $subjects['TOAN']) {
            $marker='demo09:teach:'.$teachers['GV001'].':'.$classes['11A1'].':'.$subjects['TOAN'].':'.$semester;
            if (!one($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$marker])) {
                if (!one($db,'SELECT 1 FROM teaching_assignments WHERE teacher_id=? AND class_id=? AND subject_id=? AND semester_id=?',[$teachers['GV001'],$classes['11A1'],$subjects['TOAN'],$semester])) {
                    query($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES(?,?,?,?,1)',[$teachers['GV001'],$classes['11A1'],$subjects['TOAN'],$semester]); $counts['teaching']=($counts['teaching']??0)+1;
                }
                query($db,'INSERT INTO catalog_seed_state(id) VALUES(?)',[$marker]);
            }
        }
    } else echo "SKIP classes: no active school year.\n";
    $db->commit();
    echo 'Inserted: '.json_encode($counts,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
    echo "Existing records and all account credentials were preserved.\n";
} catch (Throwable $e) {
    if ($db->inTransaction()) $db->rollBack();
    fwrite(STDERR,"Seed failed; transaction rolled back. ".get_class($e)."\n"); exit(1);
} finally { try { one($db,"SELECT RELEASE_LOCK('thpt-demo-seed-09')"); } catch (Throwable $ignored) {} }
