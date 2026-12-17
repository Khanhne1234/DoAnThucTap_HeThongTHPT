<?php
declare(strict_types=1);

require __DIR__ . '/day-08-10-guard.php';
$db = day0810Database();
$input = json_decode(stream_get_contents(STDIN), true, 16, JSON_THROW_ON_ERROR);
$fixture = $input['fixture'];
$run = static function (string $sql, array $args) use ($db): void {
    $db->prepare($sql)->execute($args);
};

switch ($input['action']) {
    case 'prepare':
        $run('UPDATE academic_years SET starts_on=LEAST(starts_on,?),ends_on=GREATEST(ends_on,?) WHERE id=?',
            [$input['past'], $input['future'], $fixture['year']]);
        $run('UPDATE semesters SET starts_on=LEAST(starts_on,?),ends_on=GREATEST(ends_on,?) WHERE id=?',
            [$input['past'], $input['future'], $fixture['semester']]);
        $run('UPDATE class_enrollments SET starts_on=? WHERE student_id=?', [$input['past'], $fixture['student']]);
        $run('UPDATE student_guardians SET starts_on=? WHERE student_id=?', [$input['past'], $fixture['student']]);
        $run("INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES (?,?,?,'active')",
            [$fixture['unassigned'][0], $fixture['classes']['A'], $input['past']]);
        $run("INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on,is_active) VALUES (?,?,'father',?,1)",
            [$fixture['unassigned'][0], $fixture['guardian'], $input['past']]);
        $run('INSERT INTO homeroom_assignments(teacher_id,class_id,starts_on) VALUES (?,?,?)',
            [$fixture['teachers']['HOMEROOM_TEACHER'], $fixture['classes']['A'], $input['past']]);
        break;
    case 'transfer':
        $run("UPDATE class_enrollments SET ends_on=?,status='ended' WHERE student_id=?", [$input['oldEnd'], $fixture['student']]);
        $run("INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES (?,?,?,'active')",
            [$fixture['student'], $fixture['classes']['B'], $input['transfer']]);
        break;
    case 'end_link':
        $run('UPDATE student_guardians SET ends_on=? WHERE student_id=? AND guardian_id=?',
            [$input['oldEnd'], $fixture['unassigned'][0], $fixture['guardian']]);
        break;
    case 'grant':
        $run("INSERT INTO role_permissions(role_id,permission_id)
            SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code='ATTENDANCE_WRITE_ANY' WHERE r.code=?", ['HOMEROOM_TEACHER']);
        break;
    default:
        exit(2);
}
echo '{}';
