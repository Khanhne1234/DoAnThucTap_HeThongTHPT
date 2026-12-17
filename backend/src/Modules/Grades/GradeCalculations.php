<?php
declare(strict_types=1);

namespace App\Modules\Grades;

/** TT 22/2021, Điều 6 và 9; dữ liệu nhập sai precision được báo riêng. */
final class GradeCalculations
{
    public static function requiredRegular(?int $periods): ?int
    {
        if ($periods === null || $periods < 35) return null;
        return $periods === 35 ? 2 : ($periods <= 70 ? 3 : 4);
    }

    public static function term(string $mode, ?int $periods, array $values): array
    {
        $required = $mode === 'qualitative' ? 2 : self::requiredRegular($periods);
        if ($required === null) return ['status' => 'unconfigured', 'value' => null, 'missing' => ['annual_periods'], 'formula' => null, 'warnings' => []];
        $regular = [];
        foreach (['regular-1', 'regular-2', 'regular-3', 'regular-4'] as $slot) {
            if (isset($values[$slot])) $regular[] = $values[$slot];
        }
        $missing = [];
        if (count($regular) < $required) $missing[] = 'regular';
        if (count($regular) > $required) $missing[] = 'regular_excess';
        if (!isset($values['midterm-1'])) $missing[] = 'midterm';
        if (!isset($values['final-1'])) $missing[] = 'final';
        $warnings = [];
        if ($mode === 'numeric') {
            foreach ($values as $score) {
                if (abs((float) $score * 10 - round((float) $score * 10)) > 0.00001) {
                    $warnings[] = 'component_precision';
                    break;
                }
            }
        }
        if ($missing) return ['status' => 'incomplete', 'value' => null, 'missing' => $missing, 'formula' => null, 'warnings' => $warnings];
        if ($mode === 'qualitative') {
            $passed = !in_array('fail', array_merge($regular, [$values['midterm-1'], $values['final-1']]), true);
            return ['status' => 'complete', 'value' => $passed ? 'pass' : 'fail', 'missing' => [], 'formula' => null, 'warnings' => []];
        }
        $sum = array_sum($regular) + 2 * (float) $values['midterm-1'] + 3 * (float) $values['final-1'];
        $value = number_format(round($sum / (count($regular) + 5), 1, PHP_ROUND_HALF_UP), 1, '.', '');
        $formula = '(' . implode(' + ', $regular) . ' + 2 × ' . $values['midterm-1'] . ' + 3 × ' . $values['final-1']
            . ') / ' . (count($regular) + 5) . ' = ' . $value;
        return ['status' => 'complete', 'value' => $value, 'missing' => [], 'formula' => $formula, 'warnings' => $warnings];
    }

    public static function annual(string $mode, array $first, array $second): array
    {
        if ($mode === 'qualitative') {
            if ($second['status'] !== 'complete') {
                return ['status' => 'incomplete', 'value' => null, 'missing' => ['semester_2'], 'formula' => null, 'warnings' => []];
            }
            return ['status' => 'complete', 'value' => $second['value'], 'missing' => [], 'formula' => null, 'warnings' => []];
        }
        $missing = [];
        if ($first['status'] !== 'complete') $missing[] = 'semester_1';
        if ($second['status'] !== 'complete') $missing[] = 'semester_2';
        if ($missing) return ['status' => 'incomplete', 'value' => null, 'missing' => $missing, 'formula' => null, 'warnings' => []];
        $value = number_format(round(((float) $first['value'] + 2 * (float) $second['value']) / 3, 1, PHP_ROUND_HALF_UP), 1, '.', '');
        return ['status' => 'complete', 'value' => $value, 'missing' => [],
            'formula' => '(' . $first['value'] . ' + 2 × ' . $second['value'] . ') / 3 = ' . $value,
            'warnings' => array_values(array_unique(array_merge($first['warnings'], $second['warnings'])))];
    }

    public static function learning(array $subjects, bool $completeScope): array
    {
        if (!$completeScope || !$subjects) return ['status' => 'incomplete', 'level' => null, 'reasons' => ['curriculum_unconfigured']];
        foreach ($subjects as $subject) {
            if ($subject['status'] !== 'complete') return ['status' => 'incomplete', 'level' => null, 'reasons' => ['missing_subjects']];
        }
        $scores = [];
        $failed = 0;
        foreach ($subjects as $subject) {
            if ($subject['mode'] === 'numeric') $scores[] = (float) $subject['value'];
            elseif ($subject['value'] === 'fail') $failed++;
        }
        $atLeast = static fn(float $v): int => count(array_filter($scores, static fn(float $score): bool => $score >= $v));
        $below = static fn(float $v): int => count(array_filter($scores, static fn(float $score): bool => $score < $v));
        $qualifying = static fn(int $number): bool => $number >= 6;
        $excellent = $failed === 0 && $below(6.5) === 0 && $qualifying($atLeast(8));
        $good = $failed === 0 && $below(5) === 0 && $qualifying($atLeast(6.5));
        $pass = $failed <= 1 && $below(3.5) === 0 && $qualifying($atLeast(5));
        $level = $excellent ? 'excellent' : ($good ? 'good' : ($pass ? 'pass' : 'fail'));
        $reason = 'requirements_' . $level;
        // A single score below a level floor can cause a drop of at least two
        // levels; the regulation raises the actual result by one level.
        $excellentOther = ($failed === 1 && $below(6.5) === 0 && $qualifying($atLeast(8)))
            || ($failed === 0 && count($scores) >= 6 && $below(6.5) <= 1 && $atLeast(8) >= 5);
        $goodOther = ($failed === 1 && $below(5) === 0 && $qualifying($atLeast(6.5)))
            || ($failed === 0 && count($scores) >= 6 && $below(5) <= 1 && $atLeast(6.5) >= 5);
        if ($excellentOther && in_array($level, ['pass', 'fail'], true)) {
            $reason = 'adjusted_from_' . $level;
            $level = $level === 'fail' ? 'pass' : 'good';
        } elseif ($goodOther && $level === 'fail') {
            $reason = 'adjusted_from_fail';
            $level = 'pass';
        }
        return ['status' => 'complete', 'level' => $level, 'reasons' => [$reason], 'criteria' => [
            'numeric_count' => count($scores), 'qualitative_failed' => $failed,
            'numeric_below_3_5' => $below(3.5), 'numeric_below_5' => $below(5), 'numeric_below_6_5' => $below(6.5),
            'numeric_at_least_5' => $atLeast(5), 'numeric_at_least_6_5' => $atLeast(6.5), 'numeric_at_least_8' => $atLeast(8),
        ]];
    }
}
