<?php
declare(strict_types=1);

// Development-only, deliberately limited to named loopback databases.
if (PHP_SAPI !== 'cli' || getenv('APP_ENV') !== 'development' || getenv('THPT_SEED_DEMO') !== '1') {
    fwrite(STDERR, "Set APP_ENV=development and THPT_SEED_DEMO=1; CLI only.\n"); exit(1);
}
$root = dirname(__DIR__, 2);
$local = $root . '/config/database.local.php';
$config = require (is_file($local) ? $local : $root . '/config/database.example.php');
foreach ($config as $key => $value) { $override = getenv('THPT_DB_' . strtoupper($key)); if ($override !== false) $config[$key] = $override; }
if (!in_array(strtolower((string)$config['host']), ['localhost','127.0.0.1','::1'], true) || !in_array($config['database'], ['thpt_management','thpt_day11_seed_test'], true)) {
    fwrite(STDERR, "Refusing non-local or unapproved database.\n"); exit(1);
}
require_once $root . '/src/Database/Connection.php';
$db = App\Database\Connection::open();
function run11(PDO $db, string $sql, array $args=[]): PDOStatement { $stmt=$db->prepare($sql); $stmt->execute($args); return $stmt; }
function one11(PDO $db, string $sql, array $args=[]): mixed { return run11($db,$sql,$args)->fetchColumn(); }
function marked11(PDO $db, string $key): bool { return (bool)one11($db,'SELECT 1 FROM catalog_seed_state WHERE id=?',[$key]); }
function mark11(PDO $db, string $key): void { run11($db,'INSERT IGNORE INTO catalog_seed_state(id) VALUES(?)',[$key]); }
$counts=[];
try {
    if ((int)one11($db,"SELECT GET_LOCK('thpt-demo-seed-11',5)") !== 1) throw new RuntimeException('Seed busy');
    $db->beginTransaction();
    if (!one11($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')) throw new RuntimeException('Migration missing');
    $year=one11($db,'SELECT academic_year_id FROM academic_catalog_current WHERE id=1');
    $semester=one11($db,'SELECT semester_id FROM academic_catalog_current WHERE id=1');
    if (!$year) { echo "No current academic year; class and assignment samples skipped.\n"; }
    if ($year) {
        foreach ([['10A2',10],['11A2',11],['12A2',12]] as [$code,$grade]) {
            $key='demo11:class:'.$year.':'.$code;
            if (marked11($db,$key)) continue;
            $existing=one11($db,'SELECT id FROM classes WHERE academic_year_id=? AND code=?',[$year,$code]);
            if (!$existing) {
                run11($db,'INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES(?,?,?,?,1)',[$year,$code,$code,$grade]);
                $id=(int)$db->lastInsertId();run11($db,"INSERT INTO class_details(class_id,capacity,status) VALUES(?,40,'active')",[$id]);
                mark11($db,'demo11:class-owned:'.$id);$counts['classes']=($counts['classes']??0)+1;
            }
            // Mark even conflicts: never create later if an existing record was deliberately removed.
            mark11($db,$key);
        }
    }
    // Eligible, unassigned fictional students are available for manual practice.
    foreach ([['D11-HS016','Vũ Minh Thảo','2010-03-12','female'],['D11-HS017','Nguyễn Gia Khang','2010-04-14','male']] as [$code,$name,$birth,$gender]) {
        $key='demo11:student:'.$code;if(marked11($db,$key))continue;
        if (!one11($db,'SELECT id FROM students WHERE code=?',[$code])) {
            run11($db,'INSERT INTO students(code,full_name,date_of_birth,gender,email,is_active) VALUES(?,?,?,?,?,1)',[$code,$name,$birth,$gender,strtolower($code).'@example.invalid']);
            $id=(int)$db->lastInsertId();run11($db,"INSERT INTO student_details(student_id,status) VALUES(?,'active')",[$id]);
            mark11($db,'demo11:student-owned:'.$id);$counts['students']=($counts['students']??0)+1;
        }
        mark11($db,$key);
    }
    if ($year && $semester) {
        $period=run11($db,"SELECT starts_on,ends_on FROM semesters WHERE id=? AND academic_year_id=? AND starts_on<=CURDATE() AND ends_on>=CURDATE()",[$semester,$year])->fetch(PDO::FETCH_ASSOC);
        if ($period) foreach ([['GV001','TOAN'],['GV003','TIENGANH']] as [$teacherCode,$subjectCode]) {
            $teacher=one11($db,"SELECT t.id FROM teachers t JOIN teacher_details d ON d.teacher_id=t.id JOIN subjects s ON s.id=d.main_subject_id JOIN users u ON u.id=t.user_id JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE t.code=? AND s.code=? AND s.is_active=1 AND t.is_active=1 AND d.status='active' AND u.is_active=1 AND r.code='SUBJECT_TEACHER'",[$teacherCode,$subjectCode]);
            $subject=one11($db,'SELECT id FROM subjects WHERE code=? AND is_active=1',[$subjectCode]);
            if (!$teacher || !$subject) continue;
            foreach (['10A1','11A1','12A1'] as $classCode) {
                $class=one11($db,'SELECT id FROM classes WHERE academic_year_id=? AND code=? AND is_active=1',[$year,$classCode]);
                if (!$class || !marked11($db,'demo09:class:'.$class)) continue;
                $key='demo11:teach:'.$teacher.':'.$class.':'.$subject.':'.$semester;
                if (marked11($db,$key)) continue;
                // Never replace a pre-existing assignment, including an inactive historical one.
                $existing=one11($db,'SELECT id FROM teaching_assignments WHERE class_id=? AND subject_id=? AND semester_id=?',[$class,$subject,$semester]);
                if (!$existing) {
                    run11($db,'INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES(?,?,?,?,1)',[$teacher,$class,$subject,$semester]);
                    $id=(int)$db->lastInsertId();run11($db,'INSERT INTO teaching_assignment_details(assignment_id,starts_on,ends_on,notes) VALUES(?,?,?,?)',[$id,$period['starts_on'],$period['ends_on'],'Dữ liệu minh họa phát triển']);
                    mark11($db,'demo11:assignment-owned:'.$id);$counts['teaching']=($counts['teaching']??0)+1;
                }
                mark11($db,$key);
            }
        } else echo "No current active semester; assignment samples skipped.\n";
    }
    $db->commit();echo 'Inserted: '.json_encode($counts,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)."\n";
} catch (Throwable $e) {
    if ($db->inTransaction()) $db->rollBack();fwrite(STDERR,'Seed failed; transaction rolled back. '.get_class($e)."\n");exit(1);
} finally { try { one11($db,"SELECT RELEASE_LOCK('thpt-demo-seed-11')"); } catch (Throwable $ignored) {} }
