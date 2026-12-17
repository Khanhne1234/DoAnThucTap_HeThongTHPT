<?php
declare(strict_types=1);

use App\Modules\Auth\AuthService;
use App\Modules\Profiles\HomeroomTracking;

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);
$root = dirname(__DIR__, 2);
spl_autoload_register(static function (string $class) use ($root): void {
    if (str_starts_with($class, 'App\\')) require_once $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
});
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();
try {
    $db->exec("SET time_zone='+07:00'");
    $row = $db->query("SELECT c.id class_id,s.id student_id,h.starts_on,hu.id homeroom_user,au.id academic_user
        FROM classes c JOIN academic_years y ON y.id=c.academic_year_id
        JOIN homeroom_assignments h ON h.class_id=c.id
        JOIN teachers t ON t.id=h.teacher_id AND t.is_active=1
        JOIN users hu ON hu.id=t.user_id AND hu.username='demo.homeroom' AND hu.is_active=1
        JOIN class_enrollments ce ON ce.class_id=c.id AND ce.status='active'
        JOIN students s ON s.id=ce.student_id AND s.code='HS001'
        JOIN users au ON au.username='demo.academic' AND au.is_active=1
        WHERE c.code='11A1' AND CURDATE() BETWEEN y.starts_on AND y.ends_on
          AND CURDATE() BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31')
          AND CURDATE() BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31')
        LIMIT 1")->fetch(PDO::FETCH_ASSOC);
    if (!$row) throw new RuntimeException('Expected current demo homeroom and enrolled student');
    $teacher = AuthService::user($db, (int)$row['homeroom_user']);
    $academic = AuthService::user($db, (int)$row['academic_user']);
    if (!$teacher || !$academic) throw new RuntimeException('Demo actors unavailable');
    // Fixed historical dates keep the same request payload on every rerun.
    $eventDate = (new DateTimeImmutable($row['starts_on']))->modify('+14 days')->format('Y-m-d');
    $followDate = (new DateTimeImmutable($eventDate))->modify('+7 days')->format('Y-m-d');
    $samples = [
        [$teacher, ['request_key'=>'day21-demo-note-hs001','kind'=>'note','status'=>'internal','event_date'=>$eventDate,
            'title'=>'Trao đổi kế hoạch học tập (demo)','content'=>'Buổi trao đổi hư cấu về thói quen học tập.',
            'follow_up'=>'Theo dõi tiến độ và trao đổi lại.','follow_up_date'=>$followDate]],
        [$teacher, ['request_key'=>'day21-demo-reward-hs001','kind'=>'reward','status'=>'proposal','event_date'=>$eventDate,
            'title'=>'Thành tích hoạt động lớp (demo)','content'=>'Thành tích hư cấu trong hoạt động tập thể.',
            'recognition_form'=>'Đề xuất ghi nhận minh họa, chưa phải quyết định.']],
        [$academic, ['request_key'=>'day21-demo-decision-hs001','kind'=>'discipline','status'=>'decision','event_date'=>$eventDate,
            'title'=>'Quyết định hư cấu để minh họa','content'=>'Sự việc giả lập phục vụ kiểm thử giao diện.',
            'incident_reason'=>'Lý do giả lập, không áp dụng thực tế.','measure'=>'Biện pháp minh họa theo văn bản hư cấu.',
            'decision_reference'=>'D21-QD-DEMO — văn bản hư cấu','decision_date'=>$eventDate]],
    ];
    $created = 0;
    foreach ($samples as [$actor, $payload]) {
        $result = HomeroomTracking::save($actor, (int)$row['class_id'], (int)$row['student_id'], $payload);
        if (!$result['replayed']) ++$created;
    }
    echo "Day 21 demo: $created new records; existing edits and audit history preserved.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Day 21 demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
