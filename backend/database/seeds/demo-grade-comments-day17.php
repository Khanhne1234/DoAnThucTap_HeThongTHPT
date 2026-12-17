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
    $target = $db->prepare("SELECT b.id,b.semester_id,b.class_id,b.subject_id,t.user_id
        FROM grade_books b
        JOIN semesters sm ON sm.id=b.semester_id
        JOIN teaching_assignments a ON a.semester_id=b.semester_id AND a.class_id=b.class_id AND a.subject_id=b.subject_id
        JOIN teachers t ON t.id=a.teacher_id JOIN users u ON u.id=t.user_id
        LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
        WHERE b.status='draft' AND a.is_active=1 AND u.is_active=1 AND u.username LIKE 'demo.%'
          AND ? BETWEEN GREATEST(sm.starts_on,COALESCE(ad.starts_on,sm.starts_on)) AND LEAST(sm.ends_on,COALESCE(ad.ends_on,sm.ends_on))
          AND EXISTS (SELECT 1 FROM timetable_entries e JOIN catalog_seed_state marker
             ON marker.id=CONCAT('demo12:slot:',e.lesson_date,':',a.class_id,':',e.period_id)
             WHERE e.assignment_id=a.id AND e.status='published' AND e.supersedes_id IS NULL)
        ORDER BY b.id");
    $target->execute([$today]);
    $candidates = $db->prepare("SELECT DISTINCT s.id FROM grade_items i JOIN grade_values v ON v.grade_item_id=i.id
        JOIN students s ON s.id=v.student_id WHERE i.grade_book_id=?
        AND (s.code LIKE 'D9-%' OR s.code LIKE 'D10-%' OR s.code LIKE 'D11-%'
           OR EXISTS (SELECT 1 FROM catalog_seed_state m WHERE m.id=CONCAT('demo09:student:',s.id)))");
    $hasComments = $db->prepare('SELECT 1 FROM grade_comments WHERE grade_book_id=? LIMIT 1');
    $examples = [
        'Nắm vững kiến thức nền. Nên trình bày rõ các bước lập luận khi giải bài.',
        'Tham gia thảo luận tích cực. Cần rà soát lại bài sau khi hoàn thành.',
        'Có tiến bộ qua các bài luyện tập. Tiếp tục ôn các dạng bài đã được hướng dẫn.',
    ];
    $written = 0;
    foreach ($target->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $hasComments->execute([$row['id']]);
        if ($hasComments->fetchColumn()) continue;
        $actor = AuthService::user($db, (int) $row['user_id']);
        if (!$actor) continue;
        $key = [(int) $row['semester_id'], (int) $row['class_id'], (int) $row['subject_id']];
        $book = Gradebooks::detail($actor, $key, ['as_of' => $today]);
        if (!$book['can_edit']) continue;
        $candidates->execute([$row['id']]);
        $sample = array_fill_keys($candidates->fetchAll(PDO::FETCH_COLUMN), true);
        foreach ($book['students'] as $student) {
            if (!isset($sample[$student['id']]) || !$student['comment']['editable']) continue;
            $result = Gradebooks::save($actor, $key, [
                'as_of' => $today, 'version' => $book['book']['version'],
                'comments' => [['student_id' => $student['id'], 'text' => $examples[$written % count($examples)]]],
            ]);
            $written += $result['saved']['comments'];
            break;
        }
    }
    echo "Gradebook comment demo: $written new comments.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Gradebook comment demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
