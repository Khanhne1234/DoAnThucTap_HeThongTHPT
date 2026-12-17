<?php
declare(strict_types=1);

require __DIR__ . '/day-08-10-guard.php';
$db = day0810Database();
$input = json_decode(stream_get_contents(STDIN), true, 16, JSON_THROW_ON_ERROR);
$f = $input['fixture'];
$exec = static function (string $sql, array $args = []) use ($db): void {
    $db->prepare($sql)->execute($args);
};

switch ($input['action']) {
    case 'prepare':
        // Keep homeroom teacher's separate subject assignment in class B.
        $exec('UPDATE teaching_assignments SET is_active=0 WHERE id IN (?,?)',
            [$f['extraAssignments']['HOMEROOM_TEACHERA'], $f['extraAssignments']['SUBJECT_TEACHERB']]);
        break;
    case 'correction':
        $exec("INSERT INTO role_permissions(role_id,permission_id)
            SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code='GRADES_CORRECT' WHERE r.code='ACADEMIC_AFFAIRS'");
        break;
    case 'handover':
        $exec('UPDATE teaching_assignments SET is_active=0 WHERE id=?', [$f['assignment']]);
        $id = $f['extraAssignments']['HOMEROOM_TEACHERA'];
        $exec('UPDATE teaching_assignments SET is_active=1 WHERE id=?', [$id]);
        $exec('INSERT INTO teaching_assignment_details(assignment_id,starts_on) VALUES (?,?)', [$id, $input['today']]);
        break;
    case 'lock':
        $exec("UPDATE grade_books SET status='locked' WHERE class_id=? AND semester_id=? AND subject_id=?",
            [$f['classes']['A'], $f['semester'], $f['subject']]);
        break;
    case 'filters':
        $teacher = $f['teachers']['SUBJECT_TEACHER'];
        $exec("INSERT INTO class_enrollments(student_id,class_id,starts_on,status)
            SELECT ?,?,starts_on,'active' FROM semesters WHERE id=?", [$f['unassigned'][0], $f['classes']['A'], $f['semester']]);
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$teacher, $f['classes']['A'], $f['otherSubject'], $f['semester']]);
        $exec('INSERT INTO semesters(academic_year_id,number,starts_on,ends_on)
            SELECT academic_year_id,2,starts_on,ends_on FROM semesters WHERE id=?', [$f['semester']]);
        $term = (int) $db->lastInsertId();
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$teacher, $f['classes']['A'], $f['subject'], $term]);
        $exec("INSERT INTO classes(academic_year_id,code,name,grade,is_active)
            SELECT academic_year_id,CONCAT('D17-',id),'D17 Next year',12,1 FROM semesters WHERE id=?", [$f['semester2']]);
        $nextClass = (int) $db->lastInsertId();
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$teacher, $nextClass, $f['subject'], $f['semester2']]);
        echo json_encode(['term' => $term, 'nextClass' => $nextClass]);
        exit;
    case 'summary':
        $exec('INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,?,?)',
            [$f['classes']['A'], $f['subject'], 'numeric', 35]);
        $exec('INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,?,?)',
            [$f['classes']['B'], $f['subject'], 'numeric', 35]);
        $exec('INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,?,NULL)',
            [$f['classes']['A'], $f['otherSubject'], 'qualitative']);
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$f['teachers']['SUBJECT_TEACHER'], $f['classes']['A'], $f['otherSubject'], $f['semester']]);
        $exec('INSERT INTO grade_books(semester_id,class_id,subject_id) VALUES (?,?,?)',
            [$f['semester'], $f['classes']['A'], $f['otherSubject']]);
        $qualitativeBook = (int) $db->lastInsertId();
        $placement = $db->prepare('SELECT id FROM class_enrollments WHERE student_id=? AND class_id=?');
        $placement->execute([$f['student'], $f['classes']['A']]);
        $placementId = (int) $placement->fetchColumn();
        foreach ([['regular',1], ['regular',2], ['midterm',1], ['final',1]] as [$category, $sequence]) {
            $exec("INSERT INTO grade_qualitative_values(grade_book_id,student_id,category,sequence_number,enrollment_id,assessed_on,result)
                VALUES (?,?,?,?,?,?,'pass')", [$qualitativeBook, $f['student'], $category, $sequence, $placementId, $input['assessedOn']]);
        }
        $exec('INSERT INTO semesters(academic_year_id,number,starts_on,ends_on)
            SELECT academic_year_id,2,starts_on,ends_on FROM semesters WHERE id=?', [$f['semester']]);
        $term = (int) $db->lastInsertId();
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$f['teachers']['SUBJECT_TEACHER'], $f['classes']['A'], $f['subject'], $term]);
        echo json_encode(['term' => $term]);
        exit;
    case 'unconfiguredAssignment':
        $code = 'D18-EXTRA-' . $f['classes']['A'];
        $exec('INSERT INTO subjects(code,name,is_active) VALUES (?,?,1)', [$code, 'Additional subject']);
        $additional = (int) $db->lastInsertId();
        $exec('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$f['teachers']['SUBJECT_TEACHER'], $f['classes']['A'], $additional, $f['semester']]);
        break;
    default:
        exit(2);
}
echo '{}';
