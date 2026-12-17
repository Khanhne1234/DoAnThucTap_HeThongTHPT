<?php
declare(strict_types=1);

use App\Database\Connection;
use App\Modules\Attendance\Attendance;

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') {
    exit(1);
}

$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) {
        require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    }
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();

try {
    $actor = $db->query("SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id=u.id
        JOIN roles r ON r.id=ur.role_id WHERE u.username='demo.academic' AND u.is_active=1 AND r.code='ACADEMIC_AFFAIRS'")->fetchColumn();
    if (!$actor) {
        throw new RuntimeException('Active demo.academic required.');
    }
    $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh'));
    $entries = $db->prepare("SELECT e.id,a.class_id FROM timetable_entries e
        JOIN teaching_assignments a ON a.id=e.assignment_id
        JOIN catalog_seed_state marker ON marker.id=CONCAT('demo12:slot:',e.lesson_date,':',a.class_id,':',e.period_id)
        WHERE e.status='published' AND e.notes='Dữ liệu minh họa phát triển — seed CLI'
          AND e.supersedes_id IS NULL AND TIMESTAMP(e.lesson_date,e.start_time)<=?
        ORDER BY e.lesson_date DESC,e.start_time DESC,e.id");
    $entries->execute([$now->format('Y-m-d H:i:s')]);
    $perClass = [];
    $seeded = $results = 0;
    $user = ['id' => (int) $actor];
    foreach ($entries->fetchAll(PDO::FETCH_ASSOC) as $entry) {
        $id = (int) $entry['id'];
        $class = (int) $entry['class_id'];
        $position = $perClass[$class] = ($perClass[$class] ?? 0) + 1;
        // Keep the most recent lesson open for entry and limit the illustrative history.
        if ($position === 1 || $position > 6) {
            continue;
        }
        $register = Attendance::register($user, $id);
        if ($register['revision'] > 0 || !$register['can_write'] || !$register['headcount']) {
            continue;
        }
        $changes = [];
        foreach ($register['rows'] as $index => $row) {
            $statuses = ['present', 'present', 'late', 'present', 'excused_absence', 'present', 'unexcused_absence', 'present'];
            $status = $statuses[($index + $position - 2) % count($statuses)];
            $changes[] = ['student_id' => $row['student_id'], 'status' => $status];
        }
        Attendance::save($user, $id, ['revision' => 0, 'changes' => $changes]);
        $seeded++;
        $results += count($changes);
    }
    echo "Attendance demo: $seeded new registers, $results new results. Existing registers were preserved.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Attendance demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
