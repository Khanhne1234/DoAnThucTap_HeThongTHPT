<?php
declare(strict_types=1);

require __DIR__ . '/day-08-10-guard.php';
$db = day0810Database();
$in = json_decode(stream_get_contents(STDIN), true, 24, JSON_THROW_ON_ERROR);
$f = $in['fixture'];
$query = static function (string $sql, array $params = []) use ($db): \PDOStatement {
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return $statement;
};
if ($in['action'] === 'prepare') {
    $teacher = $f['teachers']['SUBJECT_TEACHER'];
    $class = $f['classes']['A'];
    $semester = $f['semester'];
    $subjects = [$f['subject']];
    for ($i=1; $i<=5; $i++) {
        $query('INSERT INTO subjects(code,name,is_active) VALUES (?,?,1)',
            ['D19-' . bin2hex(random_bytes(6)), 'D19 numeric ' . $i]);
        $subject = (int) $db->lastInsertId();
        $subjects[] = $subject;
        $query('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
            [$teacher,$class,$subject,$semester]);
    }
    $query('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
        [$teacher,$class,$f['otherSubject'],$semester]);
    $query('INSERT INTO grade_curriculum_scope(class_id,complete) VALUES (?,1)', [$class]);
    $students = [$f['student'],$f['unassigned'][0]];
    $placements = $query('SELECT student_id,id FROM class_enrollments WHERE class_id=?', [$class])->fetchAll(PDO::FETCH_KEY_PAIR);
    foreach ($subjects as $index => $subject) {
        $query("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'numeric',35)", [$class,$subject]);
        $query('INSERT INTO grade_books(class_id,semester_id,subject_id) VALUES (?,?,?)', [$class,$semester,$subject]);
        $bookId = (int) $db->lastInsertId();
        foreach ([['regular',1],['regular',2],['midterm',1],['final',1]] as [$category,$sequence]) {
            $query('INSERT INTO grade_items(grade_book_id,category,sequence_number) VALUES (?,?,?)', [$bookId,$category,$sequence]);
            $itemId = (int) $db->lastInsertId();
            foreach ($students as $student) {
                if ($index === 0 && $category === 'final' && $student === $f['student']) continue;
                $score = $category === 'regular' && $sequence === 1 && $student === $f['student'] ? '0.0' : '8.0';
                $query('INSERT INTO grade_values(grade_item_id,student_id,enrollment_id,assessed_on,score) VALUES (?,?,?,?,?)',
                    [$itemId,$student,$placements[$student],$in['date'],$score]);
            }
        }
    }
    $qualitative = $f['otherSubject'];
    $query("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'qualitative',NULL)", [$class,$qualitative]);
    $query('INSERT INTO grade_books(class_id,semester_id,subject_id) VALUES (?,?,?)', [$class,$semester,$qualitative]);
    $bookId = (int) $db->lastInsertId();
    foreach ([['regular',1],['regular',2],['midterm',1],['final',1]] as [$category,$sequence]) {
        foreach ($students as $student) {
            $query("INSERT INTO grade_qualitative_values(grade_book_id,student_id,category,sequence_number,enrollment_id,assessed_on,result)
                VALUES (?,?,?,?,?,?,'pass')", [$bookId,$student,$category,$sequence,$placements[$student],$in['date']]);
        }
    }
    $query('INSERT INTO semesters(academic_year_id,number,starts_on,ends_on) SELECT academic_year_id,2,starts_on,ends_on FROM semesters WHERE id=?', [$semester]);
    $term2 = (int) $db->lastInsertId();
    $query('INSERT INTO subjects(code,name,is_active) VALUES (?,?,1)', ['D19-TERM2-' . bin2hex(random_bytes(4)),'D19 term two only']);
    $term2Subject = (int) $db->lastInsertId();
    $query('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
        [$teacher,$class,$term2Subject,$term2]);
    $query("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'numeric',35)", [$class,$term2Subject]);
    echo json_encode(['subject'=>$f['subject'],'qualitative'=>$qualitative,'students'=>$students,'term2'=>$term2,'term2Subject'=>$term2Subject], JSON_THROW_ON_ERROR);
} elseif ($in['action'] === 'crossSource') {
    $query("INSERT INTO class_enrollments(student_id,class_id,starts_on,ends_on,status) VALUES (?,?,?,?,'ended')",
        [$f['student'],$f['classes']['B'],$in['start'],$in['end']]);
    $placement = (int) $db->lastInsertId();
    $query("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'numeric',35)",
        [$f['classes']['B'],$f['subject']]);
    $query('INSERT INTO grade_books(class_id,semester_id,subject_id) VALUES (?,?,?)',
        [$f['classes']['B'],$f['semester'],$f['subject']]);
    $book = (int) $db->lastInsertId();
    $query("INSERT INTO grade_items(grade_book_id,category,sequence_number) VALUES (?,'regular',1)", [$book]);
    $item = (int) $db->lastInsertId();
    $query('INSERT INTO grade_values(grade_item_id,student_id,enrollment_id,assessed_on,score) VALUES (?,?,?,?,0)',
        [$item,$f['student'],$placement,$in['end']]);
    $query("DELETE v FROM grade_values v JOIN grade_items i ON i.id=v.grade_item_id
        JOIN grade_books b ON b.id=i.grade_book_id WHERE b.class_id=? AND b.semester_id=? AND b.subject_id=?
        AND i.category='regular' AND i.sequence_number=1 AND v.student_id=?",
        [$f['classes']['A'],$f['semester'],$f['subject'],$f['student']]);
    echo json_encode(['item'=>$item], JSON_THROW_ON_ERROR);
} elseif ($in['action'] === 'sourceScore') {
    $query('UPDATE grade_values SET score=? WHERE grade_item_id=? AND student_id=?', [$in['score'],$in['item'],$f['student']]);
    echo '{}';
} elseif ($in['action'] === 'rename') {
    $query('UPDATE students SET full_name=? WHERE id=?', [$in['name'],$f['student']]);
    echo '{}';
} elseif ($in['action'] === 'teacherStatus') {
    $query('UPDATE teacher_details SET status=? WHERE teacher_id=?', [$in['status'],$f['teachers']['SUBJECT_TEACHER']]);
    echo '{}';
} elseif ($in['action'] === 'extraAssignment') {
    $query('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)',
        [$f['teachers']['SUBJECT_TEACHER'],$f['classes']['A'],$in['subject'],$f['semester']]);
    echo json_encode(['assignment'=>(int)$db->lastInsertId()], JSON_THROW_ON_ERROR);
} elseif ($in['action'] === 'removeExtraAssignment') {
    $query('DELETE FROM teaching_assignments WHERE id=? AND class_id=?', [$in['assignment'],$f['classes']['A']]);
    echo '{}';
} else {
    exit(2);
}
