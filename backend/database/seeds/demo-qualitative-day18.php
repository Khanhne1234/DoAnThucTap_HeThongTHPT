<?php
declare(strict_types=1);

use App\Modules\Auth\AuthService;
use App\Modules\Grades\Gradebooks;

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);
$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();

try {
    $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
    $find = $db->prepare("SELECT a.semester_id,a.class_id,a.teacher_id,t.user_id
        FROM teaching_assignments a JOIN classes c ON c.id=a.class_id
        JOIN semesters sm ON sm.id=a.semester_id JOIN teachers t ON t.id=a.teacher_id
        JOIN users u ON u.id=t.user_id LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
        WHERE c.code='10A1' AND u.username='demo.subject' AND a.is_active=1
          AND ? BETWEEN GREATEST(sm.starts_on,COALESCE(ad.starts_on,sm.starts_on))
              AND LEAST(sm.ends_on,COALESCE(ad.ends_on,sm.ends_on))
          AND EXISTS (SELECT 1 FROM timetable_entries e JOIN catalog_seed_state m
              ON m.id=CONCAT('demo12:slot:',e.lesson_date,':',a.class_id,':',e.period_id)
              WHERE e.assignment_id=a.id AND e.status='published' AND e.supersedes_id IS NULL)
        ORDER BY a.id LIMIT 1");
    $find->execute([$today]);
    $target = $find->fetch(PDO::FETCH_ASSOC);
    if (!$target) {
        echo "Qualitative demo: no eligible fictional teaching context; skipped.\n";
        exit(0);
    }
    $db->beginTransaction();
    if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
        throw new RuntimeException('School operation lock unavailable');
    }
    $code = 'D18-DEMO-GDTC';
    $marker = 'demo18:qualitative:subject';
    $lookup = $db->prepare('SELECT id FROM subjects WHERE code=?');
    $lookup->execute([$code]);
    $subjectId = $lookup->fetchColumn();
    $mark = $db->prepare('SELECT 1 FROM catalog_seed_state WHERE id=?');
    $mark->execute([$marker]);
    $marked = (bool) $mark->fetchColumn();
    if ($subjectId && !$marked) {
        throw new RuntimeException('Demo subject code already exists without this seed marker');
    }
    if (!$subjectId && $marked) {
        $db->rollBack();
        echo "Qualitative demo: previously removed subject not recreated.\n";
        exit(0);
    }
    if (!$subjectId) {
        $insert = $db->prepare('INSERT INTO subjects(code,name,is_active) VALUES (?,?,1)');
        $insert->execute([$code, 'Giáo dục thể chất (demo)']);
        $subjectId = (int) $db->lastInsertId();
        $insert = $db->prepare('INSERT INTO catalog_seed_state(id) VALUES (?)');
        $insert->execute([$marker]);
    }
    $assignment = $db->prepare('INSERT IGNORE INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)');
    $assignment->execute([$target['teacher_id'], $target['class_id'], $subjectId, $target['semester_id']]);
    $rule = $db->prepare("INSERT IGNORE INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'qualitative',NULL)");
    $rule->execute([$target['class_id'], $subjectId]);
    $db->commit();

    $actor = AuthService::user($db, (int) $target['user_id']);
    $key = [(int) $target['semester_id'], (int) $target['class_id'], (int) $subjectId];
    $book = Gradebooks::detail($actor, $key, ['as_of' => $today]);
    // Never overwrite a pre-existing book, even if a user cleared its values.
    if (!$book['can_edit'] || $book['book']['id'] !== null || $book['mode'] !== 'qualitative') {
        echo "Qualitative demo: existing book preserved.\n";
        exit(0);
    }
    $samples = $db->query("SELECT id FROM students WHERE code LIKE 'D9-%' OR code LIKE 'D10-%' OR code LIKE 'D11-%'")
        ->fetchAll(PDO::FETCH_COLUMN);
    $demoStudents = array_fill_keys($samples, true);
    foreach ($book['students'] as $student) {
        if (!isset($demoStudents[$student['id']]) || !$student['qualitative_cells']['regular-1']['editable']) continue;
        $changes = [];
        foreach (['regular-1', 'regular-2', 'midterm-1', 'final-1'] as $slot) {
            $changes[] = ['student_id' => $student['id'], 'slot' => $slot, 'result' => 'pass'];
        }
        $result = Gradebooks::saveQualitative($actor, $key, ['as_of' => $today, 'version' => 0, 'changes' => $changes]);
        echo 'Qualitative demo: ' . $result['saved']['qualitative'] . " new assessment results.\n";
        exit(0);
    }
    echo "Qualitative demo: no eligible fictional student; skipped.\n";
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    fwrite(STDERR, 'Qualitative demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
