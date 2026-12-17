<?php
declare(strict_types=1);

// Start from the same demo catalog, placements, assignments and timetable chain as Day 15.
require __DIR__ . '/day-15-demo-recreate.php';
$countsBefore = sizes($db, ['users', 'teaching_assignments', 'timetable_entries']);
$script = 'database/seeds/demo-gradebooks-day16.php';
runSeed($script);
$tables = ['grade_books', 'grade_items', 'grade_values', 'grade_value_history'];
$seeded = sizes($db, $tables);
ensure(min($seeded) > 0, 'grade seed created books, slots, scores and history: ' . implode(', ', $seeded));
runSeed($script);
ensure(sizes($db, $tables) === $seeded, 'grade seed rerun preserves counts');
ensure(sizes($db, ['users', 'teaching_assignments', 'timetable_entries']) === $countsBefore && $countsBefore[0] === 11,
    'accounts, teaching assignments and published timetable are unchanged');
ensure((int) $db->query('SELECT COUNT(*) FROM grade_values WHERE score=0')->fetchColumn() > 0, 'zero survives as a recorded score');
ensure((int) $db->query('SELECT COUNT(*) FROM grade_values WHERE score=8.75')->fetchColumn() > 0, 'decimal score is reproducible');
ensure((int) $db->query("SELECT COUNT(*) FROM grade_items i LEFT JOIN grade_values v ON v.grade_item_id=i.id
    WHERE i.category='final' AND v.grade_item_id IS NULL")->fetchColumn() > 0, 'final component remains unentered in demo');
