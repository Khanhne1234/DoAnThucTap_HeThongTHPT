<?php
declare(strict_types=1);

namespace App\Modules\Grades;

use App\Database\Connection;
use App\Http\HttpException;
use DateTimeImmutable;
use DateTimeZone;
use PDO;

/** Family portal: never return the raw workflow snapshot. */
final class PublishedResults
{
    private static function query(PDO $db, string $sql, array $params = []): \PDOStatement
    {
        $statement = $db->prepare($sql);
        $statement->execute($params);
        return $statement;
    }

    private static function role(array $user, string $role): void
    {
        if (!in_array($role, array_column($user['roles'], 'code'), true)) throw new HttpException(403, 'FORBIDDEN');
    }

    private static function linked(PDO $db, array $user): array
    {
        self::role($user, 'GUARDIAN');
        $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
        return self::query($db, "SELECT s.id,s.code,s.full_name FROM students s
            JOIN student_guardians sg ON sg.student_id=s.id
            JOIN guardians g ON g.id=sg.guardian_id
            LEFT JOIN guardian_details gd ON gd.guardian_id=g.id
            WHERE g.user_id=? AND g.is_active=1 AND COALESCE(gd.status,'active')='active'
              AND sg.is_active=1 AND sg.starts_on<=? AND (sg.ends_on IS NULL OR sg.ends_on>=?)
            ORDER BY s.full_name,s.id", [$user['id'], $today, $today])->fetchAll(PDO::FETCH_ASSOC);
    }

    private static function student(PDO $db, array $user, ?int $child): array
    {
        if ($child === null) {
            self::role($user, 'STUDENT');
            $student = self::query($db, 'SELECT id,code,full_name FROM students WHERE user_id=?', [$user['id']])->fetch(PDO::FETCH_ASSOC);
            if (!$student) throw new HttpException(404, 'NOT_FOUND');
        } else {
            $student = null;
            foreach (self::linked($db, $user) as $item) {
                if ((int) $item['id'] === $child) { $student = $item; break; }
            }
            if (!$student) throw new HttpException(404, 'NOT_FOUND');
        }
        $student['id'] = (int) $student['id'];
        return $student;
    }

    public static function children(array $user): array
    {
        $items = self::linked(Connection::open(), $user);
        foreach ($items as &$item) $item['id'] = (int) $item['id'];
        return ['items' => $items];
    }

    /** The publish event and pointer must both name this exact workflow snapshot. */
    private static function published(PDO $db, int $studentId, ?int $snapshotId = null): array
    {
        $sql = "SELECT w.class_id,w.semester_id,c.academic_year_id,s.id,s.payload,s.payload_hash,
            (SELECT MIN(e.recorded_at) FROM grade_workflow_events e WHERE e.workflow_id=w.id
              AND e.snapshot_id=s.id AND e.action='publish' AND e.to_status='published') AS published_at
            FROM grade_workflows w
            JOIN grade_workflow_snapshots s ON s.id=w.published_snapshot_id AND s.workflow_id=w.id
            JOIN classes c ON c.id=w.class_id
            WHERE JSON_VALID(s.payload)
              AND JSON_CONTAINS(s.payload,JSON_OBJECT('student_id',CAST(? AS UNSIGNED)),'$.preflight.students')=1";
        $params = [$studentId];
        if ($snapshotId !== null) { $sql .= ' AND s.id=?'; $params[] = $snapshotId; }
        $rows = self::query($db, $sql, $params)->fetchAll(PDO::FETCH_ASSOC);
        $results = [];
        foreach ($rows as $row) {
            if (!$row['published_at'] || !hash_equals($row['payload_hash'], hash('sha256', $row['payload']))) continue;
            $payload = json_decode($row['payload'], true);
            $scope = $payload['scope'] ?? [];
            if ((int) ($scope['class_id'] ?? 0) !== (int) $row['class_id']
                || (int) ($scope['semester_id'] ?? 0) !== (int) $row['semester_id']
                || (int) ($scope['academic_year_id'] ?? 0) !== (int) $row['academic_year_id']) continue;
            foreach (($payload['preflight']['students'] ?? []) as $candidate) {
                if ((int) ($candidate['student_id'] ?? 0) === $studentId) {
                    $results[] = ['scope'=>$scope, 'student'=>$candidate, 'id'=>(int)$row['id'], 'published_at'=>$row['published_at']];
                    break;
                }
            }
        }
        return $results;
    }

    private static function period(array $record): array
    {
        $scope = $record['scope'];
        return ['academic_year_id'=>(int)$scope['academic_year_id'], 'year_name'=>(string)$scope['year_name'],
            'semester_id'=>(int)$scope['semester_id'], 'semester_number'=>(int)$scope['semester_number'],
            'semester_name'=>(string)$scope['semester_name'], 'class_id'=>(int)$scope['class_id'],
            'class_name'=>(string)$scope['class_name'], 'status'=>'published',
            'published_at'=>$record['published_at'], 'snapshot_id'=>$record['id']];
    }

    public static function periods(array $user, ?int $child): array
    {
        $db = Connection::open();
        $student = self::student($db, $user, $child);
        $items = [];
        foreach (self::published($db, $student['id']) as $record) {
            $period = self::period($record);
            $period['_sort_date'] = (string) ($record['scope']['starts_on'] ?? '');
            $items[$period['class_id'] . ':' . $period['semester_id']] = $period;
        }
        $enrollments = self::query($db, "SELECT c.id class_id,c.code class_name,c.academic_year_id,
            COALESCE(yd.name,y.code) year_name,sem.id semester_id,sem.number semester_number,
            COALESCE(sd.name,CONCAT('Học kỳ ',sem.number)) semester_name,sem.starts_on AS _sort_date
            FROM class_enrollments ce JOIN classes c ON c.id=ce.class_id
            JOIN academic_years y ON y.id=c.academic_year_id
            JOIN semesters sem ON sem.academic_year_id=y.id
            LEFT JOIN academic_year_details yd ON yd.academic_year_id=y.id
            LEFT JOIN semester_details sd ON sd.semester_id=sem.id
            WHERE ce.student_id=? AND ce.status<>'cancelled' AND ce.starts_on<=sem.ends_on
              AND (ce.ends_on IS NULL OR ce.ends_on>=sem.starts_on)", [$student['id']])->fetchAll(PDO::FETCH_ASSOC);
        foreach ($enrollments as $row) {
            $key = $row['class_id'] . ':' . $row['semester_id'];
            if (isset($items[$key])) continue;
            foreach (['academic_year_id','semester_id','semester_number','class_id'] as $field) $row[$field] = (int)$row[$field];
            $items[$key] = $row + ['status'=>'unpublished','published_at'=>null,'snapshot_id'=>null];
        }
        $items = array_values($items);
        usort($items, static fn(array $a, array $b): int => [$b['_sort_date'],$b['semester_number'],$b['class_id']] <=> [$a['_sort_date'],$a['semester_number'],$a['class_id']]);
        foreach ($items as &$item) unset($item['_sort_date']);
        return ['student'=>$student,'items'=>$items];
    }

    public static function snapshot(array $user, ?int $child, int $snapshotId): array
    {
        $db = Connection::open();
        $student = self::student($db, $user, $child);
        $record = self::published($db, $student['id'], $snapshotId)[0] ?? null;
        if (!$record) throw new HttpException(404, 'NOT_FOUND');
        $subjects = [];
        foreach (($record['student']['subjects'] ?? []) as $subject) {
            $result = $subject['result'] ?? [];
            $subjects[] = ['subject_id'=>(int)$subject['subject_id'], 'subject_name'=>(string)$subject['subject_name'],
                'mode'=>(string)$subject['mode'], 'value'=>$result['value'] ?? null];
        }
        $learning = $record['student']['learning'] ?? [];
        return ['student'=>$student,'period'=>self::period($record),
            'learning'=>['status'=>$learning['status'] ?? null,'level'=>$learning['level'] ?? null], 'subjects'=>$subjects];
    }
}
