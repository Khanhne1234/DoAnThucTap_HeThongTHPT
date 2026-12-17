<?php
declare(strict_types=1);

use App\Modules\Auth\AuthService;
use App\Modules\Grades\GradeWorkflow;

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);
$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();

try {
    $db->exec("SET time_zone='+07:00'");
    $db->beginTransaction();
    if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
        throw new RuntimeException('School operation lock unavailable');
    }
    $marker = 'demo20:family-published:2025-2026';
    $check = $db->prepare('SELECT 1 FROM catalog_seed_state WHERE id=?');
    $check->execute([$marker]);
    if ($check->fetchColumn()) {
        $published = $db->query("SELECT 1 FROM grade_workflows w
            JOIN classes c ON c.id=w.class_id JOIN academic_years y ON y.id=c.academic_year_id
            JOIN semesters sm ON sm.id=w.semester_id AND sm.academic_year_id=y.id
            JOIN grade_workflow_snapshots sn ON sn.id=w.published_snapshot_id AND sn.workflow_id=w.id
            JOIN grade_workflow_events e ON e.workflow_id=w.id AND e.snapshot_id=sn.id AND e.action='publish'
            WHERE c.code='D20-FAMILY' AND y.code='2025-2026' AND sm.number=1 LIMIT 1")->fetchColumn();
        $db->commit();
        if (!$published) throw new RuntimeException('Existing demo fixture is not published; inspect workflow without resetting it');
        echo "Day 20 demo: existing fixture and publication preserved.\n";
        exit(0);
    }
    $term = $db->query("SELECT y.id AS year_id,sm.id AS semester_id,sm.starts_on,sm.ends_on,y.ends_on AS year_end
        FROM academic_years y JOIN semesters sm ON sm.academic_year_id=y.id AND sm.number=1
        WHERE y.code='2025-2026'")->fetch(PDO::FETCH_ASSOC);
    if (!$term) throw new RuntimeException('Historical demo semester is missing');
    $teacher = $db->query("SELECT t.id,t.user_id FROM teachers t JOIN users u ON u.id=t.user_id
        WHERE u.username='demo.subject' AND u.is_active=1 AND t.is_active=1")->fetch(PDO::FETCH_ASSOC);
    $academicId = $db->query("SELECT id FROM users WHERE username='demo.academic' AND is_active=1")->fetchColumn();
    $managementId = $db->query("SELECT id FROM users WHERE username='demo.management' AND is_active=1")->fetchColumn();
    if (!$teacher || !$academicId || !$managementId) throw new RuntimeException('Demo actors are missing');
    $children = $db->query("SELECT s.id,s.code,s.full_name,u.username
        FROM student_guardians sg JOIN guardians g ON g.id=sg.guardian_id
        JOIN users gu ON gu.id=g.user_id JOIN students s ON s.id=sg.student_id
        LEFT JOIN users u ON u.id=s.user_id
        WHERE gu.username='demo.guardian' AND gu.is_active=1 AND g.is_active=1
          AND sg.is_active=1 AND sg.starts_on<=CURDATE() AND (sg.ends_on IS NULL OR sg.ends_on>=CURDATE())
        ORDER BY s.id")->fetchAll(PDO::FETCH_ASSOC);
    if (count($children) !== 2 || count(array_filter($children, static fn(array $s): bool => $s['username'] === 'demo.student')) !== 1) {
        throw new RuntimeException('Expected exactly two currently linked demo children including demo.student');
    }
    $classCheck = $db->prepare("SELECT 1 FROM classes WHERE academic_year_id=? AND code='D20-FAMILY'");
    $classCheck->execute([$term['year_id']]);
    if ($classCheck->fetchColumn()) throw new RuntimeException('Demo class exists without its seed marker');
    $overlap = $db->prepare("SELECT 1 FROM class_enrollments WHERE student_id=? AND status<>'cancelled'
        AND starts_on<=? AND (ends_on IS NULL OR ends_on>=?) LIMIT 1");
    foreach ($children as $child) {
        $overlap->execute([$child['id'], $term['year_end'], $term['starts_on']]);
        if ($overlap->fetchColumn()) throw new RuntimeException('Historical enrollment overlaps existing data');
    }
    $subjects = [];
    $findSubject = $db->prepare('SELECT id,name FROM subjects WHERE code=? AND is_active=1');
    foreach (['TOAN','NGUVAN','TIENGANH','VATLY','HOAHOC','SINHHOC','D18-DEMO-GDTC'] as $code) {
        $findSubject->execute([$code]);
        $subject = $findSubject->fetch(PDO::FETCH_ASSOC);
        if (!$subject) throw new RuntimeException('Demo subject missing');
        $subjects[$code] = $subject;
    }
    $db->prepare('INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES (?,?,?,?,1)')
        ->execute([$term['year_id'], 'D20-FAMILY', 'Lớp lịch sử minh họa D20', 10]);
    $classId = (int) $db->lastInsertId();
    $db->prepare("INSERT INTO class_details(class_id,capacity,status,notes) VALUES (?,40,'active',?)")
        ->execute([$classId, 'Dữ liệu hư cấu để trình diễn kết quả đã công bố Ngày 20']);
    foreach ($children as &$child) {
        $db->prepare("INSERT INTO class_enrollments(student_id,class_id,starts_on,ends_on,status) VALUES (?,?,?,?,'ended')")
            ->execute([$child['id'], $classId, $term['starts_on'], $term['year_end']]);
        $child['enrollment_id'] = (int) $db->lastInsertId();
    }
    unset($child);
    $rules = [];
    foreach ($subjects as $code => $subject) {
        $qualitative = $code === 'D18-DEMO-GDTC';
        $mode = $qualitative ? 'qualitative' : 'numeric';
        $periods = $qualitative ? null : 35;
        $subjectId = (int) $subject['id'];
        $db->prepare('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)')
            ->execute([$teacher['id'], $classId, $subjectId, $term['semester_id']]);
        $db->prepare('INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,?,?)')
            ->execute([$classId, $subjectId, $mode, $periods]);
        $rules[] = ['subject_id' => $subjectId, 'subject_name' => $subject['name'], 'mode' => $mode, 'annual_periods' => $periods];
        $db->prepare("INSERT INTO grade_books(class_id,semester_id,subject_id,status,version) VALUES (?,?,?,'draft',1)")
            ->execute([$classId, $term['semester_id'], $subjectId]);
        $bookId = (int) $db->lastInsertId();
        foreach ([['regular',1], ['regular',2], ['regular',3], ['regular',4], ['midterm',1], ['final',1]] as [$category, $number]) {
            $db->prepare('INSERT INTO grade_items(grade_book_id,category,sequence_number) VALUES (?,?,?)')
                ->execute([$bookId, $category, $number]);
            $itemId = (int) $db->lastInsertId();
            if ($category === 'regular' && $number > 2) continue;
            foreach ($children as $child) {
                $isDemoStudent = $child['username'] === 'demo.student';
                if ($qualitative) {
                    $assessment = !$isDemoStudent && $category === 'final' ? 'fail' : 'pass';
                    $db->prepare('INSERT INTO grade_qualitative_values(grade_book_id,student_id,category,sequence_number,enrollment_id,assessed_on,result)
                        VALUES (?,?,?,?,?,?,?)')->execute([$bookId,$child['id'],$category,$number,$child['enrollment_id'],$term['ends_on'],$assessment]);
                    $db->prepare('INSERT INTO grade_qualitative_history(grade_book_id,student_id,category,sequence_number,actor_user_id,old_result,new_result)
                        VALUES (?,?,?,?,?,NULL,?)')->execute([$bookId,$child['id'],$category,$number,$teacher['user_id'],$assessment]);
                } else {
                    $score = $code === 'TOAN' ? ($isDemoStudent ? '0.00' : '7.00') : '8.00';
                    $db->prepare('INSERT INTO grade_values(grade_item_id,student_id,enrollment_id,assessed_on,score) VALUES (?,?,?,?,?)')
                        ->execute([$itemId,$child['id'],$child['enrollment_id'],$term['ends_on'],$score]);
                    $db->prepare('INSERT INTO grade_value_history(grade_item_id,student_id,actor_user_id,old_score,new_score) VALUES (?,?,?,NULL,?)')
                        ->execute([$itemId,$child['id'],$teacher['user_id'],$score]);
                }
            }
        }
    }
    $db->prepare('INSERT INTO grade_curriculum_scope(class_id,complete) VALUES (?,1)')->execute([$classId]);
    $db->prepare('INSERT INTO grade_config_versions(class_id,version) VALUES (?,1)')->execute([$classId]);
    $old = json_encode(['complete'=>false,'rules'=>[]], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    $new = json_encode(['complete'=>true,'rules'=>$rules], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    $db->prepare('INSERT INTO grade_config_history(class_id,actor_user_id,old_config,new_config) VALUES (?,?,?,?)')
        ->execute([$classId,$academicId,$old,$new]);
    $db->prepare("INSERT INTO grade_workflows(class_id,semester_id,status,version) VALUES (?,?,'draft',1)")
        ->execute([$classId,$term['semester_id']]);
    $workflowId = (int) $db->lastInsertId();
    foreach ($children as $child) {
        $db->prepare("INSERT INTO grade_individual_plan_checks(workflow_id,student_id,assessment,checked_by) VALUES (?,?,'standard',?)")
            ->execute([$workflowId,$child['id'],$academicId]);
    }
    $db->prepare("INSERT INTO grade_workflow_events(workflow_id,actor_user_id,action,from_status,to_status,version)
        VALUES (?,?,'plan_reviewed','draft','draft',1)")->execute([$workflowId,$academicId]);
    $db->prepare('INSERT INTO catalog_seed_state(id) VALUES (?)')->execute([$marker]);
    $db->commit();

    // Publication must use the same authenticated domain transitions as the UI.
    $academic = AuthService::user($db, (int) $academicId);
    $management = AuthService::user($db, (int) $managementId);
    if (!$academic || !$management) throw new RuntimeException('Demo actors cannot be loaded');
    $submitted = GradeWorkflow::transition($academic, (int) $term['semester_id'], $classId, 'submit', ['version'=>1]);
    $approved = GradeWorkflow::transition($management, (int) $term['semester_id'], $classId, 'approve', ['version'=>$submitted['version']]);
    $published = GradeWorkflow::transition($academic, (int) $term['semester_id'], $classId, 'publish', ['version'=>$approved['version']]);
    if ($published['status'] !== 'published' || !$published['published_snapshot_id']) throw new RuntimeException('Publication failed');
    echo "Day 20 demo: published historical class D20-FAMILY for two linked children through the workflow.\n";
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    fwrite(STDERR, 'Day 20 demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
