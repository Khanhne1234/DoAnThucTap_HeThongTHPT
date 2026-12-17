<?php
declare(strict_types=1);
require __DIR__ . '/day-08-10-guard.php';
$db = day0810Database();
$input = json_decode(stream_get_contents(STDIN), true, 24, JSON_THROW_ON_ERROR);
$f = $input['fixture'];
$q = static function (string $sql, array $args = []) use ($db): PDOStatement {
    $s = $db->prepare($sql); $s->execute($args); return $s;
};
switch ($input['action']) {
    case 'zeroSubject':
        $q('UPDATE grade_values v JOIN grade_items i ON i.id=v.grade_item_id JOIN grade_books b ON b.id=i.grade_book_id
            SET v.score=0 WHERE v.student_id=? AND b.class_id=? AND b.subject_id=?',
            [$f['student'], $f['classes']['A'], $input['subject']]);
        break;
    case 'eventSnapshot':
        $q("UPDATE grade_workflow_events e JOIN grade_workflows w ON w.id=e.workflow_id SET e.snapshot_id=?
            WHERE w.class_id=? AND w.semester_id=? AND e.action='publish'", [$input['snapshot'], $f['classes']['A'], $f['semester']]);
        break;
    case 'pending':
        $q("UPDATE grade_workflows SET status='pending',current_snapshot_id=? WHERE class_id=? AND semester_id=?",
            [$input['newSnapshot'], $f['classes']['A'], $f['semester']]);
        break;
    case 'link':
        $q('UPDATE student_guardians SET is_active=? WHERE student_id=? AND guardian_id=?',
            [$input['active'], $input['student'], $f['guardian']]);
        break;
    case 'guardian':
        $q('UPDATE guardians SET is_active=? WHERE id=?', [$input['active'], $f['guardian']]);
        break;
    case 'guardianDetails':
        $q('INSERT INTO guardian_details(guardian_id,status) VALUES (?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)',
            [$f['guardian'], $input['status']]);
        break;
    case 'dates':
        $q('UPDATE student_guardians SET starts_on=?,ends_on=? WHERE student_id=? AND guardian_id=?',
            [$input['start'], $input['end'], $input['student'], $f['guardian']]);
        break;
    case 'source':
        $q('UPDATE grade_values SET score=1 WHERE student_id=?', [$f['student']]);
        $q('UPDATE classes SET code=? WHERE id=?', ['D20-RENAMED', $f['classes']['A']]);
        break;
    default: exit(2);
}
echo '{}';
