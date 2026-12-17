<?php
declare(strict_types=1);

use App\Modules\Auth\AuthService;
use App\Modules\Grades\Gradebooks;

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);

$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) {
        require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    }
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();

try {
    $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
    $target = $db->prepare("SELECT DISTINCT a.semester_id,a.class_id,a.subject_id,u.id AS user_id
        FROM teaching_assignments a JOIN timetable_entries e ON e.assignment_id=a.id
        JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id
        JOIN catalog_seed_state marker ON marker.id=CONCAT('demo12:slot:',e.lesson_date,':',a.class_id,':',e.period_id)
        JOIN semesters sm ON sm.id=a.semester_id
        LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
        WHERE e.status='published' AND e.notes='Dữ liệu minh họa phát triển — seed CLI' AND e.supersedes_id IS NULL
            AND a.is_active=1 AND u.is_active=1 AND u.username LIKE 'demo.%'
            AND ? BETWEEN COALESCE(ad.starts_on,sm.starts_on) AND COALESCE(ad.ends_on,sm.ends_on)
        ORDER BY a.class_id,a.subject_id LIMIT 9");
    $target->execute([$today]);
    $sample = $db->query("SELECT s.id FROM students s WHERE s.code LIKE 'D9-%' OR s.code LIKE 'D10-%' OR s.code LIKE 'D11-%'
        OR EXISTS (SELECT 1 FROM catalog_seed_state st WHERE st.id=CONCAT('demo09:student:',s.id))")->fetchAll(PDO::FETCH_COLUMN);
    $demoStudents = array_fill_keys($sample, true);
    $books = $entries = 0;
    foreach ($target->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $actor = AuthService::user($db, (int) $row['user_id']);
        if (!$actor) continue;
        $key = [(int) $row['semester_id'], (int) $row['class_id'], (int) $row['subject_id']];
        $book = Gradebooks::detail($actor, $key, ['as_of' => $today]);
        if (!$book['can_edit'] || $book['book']['id'] !== null) continue;
        $changes = [];
        foreach ($book['students'] as $index => $student) {
            if (!isset($demoStudents[$student['id']]) || !$student['cells']['regular-1']['editable']) continue;
            $changes[] = ['student_id' => $student['id'], 'slot' => 'regular-1', 'score' => $index === 0 ? '0' : '7.50'];
            $changes[] = ['student_id' => $student['id'], 'slot' => 'regular-2', 'score' => '8.75'];
            $changes[] = ['student_id' => $student['id'], 'slot' => 'midterm-1', 'score' => '7.25'];
        }
        if (!$changes) continue;
        Gradebooks::save($actor, $key, ['as_of' => $today, 'version' => 0, 'changes' => $changes]);
        $books++;
        $entries += count($changes);
    }
    echo "Gradebook demo: $books new books, $entries new scores.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Gradebook demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
