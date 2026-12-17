<?php
declare(strict_types=1);

require __DIR__ . '/day-16-demo.php';
$preserved = ['users', 'grade_values', 'grade_value_history', 'teaching_assignments', 'timetable_entries'];
$before = sizes($db, $preserved);
$script = 'database/seeds/demo-grade-comments-day17.php';
runSeed($script);
$counts = sizes($db, ['grade_comments', 'grade_comment_history']);
ensure($counts[0] > 0 && $counts[0] === $counts[1], 'comment fixture records one audited write per note');
ensure((int) $db->query("SELECT COUNT(*) FROM grade_items i JOIN grade_values v ON v.grade_item_id=i.id
    LEFT JOIN grade_comments gc ON gc.grade_book_id=i.grade_book_id AND gc.student_id=v.student_id
    WHERE gc.student_id IS NULL")->fetchColumn() > 0, 'some graded students have no comment');
runSeed($script);
ensure(sizes($db, ['grade_comments', 'grade_comment_history']) === $counts, 'comment seed rerun preserves data and audit counts');
ensure(sizes($db, $preserved) === $before && $before[0] === 11, 'grade values/history, accounts, assignments, and timetable are unchanged');
