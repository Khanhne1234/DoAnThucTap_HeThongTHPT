<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);
$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();

try {
    $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
    $db->exec("SET time_zone='+07:00'");
    $db->beginTransaction();
    if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
        throw new RuntimeException('School operation lock unavailable');
    }
    $current = $db->prepare("SELECT y.id AS year_id,sm.id AS semester_id,sm.starts_on
        FROM academic_catalog_current ac JOIN academic_years y ON y.id=ac.academic_year_id
        JOIN semesters sm ON sm.id=ac.semester_id AND sm.academic_year_id=y.id
        WHERE ac.id=1 AND sm.number=1 AND ? BETWEEN sm.starts_on AND sm.ends_on");
    $current->execute([$today]);
    $term = $current->fetch(PDO::FETCH_ASSOC);
    if (!$term) throw new RuntimeException('No current demo first semester');
    $marker = 'demo19:ready:' . $term['semester_id'];
    $check = $db->prepare('SELECT 1 FROM catalog_seed_state WHERE id=?');
    $check->execute([$marker]);
    if ($check->fetchColumn()) {
        $db->commit();
        echo "Day 19 demo: existing fixture preserved; no workflow state reset.\n";
        exit(0);
    }
    $teacher = $db->query("SELECT t.id,t.user_id FROM teachers t JOIN users u ON u.id=t.user_id
        WHERE u.username='demo.subject' AND u.is_active=1 AND t.is_active=1")->fetch(PDO::FETCH_ASSOC);
    $academic = $db->query("SELECT id FROM users WHERE username='demo.academic' AND is_active=1")->fetchColumn();
    if (!$teacher || !$academic) throw new RuntimeException('Demo actors missing');
    $subjectCodes = ['TOAN', 'NGUVAN', 'TIENGANH', 'VATLY', 'HOAHOC', 'SINHHOC', 'D18-DEMO-GDTC'];
    $subjectQuery = $db->prepare('SELECT id,name FROM subjects WHERE code=? AND is_active=1');
    $subjects = [];
    foreach ($subjectCodes as $code) {
        $subjectQuery->execute([$code]);
        $subject = $subjectQuery->fetch(PDO::FETCH_ASSOC);
        if (!$subject) throw new RuntimeException('A required fictional curriculum subject is missing');
        $subjects[$code] = $subject;
    }
    $classCheck = $db->prepare("SELECT 1 FROM classes WHERE academic_year_id=? AND code='D19-READY'");
    $classCheck->execute([$term['year_id']]);
    if ($classCheck->fetchColumn()) throw new RuntimeException('Demo class exists without its seed marker');
    $insert = $db->prepare('INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES (?,?,?,?,1)');
    $insert->execute([$term['year_id'], 'D19-READY', 'Lớp minh họa đủ dữ liệu D19', 10]);
    $classId = (int) $db->lastInsertId();
    $db->prepare("INSERT INTO class_details(class_id,capacity,status,notes) VALUES (?,40,'active',?)")
        ->execute([$classId, 'Dữ liệu hư cấu để thực hành quy trình công bố Ngày 19']);
    $students = [];
    foreach ([['D19-DEMO-01', 'An Minh họa'], ['D19-DEMO-02', 'Bình Minh họa']] as [$code, $name]) {
        $exists = $db->prepare('SELECT 1 FROM students WHERE code=?');
        $exists->execute([$code]);
        if ($exists->fetchColumn()) throw new RuntimeException('Demo student exists without its seed marker');
        $db->prepare("INSERT INTO students(code,full_name,date_of_birth,gender,is_active) VALUES (?,?,?,'undisclosed',1)")
            ->execute([$code, $name, '2010-01-01']);
        $studentId = (int) $db->lastInsertId();
        $db->prepare("INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES (?,?,?,'active')")
            ->execute([$studentId, $classId, $term['starts_on']]);
        $students[] = ['id' => $studentId, 'enrollment' => (int) $db->lastInsertId()];
    }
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
            foreach ($students as $index => $student) {
                if ($qualitative) {
                    $db->prepare("INSERT INTO grade_qualitative_values(grade_book_id,student_id,category,sequence_number,enrollment_id,assessed_on,result)
                        VALUES (?,?,?,?,?,?,'pass')")
                        ->execute([$bookId, $student['id'], $category, $number, $student['enrollment'], $today]);
                    $db->prepare("INSERT INTO grade_qualitative_history(grade_book_id,student_id,category,sequence_number,actor_user_id,old_result,new_result)
                        VALUES (?,?,?,?,?,NULL,'pass')")
                        ->execute([$bookId, $student['id'], $category, $number, $teacher['user_id']]);
                } else {
                    $score = $code === 'TOAN' && $index === 0 && $category === 'regular'
                        ? ($number === 1 ? '0.00' : '10.00') : '8.00';
                    $db->prepare('INSERT INTO grade_values(grade_item_id,student_id,enrollment_id,assessed_on,score) VALUES (?,?,?,?,?)')
                        ->execute([$itemId, $student['id'], $student['enrollment'], $today, $score]);
                    $db->prepare('INSERT INTO grade_value_history(grade_item_id,student_id,actor_user_id,old_score,new_score) VALUES (?,?,?,NULL,?)')
                        ->execute([$itemId, $student['id'], $teacher['user_id'], $score]);
                }
            }
        }
    }
    $db->prepare('INSERT INTO grade_curriculum_scope(class_id,complete) VALUES (?,1)')->execute([$classId]);
    $db->prepare('INSERT INTO grade_config_versions(class_id,version) VALUES (?,1)')->execute([$classId]);
    $previous = json_encode(['complete' => false, 'rules' => []], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    $next = json_encode(['complete' => true, 'rules' => $rules], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    $db->prepare('INSERT INTO grade_config_history(class_id,actor_user_id,old_config,new_config) VALUES (?,?,?,?)')
        ->execute([$classId, $academic, $previous, $next]);
    // The demo students are explicitly fictitious and reviewed as standard;
    // real students are never inferred from a missing review record.
    $db->prepare("INSERT INTO grade_workflows(class_id,semester_id,status,version) VALUES (?,?,'draft',1)")
        ->execute([$classId, $term['semester_id']]);
    $workflowId = (int) $db->lastInsertId();
    foreach ($students as $student) {
        $db->prepare("INSERT INTO grade_individual_plan_checks(workflow_id,student_id,assessment,checked_by) VALUES (?,?,'standard',?)")
            ->execute([$workflowId, $student['id'], $academic]);
    }
    $db->prepare("INSERT INTO grade_workflow_events(workflow_id,actor_user_id,action,from_status,to_status,version)
        VALUES (?,?,'plan_reviewed','draft','draft',1)")->execute([$workflowId, $academic]);
    $db->prepare('INSERT INTO catalog_seed_state(id) VALUES (?)')->execute([$marker]);
    $db->commit();
    echo "Day 19 demo: created class D19-READY, 2 fictional students and 7 complete subject books.\n";
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    fwrite(STDERR, 'Day 19 demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
