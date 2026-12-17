<?php
declare(strict_types=1);

namespace App\Modules\Attendance;

use App\Database\Connection;
use App\Http\HttpException;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use Throwable;

final class Attendance
{
    public const STATUSES = ['present', 'late', 'excused_absence', 'unexcused_absence'];

    private static function clock(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh'));
    }

    private static function query(PDO $db, string $sql, array $params = []): \PDOStatement
    {
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    private static function permissions(PDO $db, array $user): array
    {
        return self::query($db, "SELECT DISTINCT p.code FROM permissions p
            JOIN role_permissions rp ON rp.permission_id=p.id
            JOIN user_roles ur ON ur.role_id=rp.role_id
            WHERE ur.user_id=? AND LEFT(p.code,11)='ATTENDANCE_'", [$user['id']])->fetchAll(PDO::FETCH_COLUMN);
    }

    private static function lessons(): string
    {
        return "SELECT e.id,e.lesson_date,e.start_time,e.end_time,e.status,e.supersedes_id,e.version_no,
            a.class_id,c.code AS class_name,c.grade,a.semester_id,s.name AS subject_name,
            COALESCE(reg.revision,0) AS revision,
            (e.status='cancelled' AND EXISTS (SELECT 1 FROM timetable_change_history th
                WHERE th.entry_id=e.id AND th.action IN ('replaced','replaced_by_request'))) AS replaced,
            (t.user_id=ctx.user_id AND t.is_active=1) AS own,
            (a.is_active=1 AND e.lesson_date BETWEEN sem.starts_on AND sem.ends_on
                AND e.lesson_date BETWEEN COALESCE(ad.starts_on,sem.starts_on) AND COALESCE(ad.ends_on,sem.ends_on)) AS active_assignment,
            EXISTS (SELECT 1 FROM homeroom_assignments h JOIN teachers ht ON ht.id=h.teacher_id
                WHERE ht.user_id=ctx.user_id AND ht.is_active=1 AND h.class_id=a.class_id
                AND h.starts_on<=e.lesson_date AND (h.ends_on IS NULL OR h.ends_on>=e.lesson_date)) AS homeroom,
            (TIMESTAMP(e.lesson_date,e.start_time)<=ctx.school_now) AS started
            FROM timetable_entries e
            JOIN teaching_assignments a ON a.id=e.assignment_id
            JOIN teachers t ON t.id=a.teacher_id
            JOIN classes c ON c.id=a.class_id
            JOIN subjects s ON s.id=a.subject_id
            JOIN semesters sem ON sem.id=a.semester_id AND sem.academic_year_id=c.academic_year_id
            LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
            LEFT JOIN attendance_registers reg ON reg.entry_id=e.id
            CROSS JOIN (SELECT ? AS user_id, ? AS school_now) ctx";
    }

    private static function enrollment(string $alias): string
    {
        return "$alias.class_id=l.class_id AND $alias.status<>'cancelled'
            AND $alias.starts_on<=l.lesson_date AND ($alias.ends_on IS NULL OR $alias.ends_on>=l.lesson_date)";
    }

    private static function lessonParams(array $user): array
    {
        return [$user['id'], self::clock()->format('Y-m-d H:i:s')];
    }

    private static function teacherScope(array $permissions, string $scope = ''): array
    {
        $rules = [];
        if ($scope !== 'homeroom' && in_array('ATTENDANCE_OWN', $permissions, true)) {
            $rules[] = '(l.own=1 AND (l.active_assignment=1 OR l.revision>0))';
        }
        if ($scope !== 'own' && in_array('ATTENDANCE_HOMEROOM', $permissions, true)) {
            $rules[] = 'l.homeroom=1';
        }
        return $rules;
    }

    private static function lessonView(array $lesson): array
    {
        $keys = ['id', 'lesson_date', 'start_time', 'end_time', 'status', 'supersedes_id',
            'version_no', 'class_id', 'class_name', 'grade', 'semester_id', 'subject_name'];
        $row = array_intersect_key($lesson, array_flip($keys));
        foreach (['id', 'supersedes_id', 'version_no', 'class_id', 'grade', 'semester_id'] as $key) {
            if ($row[$key] !== null) {
                $row[$key] = (int) $row[$key];
            }
        }
        $row['status'] = $lesson['replaced'] ? 'replaced' : $row['status'];
        return $row;
    }

    private static function loadRegister(PDO $db, array $user, int $id, ?int $historyBefore = null): array
    {
        $permissions = self::permissions($db, $user);
        $rules = self::teacherScope($permissions);
        if (array_intersect(['ATTENDANCE_ROSTER', 'ATTENDANCE_WRITE_ANY'], $permissions)) {
            $rules[] = '1=1';
        }
        if (!$rules) {
            throw new HttpException(403, 'FORBIDDEN');
        }
        $lesson = self::query($db, 'SELECT l.* FROM (' . self::lessons() . ") l WHERE l.id=?
            AND (l.status='published' OR (l.status='cancelled' AND l.revision>0))
            AND (" . implode(' OR ', $rules) . ')', [...self::lessonParams($user), $id])->fetch(PDO::FETCH_ASSOC);
        if (!$lesson) {
            throw new HttpException(404, 'NOT_FOUND');
        }
        $canWrite = $lesson['status'] === 'published' && $lesson['started'] && (
            in_array('ATTENDANCE_WRITE_ANY', $permissions, true)
            || ($lesson['own'] && $lesson['active_assignment'] && in_array('ATTENDANCE_OWN', $permissions, true)));
        $internal = in_array('ATTENDANCE_INTERNAL', $permissions, true);
        $rows = self::query($db, "SELECT s.id AS student_id,s.code,s.full_name,r.status" . ($internal ? ',r.internal_note' : '') . ",
            EXISTS (SELECT 1 FROM class_enrollments ce WHERE ce.student_id=s.id AND " . self::enrollment('ce') . ") AS enrolled
            FROM students s CROSS JOIN (SELECT ? AS class_id, ? AS lesson_date) l
            LEFT JOIN attendance_results r ON r.student_id=s.id AND r.entry_id=?
            WHERE EXISTS (SELECT 1 FROM class_enrollments ce WHERE ce.student_id=s.id AND " . self::enrollment('ce') . ")
                OR r.student_id IS NOT NULL ORDER BY s.full_name,s.id", [$lesson['class_id'], $lesson['lesson_date'], $id])->fetchAll(PDO::FETCH_ASSOC);
        $counts = array_fill_keys([...self::STATUSES, 'unrecorded'], 0);
        foreach ($rows as &$row) {
            $row['student_id'] = (int) $row['student_id'];
            $row['enrolled'] = (bool) $row['enrolled'];
            if ($row['enrolled']) {
                $counts[$row['status'] ?? 'unrecorded']++;
            }
        }
        unset($row);
        $result = ['lesson' => self::lessonView($lesson), 'revision' => (int) $lesson['revision'],
            'can_write' => (bool) $canWrite, 'can_note' => $internal, 'rows' => $rows,
            'headcount' => array_sum($counts), 'counts' => $counts];
        if (in_array('ATTENDANCE_AUDIT', $permissions, true)) {
            $result['history'] = self::query($db, "SELECT ev.id,ev.student_id,ev.actor_user_id,u.username AS actor,
                ev.old_status,ev.new_status,ev.recorded_at" . ($internal ? ',ev.old_note,ev.new_note' : '') . "
                FROM attendance_events ev JOIN users u ON u.id=ev.actor_user_id
                WHERE ev.entry_id=?" . ($historyBefore === null ? '' : ' AND ev.id<?') . '
                ORDER BY ev.id DESC LIMIT 201', $historyBefore === null ? [$id] : [$id, $historyBefore])->fetchAll(PDO::FETCH_ASSOC);
            $result['history_truncated'] = count($result['history']) > 200;
            $result['history'] = array_slice($result['history'], 0, 200);
        }
        return $result;
    }

    public static function register(array $user, int $id, mixed $historyBefore = null): array
    {
        $db = Connection::open();
        $db->beginTransaction();
        try {
            $result = self::loadRegister($db, $user, $id, $historyBefore === null ? null : self::positiveId($historyBefore));
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function save(array $user, int $id, array $body): array
    {
        $revision = $body['revision'] ?? null;
        $changes = $body['changes'] ?? null;
        if (array_diff(array_keys($body), ['revision', 'changes']) || !is_int($revision) || $revision < 0
            || !is_array($changes) || !array_is_list($changes) || !$changes || count($changes) > 500) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            // Timetable publication/cancellation, assignments and placement use the same lock.
            if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
                throw new HttpException(503, 'SERVICE_UNAVAILABLE');
            }
            $register = self::loadRegister($db, $user, $id);
            if ($register['lesson']['status'] !== 'published' || $register['revision'] !== $revision) {
                throw new HttpException(409, 'ATTENDANCE_CONFLICT');
            }
            if (!$register['can_write']) {
                throw new HttpException(403, 'FORBIDDEN');
            }
            $students = array_column(array_filter($register['rows'], static fn(array $row) => $row['enrolled']), null, 'student_id');
            $updates = [];
            $seen = [];
            foreach ($changes as $change) {
                if (!is_array($change) || array_diff(array_keys($change), ['student_id', 'status', 'internal_note'])
                    || !is_int($student = $change['student_id'] ?? null) || !isset($students[$student]) || isset($seen[$student])
                    || !array_key_exists('status', $change) || ($change['status'] !== null && !in_array($change['status'], self::STATUSES, true))) {
                    throw new HttpException(422, 'VALIDATION_ERROR');
                }
                $seen[$student] = true;
                $old = $students[$student];
                $status = $change['status'];
                $note = $old['internal_note'] ?? null;
                if (array_key_exists('internal_note', $change)) {
                    if (!$register['can_note']) {
                        throw new HttpException(403, 'FORBIDDEN');
                    }
                    $note = $change['internal_note'];
                    if ($note !== null && (!is_string($note) || mb_strlen($note, 'UTF-8') > 500)) {
                        throw new HttpException(422, 'VALIDATION_ERROR');
                    }
                    $note = $note === null || trim($note) === '' ? null : trim($note);
                }
                // Read the old note without exposing it, so clearing is auditable even
                // for a teacher without permission to see internal notes.
                if (!$register['can_note'] && $old['status'] !== null && ($status !== $old['status'])) {
                    $old['internal_note'] = self::query($db, 'SELECT internal_note FROM attendance_results WHERE entry_id=? AND student_id=?', [$id, $student])->fetchColumn();
                    $note = $old['internal_note'];
                }
                if ($status === null) {
                    $note = null;
                }
                if ($old['status'] !== $status || ($old['internal_note'] ?? null) !== $note) {
                    $updates[] = [$student, $status, $note, $old['status'], $old['internal_note'] ?? null];
                }
            }
            if ($updates) {
                self::query($db, 'INSERT INTO attendance_registers(entry_id,revision) VALUES (?,1)
                    ON DUPLICATE KEY UPDATE revision=revision+1', [$id]);
            }
            foreach ($updates as [$student, $status, $note, $oldStatus, $oldNote]) {
                if ($status === null) {
                    self::query($db, 'DELETE FROM attendance_results WHERE entry_id=? AND student_id=?', [$id, $student]);
                } else {
                    self::query($db, 'INSERT INTO attendance_results(entry_id,student_id,status,internal_note) VALUES (?,?,?,?)
                        ON DUPLICATE KEY UPDATE status=VALUES(status),internal_note=VALUES(internal_note)', [$id, $student, $status, $note]);
                }
                self::query($db, 'INSERT INTO attendance_events(entry_id,student_id,actor_user_id,old_status,new_status,old_note,new_note)
                    VALUES (?,?,?,?,?,?,?)', [$id, $student, $user['id'], $oldStatus, $status, $oldNote, $note]);
            }
            $result = $updates ? self::loadRegister($db, $user, $id) : $register;
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    private static function student(PDO $db, array $user, array $permissions, string $mode, ?int $child): ?int
    {
        if ($mode === 'staff') {
            return null;
        }
        if ($mode === 'student' && in_array('ATTENDANCE_SELF', $permissions, true)) {
            $id = self::query($db, 'SELECT id FROM students WHERE user_id=?', [$user['id']])->fetchColumn();
            return $id ? (int) $id : 0;
        }
        if ($mode === 'guardian' && in_array('ATTENDANCE_LINKED', $permissions, true)) {
            $today = self::clock()->format('Y-m-d');
            $allowed = self::query($db, "SELECT 1 FROM student_guardians sg JOIN guardians g ON g.id=sg.guardian_id
                LEFT JOIN guardian_details gd ON gd.guardian_id=g.id
                WHERE g.user_id=? AND sg.student_id=? AND g.is_active=1 AND COALESCE(gd.status,'active')='active'
                AND sg.is_active=1 AND sg.starts_on<=? AND (sg.ends_on IS NULL OR sg.ends_on>=?)",
                [$user['id'], $child, $today, $today])->fetchColumn();
            if ($allowed) {
                return $child;
            }
        }
        throw new HttpException(403, 'FORBIDDEN');
    }

    private static function date(mixed $value): DateTimeImmutable
    {
        if (!is_string($value) || !preg_match('/^[1-9]\d{3}-\d{2}-\d{2}$/D', $value)) {
            throw new HttpException(422, 'INVALID_DATE_RANGE');
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('Asia/Ho_Chi_Minh'));
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new HttpException(422, 'INVALID_DATE_RANGE');
        }
        return $date;
    }

    private static function positiveId(mixed $value): int
    {
        $id = is_string($value) ? filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) : false;
        if ($id === false) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        return $id;
    }

    private static function dates(PDO $db, array $input): array
    {
        $semester = isset($input['semester_id']) ? self::positiveId($input['semester_id']) : null;
        if ($semester !== null) {
            $range = self::query($db, 'SELECT starts_on,ends_on FROM semesters WHERE id=?', [$semester])->fetch(PDO::FETCH_NUM);
            if (!$range || isset($input['from']) || isset($input['to']) || isset($input['week'])) {
                throw new HttpException(422, 'INVALID_DATE_RANGE');
            }
            return [$range[0], $range[1], $semester];
        }
        if (isset($input['from']) || isset($input['to'])) {
            $from = self::date($input['from'] ?? null);
            $to = self::date($input['to'] ?? null);
            if (isset($input['week']) || $from > $to || $from->diff($to)->days > 366) {
                throw new HttpException(422, 'INVALID_DATE_RANGE');
            }
        } else {
            $from = (isset($input['week']) ? self::date($input['week']) : self::clock())->modify('monday this week');
            $to = $from->modify('+6 days');
        }
        return [$from->format('Y-m-d'), $to->format('Y-m-d'), null];
    }

    private static function totals(): array
    {
        return array_fill_keys(['lessons_recorded', 'lessons_unrecorded', 'lessons_partial', 'lessons_archived',
            'entries_recorded', 'unrecorded', ...self::STATUSES], 0);
    }

    private static function rollup(array &$totals, array $item): void
    {
        if ($item['status'] !== 'published') {
            $totals['lessons_archived']++;
            return;
        }
        $count = array_sum(array_intersect_key($item, array_flip(self::STATUSES)));
        if ($count > 0) {
            $totals['lessons_recorded']++;
            if ($count < $item['headcount']) {
                $totals['lessons_partial']++;
            }
        } else {
            $totals['lessons_unrecorded']++;
        }
        $totals['entries_recorded'] += $count;
        $totals['unrecorded'] += $item['headcount'] - $count;
        foreach (self::STATUSES as $status) {
            $totals[$status] += $item[$status];
        }
    }

    private static function rate(array $totals): array
    {
        $n = $totals['entries_recorded'];
        $totals['rate'] = $n ? round(100 * ($totals['present'] + $totals['late']) / $n, 1) : null;
        return $totals;
    }

    public static function report(array $user, array $input, string $mode = 'staff', ?int $child = null): array
    {
        $allowed = ['from', 'to', 'week', 'semester_id'];
        if ($mode === 'staff') {
            $allowed = [...$allowed, 'class_id', 'grade', 'group', 'scope', 'summary'];
        }
        if (array_diff(array_keys($input), $allowed)) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $db = Connection::open();
        $permissions = self::permissions($db, $user);
        $student = self::student($db, $user, $permissions, $mode, $child);
        [$from, $to, $semester] = self::dates($db, $input);
        $group = $input['group'] ?? 'class';
        $scope = $input['scope'] ?? '';
        if (!in_array($group, ['class', 'grade'], true) || !in_array($scope, ['', 'own', 'homeroom'], true)
            || (isset($input['summary']) && $input['summary'] !== '1')) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $global = in_array('ATTENDANCE_REPORT', $permissions, true);
        $rules = $scope === '' && $global ? ['1=1'] : self::teacherScope($permissions, $scope);
        if ($mode === 'staff' && !$rules) {
            throw new HttpException(403, 'FORBIDDEN');
        }
        if ($group === 'grade' && !$global) {
            throw new HttpException(403, 'FORBIDDEN');
        }

        $params = self::lessonParams($user);
        $member = self::enrollment('ce');
        $archive = 'l.revision>0';
        if ($student !== null) {
            $member .= ' AND ce.student_id=?';
            $params[] = $student;
            $archive = 'r.student_id IS NOT NULL';
        }
        $where = ["((l.status='published' AND l.started=1) OR (l.status='cancelled' AND $archive))", 'l.lesson_date BETWEEN ? AND ?'];
        array_push($params, $from, $to);
        if ($mode === 'staff') {
            $where[] = '(' . implode(' OR ', $rules) . ')';
        } else {
            $where[] = 'ce.student_id IS NOT NULL';
        }
        foreach (['class_id' => 'class_id', 'grade' => 'grade', 'semester_id' => 'semester_id'] as $key => $column) {
            $value = $key === 'semester_id' ? $semester : ($input[$key] ?? null);
            if ($value !== null) {
                $where[] = "l.$column=?";
                $params[] = $semester !== null && $key === 'semester_id' ? $semester : self::positiveId($value);
            }
        }
        $counts = implode(', ', array_map(static fn(string $status) =>
            "COUNT(DISTINCT IF(r.status='$status',r.student_id,NULL)) AS $status", self::STATUSES));
        $sql = 'SELECT l.id,l.lesson_date,l.start_time,l.end_time,l.status,l.replaced,l.supersedes_id,l.version_no,
            l.class_id,l.class_name,l.grade,l.semester_id,l.subject_name,l.own,l.homeroom,
            COUNT(DISTINCT ce.student_id) AS headcount, ' . $counts . '
            FROM (' . self::lessons() . ") l
            LEFT JOIN class_enrollments ce ON $member
            LEFT JOIN attendance_results r ON r.entry_id=l.id AND r.student_id=ce.student_id
            WHERE " . implode(' AND ', $where) . '
            GROUP BY l.id,l.lesson_date,l.start_time,l.end_time,l.status,l.replaced,l.supersedes_id,l.version_no,
                l.class_id,l.class_name,l.grade,l.semester_id,l.subject_name,l.own,l.homeroom
            ORDER BY l.lesson_date DESC,l.start_time DESC,l.id DESC';
        $totals = self::totals();
        $groups = $items = [];
        $truncated = false;
        $mayOpenAll = (bool) array_intersect(['ATTENDANCE_ROSTER', 'ATTENDANCE_WRITE_ANY'], $permissions);
        $statement = self::query($db, $sql, $params);
        while ($row = $statement->fetch(PDO::FETCH_ASSOC)) {
            foreach (['headcount', ...self::STATUSES] as $key) {
                $row[$key] = (int) $row[$key];
            }
            self::rollup($totals, $row);
            if ($mode === 'staff' && !isset($input['summary'])) {
                $key = (int) $row[$group === 'grade' ? 'grade' : 'class_id'];
                $groups[$key] ??= ['id' => $key, 'label' => $group === 'grade' ? (string) $key : $row['class_name'], ...self::totals()];
                self::rollup($groups[$key], $row);
            }
            if (isset($input['summary'])) {
                continue;
            }
            if (count($items) === 1000) {
                $truncated = true;
                continue;
            }
            $item = self::lessonView($row);
            if ($student !== null) {
                $item['result'] = array_search(1, array_intersect_key($row, array_flip(self::STATUSES)), true) ?: null;
            } else {
                $item += array_intersect_key($row, array_flip(['headcount', ...self::STATUSES]));
                $item['can_open'] = $mayOpenAll || ($row['own'] && in_array('ATTENDANCE_OWN', $permissions, true))
                    || ($row['homeroom'] && in_array('ATTENDANCE_HOMEROOM', $permissions, true));
            }
            $items[] = $item;
        }
        return ['from' => $from, 'to' => $to, 'totals' => self::rate($totals),
            'groups' => array_values(array_map([self::class, 'rate'], $groups)), 'items' => $items, 'truncated' => $truncated];
    }
}
