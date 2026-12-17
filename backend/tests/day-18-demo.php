<?php
declare(strict_types=1);

require __DIR__ . '/day-17-demo.php';
$protected = ['users', 'user_roles', 'grade_comments', 'grade_comment_history', 'teaching_assignments', 'timetable_entries'];
$before = sizes($db, $protected);
$scoresBefore = sizes($db, ['grade_values'])[0];
$script = 'database/seeds/demo-grade-summaries-day18.php';
runSeed($script);
$seeded = sizes($db, ['grade_subject_rules', 'grade_values', 'grade_value_history']);
ensure($seeded[0] >= 2 && $seeded[1] > $scoresBefore, 'two example subject rules and additional final grades');
ensure((int) $db->query("SELECT COUNT(*) FROM grade_values WHERE score=0")->fetchColumn() > 0, 'existing zero score remains');
runSeed($script);
ensure(sizes($db, ['grade_subject_rules', 'grade_values', 'grade_value_history']) === $seeded, 'day 18 seed rerun is stable');
ensure(sizes($db, $protected) === $before && $before[0] === 11, 'demo users, comments, assignments and timetable remain unchanged');
$qualitativeSeed = 'database/seeds/demo-qualitative-day18.php';
runSeed($qualitativeSeed);
$qualitativeCounts = sizes($db, ['subjects', 'teaching_assignments', 'grade_subject_rules', 'grade_books', 'grade_qualitative_values', 'grade_qualitative_history']);
ensure($qualitativeCounts[4] === 4 && $qualitativeCounts[5] === 4, 'qualitative demo creates four audited pass results');
runSeed($qualitativeSeed);
ensure(sizes($db, ['subjects', 'teaching_assignments', 'grade_subject_rules', 'grade_books', 'grade_qualitative_values', 'grade_qualitative_history']) === $qualitativeCounts,
    'qualitative demo is stable on rerun');
ensure(sizes($db, ['users', 'grade_values', 'grade_comments'])[0] === 11 && sizes($db, ['grade_values'])[0] === $seeded[1],
    'qualitative demo preserves users and numerical grades');
