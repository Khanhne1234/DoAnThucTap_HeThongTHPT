<?php
declare(strict_types=1);

require dirname(__DIR__) . '/src/Modules/Grades/GradeCalculations.php';
use App\Modules\Grades\GradeCalculations as Calc;

$checks = 0;
function check18(string $label, bool $ok): void {
    global $checks;
    if (!$ok) throw new RuntimeException($label);
    $checks++;
    echo "PASS $label\n";
}

check18('regular thresholds are 35/70/above 70 and below 35 is not assumed',
    Calc::requiredRegular(35) === 2 && Calc::requiredRegular(36) === 3
    && Calc::requiredRegular(70) === 3 && Calc::requiredRegular(71) === 4
    && Calc::requiredRegular(34) === null);
$first = Calc::term('numeric', 35, ['regular-1' => '0.00', 'regular-2' => '10.00', 'midterm-1' => '8.00', 'final-1' => '10.00']);
check18('zero counts and (0+10+2*8+3*10)/7 = 8.0', $first['status'] === 'complete' && $first['value'] === '8.0');
$missing = Calc::term('numeric', 35, ['regular-1' => '0.00', 'regular-2' => '10.00', 'midterm-1' => '8.00']);
check18('missing final is incomplete rather than failing or zero', $missing['status'] === 'incomplete' && $missing['missing'] === ['final']);
$second = Calc::term('numeric', 35, ['regular-1' => '8.00', 'regular-2' => '9.00', 'midterm-1' => '7.00', 'final-1' => '6.00']);
check18('second term (8+9+2*7+3*6)/7 = 7.0', $second['value'] === '7.0');
check18('annual weighting (8+2*7)/3 = 7.3', Calc::annual('numeric', $first, $second)['value'] === '7.3');
$boundary = Calc::term('numeric', 35, ['regular-1' => '0.00', 'regular-2' => '0.00', 'midterm-1' => '0.00', 'final-1' => '3.85']);
check18('boundary 11.55/7 = 1.65 rounds half up to 1.7 and warns about legacy precision',
    $boundary['value'] === '1.7' && $boundary['warnings'] === ['component_precision']);
$partial = Calc::term('qualitative', null, ['regular-1' => 'pass', 'regular-2' => 'pass', 'midterm-1' => 'pass']);
check18('qualitative text or partial result does not replace final assessment', $partial['status'] === 'incomplete' && $partial['missing'] === ['final']);
$passQual = Calc::term('qualitative', null, ['regular-1' => 'pass', 'regular-2' => 'pass', 'midterm-1' => 'pass', 'final-1' => 'pass']);
$failQual = Calc::term('qualitative', null, ['regular-1' => 'pass', 'regular-2' => 'fail', 'midterm-1' => 'pass', 'final-1' => 'pass']);
check18('one failed qualitative assessment produces fail', $failQual['value'] === 'fail');
check18('qualitative yearly result follows term 2', Calc::annual('qualitative', $failQual, $passQual)['value'] === 'pass');
check18('qualitative yearly result uses term 2 even if term 1 is incomplete',
    Calc::annual('qualitative', $partial, $passQual)['value'] === 'pass');
$grades = static fn(array $scores, array $comments = []): array => array_merge(
    array_map(static fn($score): array => ['mode' => 'numeric', 'status' => 'complete', 'value' => $score], $scores),
    array_map(static fn($result): array => ['mode' => 'qualitative', 'status' => 'complete', 'value' => $result], $comments)
);
$level = static fn(array $subjects): ?string => Calc::learning($subjects, true)['level'];
check18('excellent threshold', $level($grades([8,8,8,8,8,8], ['pass'])) === 'excellent');
check18('good threshold', $level($grades([6.5,6.5,6.5,6.5,6.5,6.5], ['pass'])) === 'good');
check18('pass threshold permits one qualitative fail', $level($grades([5,5,5,5,5,5], ['fail'])) === 'pass');
check18('fail when more than one qualitative subject is failed', $level($grades([5,5,5,5,5,5], ['fail','fail'])) === 'fail');
check18('one low subject drops excellent by two levels; adjustment raises one level',
    $level($grades([8,8,8,8,8,8,4], ['pass'])) === 'good');
check18('one low subject drops good by two levels; adjustment raises one level',
    $level($grades([6.5,6.5,6.5,6.5,6.5,6.5,2], ['pass'])) === 'pass');
check18('unconfigured curriculum cannot be classified', Calc::learning($grades([8,8,8,8,8,8]), false)['status'] === 'incomplete');
check18('no synthetic six-subject exception', $level($grades([8,8,8])) === 'fail');
check18('five numeric subjects alone cannot trigger single-subject adjustment',
    $level($grades([8,8,8,8,8])) === 'fail');
check18('five excellent subjects and one below pass adjusts failure to pass',
    $level($grades([8,8,8,8,8,3])) === 'pass');
check18('excess regular components require selection rather than averaging invalid extra scores',
    Calc::term('numeric', 35, ['regular-1' => '8', 'regular-2' => '8', 'regular-3' => '8',
        'midterm-1' => '8', 'final-1' => '8'])['missing'] === ['regular_excess']);
echo "TOTAL $checks calculation checks PASS\n";
