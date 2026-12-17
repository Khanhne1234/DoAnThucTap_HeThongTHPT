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
    // These two existing books use an explicitly fictional 35-period example.
    $books = $db->prepare("SELECT DISTINCT b.id,b.semester_id,b.class_id,b.subject_id,t.user_id
        FROM grade_books b JOIN classes c ON c.id=b.class_id JOIN subjects s ON s.id=b.subject_id
        JOIN semesters sm ON sm.id=b.semester_id
        JOIN teaching_assignments a ON a.semester_id=b.semester_id AND a.class_id=b.class_id
            AND a.subject_id=b.subject_id AND a.is_active=1
        JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id
        LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
        WHERE c.code IN ('10A1','11A1') AND s.name='Toán' AND u.username='demo.subject'
          AND b.status='draft' AND ? BETWEEN GREATEST(sm.starts_on,COALESCE(ad.starts_on,sm.starts_on))
              AND LEAST(sm.ends_on,COALESCE(ad.ends_on,sm.ends_on))
          AND EXISTS (SELECT 1 FROM timetable_entries e JOIN catalog_seed_state m
              ON m.id=CONCAT('demo12:slot:',e.lesson_date,':',a.class_id,':',e.period_id)
              WHERE e.assignment_id=a.id AND e.status='published' AND e.supersedes_id IS NULL)
        ORDER BY b.id");
    $books->execute([$today]);
    $demoStudents = array_fill_keys($db->query("SELECT s.id FROM students s
        WHERE s.code LIKE 'D9-%' OR s.code LIKE 'D10-%' OR s.code LIKE 'D11-%'
          OR EXISTS (SELECT 1 FROM catalog_seed_state m WHERE m.id=CONCAT('demo09:student:',s.id))")
        ->fetchAll(PDO::FETCH_COLUMN), true);
    $existing = $db->prepare("SELECT 1 FROM grade_values v JOIN grade_items i ON i.id=v.grade_item_id
        WHERE i.grade_book_id=? AND i.category='final' AND i.sequence_number=1 AND v.student_id=?");
    $rule = $db->prepare("INSERT IGNORE INTO grade_subject_rules(class_id,subject_id,mode,annual_periods)
        VALUES (?,?,'numeric',35)");
    $rulesAdded = $scoresAdded = 0;
    foreach ($books->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $rule->execute([$row['class_id'], $row['subject_id']]);
        $rulesAdded += $rule->rowCount();
        $actor = AuthService::user($db, (int) $row['user_id']);
        if (!$actor) continue;
        $key = [(int) $row['semester_id'], (int) $row['class_id'], (int) $row['subject_id']];
        $book = Gradebooks::detail($actor, $key, ['as_of' => $today]);
        if (!$book['can_edit']) continue;
        foreach ($book['students'] as $student) {
            if (!isset($demoStudents[$student['id']]) || !$student['cells']['final-1']['editable']) continue;
            $existing->execute([$row['id'], $student['id']]);
            // A NULL final is still a user decision: never restore over it.
            if ($existing->fetchColumn()) break;
            if ($student['cells']['regular-1']['score'] === null || $student['cells']['regular-2']['score'] === null
                || $student['cells']['midterm-1']['score'] === null) continue;
            $result = Gradebooks::save($actor, $key, [
                'as_of' => $today, 'version' => $book['book']['version'],
                'changes' => [['student_id' => $student['id'], 'slot' => 'final-1', 'score' => '8.0']],
            ]);
            $scoresAdded += $result['saved']['cells'];
            break;
        }
    }
    echo "Grade summary demo: $rulesAdded fictional subject rules, $scoresAdded new final scores.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Grade summary demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
