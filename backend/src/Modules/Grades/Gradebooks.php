<?php
declare(strict_types=1);

namespace App\Modules\Grades;

use App\Database\Connection;
use App\Http\HttpException;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use Throwable;

final class Gradebooks
{
    private const SLOTS = [
        'regular-1' => ['regular', 1], 'regular-2' => ['regular', 2],
        'regular-3' => ['regular', 3], 'regular-4' => ['regular', 4],
        'midterm-1' => ['midterm', 1], 'final-1' => ['final', 1],
    ];
    private const QUALITATIVE_SLOTS = ['regular-1', 'regular-2', 'midterm-1', 'final-1'];

    private static function today(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
    }

    private static function query(PDO $db, string $sql, array $params = []): \PDOStatement
    {
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    private static function permissions(PDO $db, array $user): array
    {
        $codes = self::query($db, "SELECT DISTINCT p.code FROM permissions p
            JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id
            WHERE ur.user_id=? AND LEFT(p.code,7)='GRADES_'", [$user['id']])->fetchAll(PDO::FETCH_COLUMN);
        $roles = array_column($user['roles'], 'code');
        if (!array_intersect($roles, ['MANAGEMENT', 'ACADEMIC_AFFAIRS', 'SUBJECT_TEACHER', 'HOMEROOM_TEACHER'])) {
            throw new HttpException(403, 'FORBIDDEN');
        }
        if (!in_array('SUBJECT_TEACHER', $roles, true)) $codes = array_diff($codes, ['GRADES_OWN']);
        if (!in_array('HOMEROOM_TEACHER', $roles, true)) $codes = array_diff($codes, ['GRADES_HOMEROOM']);
        if (!array_intersect($codes, ['GRADES_SUMMARY', 'GRADES_READ', 'GRADES_OWN', 'GRADES_HOMEROOM', 'GRADES_CORRECT'])) {
            throw new HttpException(403, 'FORBIDDEN');
        }
        return $codes;
    }

    private static function date(mixed $value): string
    {
        if (!is_string($value) || !preg_match('/^[1-9]\d{3}-\d{2}-\d{2}$/D', $value)) {
            throw new HttpException(422, 'GRADEBOOK_DATE');
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new HttpException(422, 'GRADEBOOK_DATE');
        }
        return $value;
    }

    private static function positive(mixed $value): int
    {
        $number = is_string($value) ? filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) : false;
        if ($number === false) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        return $number;
    }

    private static function configPermission(PDO $db, array $user): void
    {
        $permissions = self::permissions($db, $user);
        $canManageClasses = self::query($db, "SELECT 1 FROM permissions p
            JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id
            WHERE ur.user_id=? AND p.code='CLASSES_WRITE' LIMIT 1", [$user['id']])->fetchColumn();
        if (!self::has($permissions, 'GRADES_READ') || !$canManageClasses) throw new HttpException(403, 'FORBIDDEN');
    }

    private static function configSnapshot(PDO $db, int $classId): array
    {
        if (!self::query($db, 'SELECT 1 FROM classes WHERE id=?', [$classId])->fetchColumn()) throw new HttpException(404, 'NOT_FOUND');
        $version = self::query($db, 'SELECT version FROM grade_config_versions WHERE class_id=?', [$classId])->fetchColumn();
        $complete = self::query($db, 'SELECT complete FROM grade_curriculum_scope WHERE class_id=?', [$classId])->fetchColumn();
        $rules = self::query($db, 'SELECT r.subject_id,s.name AS subject_name,r.mode,r.annual_periods
            FROM grade_subject_rules r JOIN subjects s ON s.id=r.subject_id WHERE r.class_id=? ORDER BY s.name,s.id', [$classId])->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rules as &$rule) {
            $rule['subject_id'] = (int) $rule['subject_id'];
            $rule['annual_periods'] = $rule['annual_periods'] === null ? null : (int) $rule['annual_periods'];
        }
        unset($rule);
        $subjects = self::query($db, 'SELECT id,name FROM subjects WHERE is_active=1 ORDER BY name,id')->fetchAll(PDO::FETCH_ASSOC);
        foreach ($subjects as &$subject) $subject['id'] = (int) $subject['id'];
        unset($subject);
        return ['class_id' => $classId, 'version' => $version === false ? 0 : (int) $version,
            'complete' => (bool) $complete, 'rules' => $rules, 'subjects' => $subjects];
    }

    public static function configuration(array $user, int $classId): array
    {
        $db = Connection::open();
        $db->beginTransaction();
        try {
            self::configPermission($db, $user);
            $result = self::configSnapshot($db, $classId) + ['can_view_audit' => self::has(self::permissions($db, $user), 'GRADES_AUDIT')];
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function configurationHistory(array $user, int $classId, array $input): array
    {
        if (array_diff(array_keys($input), ['before'])) throw new HttpException(422, 'VALIDATION_ERROR');
        $before = isset($input['before']) ? self::positive($input['before']) : null;
        $db = Connection::open();
        self::configPermission($db, $user);
        if (!self::has(self::permissions($db, $user), 'GRADES_AUDIT')) throw new HttpException(403, 'FORBIDDEN');
        if (!self::query($db, 'SELECT 1 FROM classes WHERE id=?', [$classId])->fetchColumn()) throw new HttpException(404, 'NOT_FOUND');
        $params = [$classId];
        if ($before !== null) $params[] = $before;
        $items = self::query($db, 'SELECT h.id,h.actor_user_id,u.username AS actor,h.old_config,h.new_config,h.recorded_at
            FROM grade_config_history h JOIN users u ON u.id=h.actor_user_id WHERE h.class_id=?'
            . ($before === null ? '' : ' AND h.id<?') . ' ORDER BY h.id DESC LIMIT 101', $params)->fetchAll(PDO::FETCH_ASSOC);
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['actor_user_id'] = (int) $item['actor_user_id'];
            $item['old_config'] = json_decode($item['old_config'], true, 16, JSON_THROW_ON_ERROR);
            $item['new_config'] = json_decode($item['new_config'], true, 16, JSON_THROW_ON_ERROR);
        }
        unset($item);
        return ['items' => array_slice($items, 0, 100), 'more' => count($items) > 100];
    }

    public static function saveConfiguration(array $user, int $classId, array $input): array
    {
        $version = $input['version'] ?? null;
        $complete = $input['complete'] ?? null;
        $rules = $input['rules'] ?? null;
        $removed = $input['remove_subject_ids'] ?? [];
        if (array_diff(array_keys($input), ['version', 'complete', 'rules', 'remove_subject_ids']) || !is_int($version) || $version < 0
            || !is_bool($complete) || !is_array($rules) || !array_is_list($rules) || count($rules) > 200
            || !is_array($removed) || !array_is_list($removed) || count($removed) > 200) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $seen = [];
        foreach ($rules as $rule) {
            if (!is_array($rule) || array_diff(array_keys($rule), ['subject_id', 'mode', 'annual_periods'])
                || !is_int($rule['subject_id'] ?? null) || $rule['subject_id'] < 1
                || !in_array($rule['mode'] ?? null, ['numeric', 'qualitative'], true)
                || !array_key_exists('annual_periods', $rule)
                || ($rule['mode'] === 'numeric' && (!is_int($rule['annual_periods']) || $rule['annual_periods'] < 35 || $rule['annual_periods'] > 999))
                || ($rule['mode'] === 'qualitative' && $rule['annual_periods'] !== null)
                || isset($seen[$rule['subject_id']])) throw new HttpException(422, 'GRADE_RULE_INVALID');
            $seen[$rule['subject_id']] = true;
        }
        foreach ($removed as $subjectId) {
            if (!is_int($subjectId) || $subjectId < 1 || isset($seen[$subjectId])) throw new HttpException(422, 'GRADE_RULE_INVALID');
            $seen[$subjectId] = true;
        }
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) throw new HttpException(503, 'SERVICE_UNAVAILABLE');
            self::configPermission($db, $user);
            GradeWorkflow::ensureClassEditable($db, $classId);
            $before = self::configSnapshot($db, $classId);
            if ($before['version'] !== $version) throw new HttpException(409, 'GRADE_CONFIG_CONFLICT');
            foreach ($rules as $rule) {
                if (!self::query($db, 'SELECT 1 FROM subjects WHERE id=? AND is_active=1', [$rule['subject_id']])->fetchColumn()) {
                    throw new HttpException(422, 'GRADE_RULE_SUBJECT');
                }
                $incompatible = $rule['mode'] === 'qualitative'
                    ? "SELECT COUNT(*) FROM grade_books b JOIN grade_items i ON i.grade_book_id=b.id
                        JOIN grade_values v ON v.grade_item_id=i.id WHERE b.class_id=? AND b.subject_id=?"
                    : "SELECT COUNT(*) FROM grade_books b JOIN grade_qualitative_values v ON v.grade_book_id=b.id
                        WHERE b.class_id=? AND b.subject_id=?";
                if ((int) self::query($db, $incompatible, [$classId, $rule['subject_id']])->fetchColumn() > 0) {
                    throw new HttpException(409, 'GRADE_RULE_IN_USE');
                }
                self::query($db, 'INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,?,?)
                    ON DUPLICATE KEY UPDATE mode=VALUES(mode),annual_periods=VALUES(annual_periods)',
                    [$classId, $rule['subject_id'], $rule['mode'], $rule['annual_periods']]);
            }
            foreach ($removed as $subjectId) {
                $used = self::query($db, "SELECT
                    (SELECT COUNT(*) FROM grade_books b JOIN grade_items i ON i.grade_book_id=b.id
                        JOIN grade_values v ON v.grade_item_id=i.id WHERE b.class_id=? AND b.subject_id=?)
                    + (SELECT COUNT(*) FROM grade_books b JOIN grade_qualitative_values v ON v.grade_book_id=b.id
                        WHERE b.class_id=? AND b.subject_id=?)
                    + (SELECT COUNT(*) FROM grade_books b JOIN grade_comments c ON c.grade_book_id=b.id
                        WHERE b.class_id=? AND b.subject_id=?)",
                    [$classId, $subjectId, $classId, $subjectId, $classId, $subjectId])->fetchColumn();
                if ((int) $used > 0) throw new HttpException(409, 'GRADE_RULE_IN_USE');
                self::query($db, 'DELETE FROM grade_subject_rules WHERE class_id=? AND subject_id=?', [$classId, $subjectId]);
            }
            $remaining = self::query($db, "SELECT COUNT(*) FROM teaching_assignments a LEFT JOIN grade_subject_rules r
                ON r.class_id=a.class_id AND r.subject_id=a.subject_id WHERE a.class_id=? AND a.is_active=1 AND r.subject_id IS NULL",
                [$classId])->fetchColumn();
            $total = self::query($db, 'SELECT COUNT(*) FROM grade_subject_rules WHERE class_id=?', [$classId])->fetchColumn();
            if ($complete && ((int) $remaining > 0 || (int) $total === 0)) throw new HttpException(422, 'GRADE_SCOPE_INCOMPLETE');
            self::query($db, 'INSERT INTO grade_curriculum_scope(class_id,complete) VALUES (?,?)
                ON DUPLICATE KEY UPDATE complete=VALUES(complete)', [$classId, (int) $complete]);
            $after = self::configSnapshot($db, $classId);
            $oldConfig = ['complete' => $before['complete'], 'rules' => $before['rules']];
            $newConfig = ['complete' => $after['complete'], 'rules' => $after['rules']];
            if ($oldConfig !== $newConfig) {
                self::query($db, 'INSERT INTO grade_config_versions(class_id,version) VALUES (?,1)
                    ON DUPLICATE KEY UPDATE version=version+1', [$classId]);
                self::query($db, 'INSERT INTO grade_config_history(class_id,actor_user_id,old_config,new_config) VALUES (?,?,?,?)',
                    [$classId, $user['id'], json_encode($oldConfig, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                        json_encode($newConfig, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)]);
                $after['version']++;
            }
            $canViewAudit = self::has(self::permissions($db, $user), 'GRADES_AUDIT');
            $db->commit();
            return $after + ['can_view_audit' => $canViewAudit];
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    private static function has(array $permissions, string $code): bool
    {
        return in_array($code, $permissions, true);
    }

    private static function contexts(PDO $db, array $user, string $today, array $filter = []): array
    {
        $where = [];
        $params = [$user['id'], $today];
        foreach ($filter as $column => $value) {
            $where[] = match ($column) {
                'semester_id' => 'sem.id=?',
                'class_id' => 'c.id=?',
                'subject_id' => 'sub.id=?',
            };
            $params[] = $value;
        }
        $sources = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        return self::query($db, "SELECT book.id,book.version,COALESCE(book.status,'draft') AS status,
            y.id AS academic_year_id,COALESCE(yd.name,y.code) AS year_name,sem.id AS semester_id,
            sem.number AS semester_number,sd.name AS semester_name,sem.starts_on,sem.ends_on,
            c.id AS class_id,c.code AS class_name,c.grade,sub.id AS subject_id,sub.name AS subject_name,
            EXISTS(SELECT 1 FROM grade_workflows gw WHERE gw.class_id=c.id AND gw.semester_id=sem.id
                AND gw.status IN ('pending','approved','published')) AS workflow_locked,
            (c.is_active=1 AND sub.is_active=1 AND COALESCE(sd.status,'active')='active'
                AND COALESCE(yd.status,'active')='active') AS resources_active,
            (SELECT MAX(h.starts_on) FROM homeroom_assignments h JOIN teachers ht ON ht.id=h.teacher_id
                LEFT JOIN teacher_details hd ON hd.teacher_id=ht.id
                WHERE ht.user_id=ctx.user_id AND ht.is_active=1 AND COALESCE(hd.status,'active')='active'
                AND h.class_id=c.id AND h.starts_on<=ctx.today AND (h.ends_on IS NULL OR h.ends_on>=ctx.today)) AS homeroom_start,
            COALESCE(ad.starts_on,sem.starts_on) AS own_start,COALESCE(ad.ends_on,sem.ends_on) AS own_end,
            (own.id IS NOT NULL AND ctx.today BETWEEN COALESCE(ad.starts_on,sem.starts_on) AND COALESCE(ad.ends_on,sem.ends_on)
                AND ctx.today BETWEEN sem.starts_on AND sem.ends_on) AS own_current,
            COALESCE(counts.recorded,0) AS recorded,COALESCE(counts.graded_students,0) AS graded_students,
            (SELECT COUNT(*) FROM grade_comments gc WHERE gc.grade_book_id=book.id AND gc.comment_text IS NOT NULL) AS commented_students,
            COALESCE(gr.mode,'unconfigured') AS assessment_mode
            FROM (SELECT class_id,semester_id,subject_id FROM teaching_assignments
                UNION SELECT class_id,semester_id,subject_id FROM grade_books) src
            JOIN classes c ON c.id=src.class_id
            JOIN academic_years y ON y.id=c.academic_year_id
            JOIN semesters sem ON sem.id=src.semester_id AND sem.academic_year_id=y.id
            JOIN subjects sub ON sub.id=src.subject_id
            CROSS JOIN (SELECT ? AS user_id,? AS today) ctx
            LEFT JOIN academic_year_details yd ON yd.academic_year_id=y.id
            LEFT JOIN semester_details sd ON sd.semester_id=sem.id
            LEFT JOIN teachers t ON t.user_id=ctx.user_id AND t.is_active=1
                AND NOT EXISTS (SELECT 1 FROM teacher_details td WHERE td.teacher_id=t.id AND td.status<>'active')
            LEFT JOIN teaching_assignments own ON own.class_id=c.id AND own.semester_id=sem.id
                AND own.subject_id=sub.id AND own.teacher_id=t.id AND own.is_active=1
            LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=own.id
            LEFT JOIN grade_books book ON book.class_id=c.id AND book.semester_id=sem.id AND book.subject_id=sub.id
            LEFT JOIN grade_subject_rules gr ON gr.class_id=c.id AND gr.subject_id=sub.id
            LEFT JOIN (SELECT i.grade_book_id,COUNT(v.score) AS recorded,
                COUNT(DISTINCT IF(v.score IS NOT NULL,v.student_id,NULL)) AS graded_students
                FROM grade_items i JOIN grade_values v ON v.grade_item_id=i.id GROUP BY i.grade_book_id) counts
                ON counts.grade_book_id=book.id
            $sources ORDER BY sem.starts_on DESC,c.code,sub.name,sub.id", $params)->fetchAll(PDO::FETCH_ASSOC);
    }

    private static function access(array $row, array $permissions, ?string $asOf = null): array
    {
        $own = $row['own_current'] && self::has($permissions, 'GRADES_OWN');
        $homeroom = $row['homeroom_start'] && self::has($permissions, 'GRADES_HOMEROOM')
            && ($asOf === null ? $row['homeroom_start'] <= $row['ends_on'] : $row['homeroom_start'] <= $asOf);
        $correct = self::has($permissions, 'GRADES_CORRECT');
        $detail = $own || $homeroom || $correct || self::has($permissions, 'GRADES_READ');
        return ['detail' => $detail, 'visible' => $detail || self::has($permissions, 'GRADES_SUMMARY'),
            'can_edit' => $correct || $own, 'correct' => $correct];
    }

    private static function contextView(array $row, array $access): array
    {
        $fields = ['id', 'academic_year_id', 'year_name', 'semester_id', 'semester_number', 'semester_name',
            'starts_on', 'ends_on', 'class_id', 'class_name', 'grade', 'subject_id', 'subject_name',
            'version', 'status', 'recorded', 'graded_students', 'commented_students'];
        $item = array_intersect_key($row, array_flip($fields));
        foreach (['academic_year_id','semester_id','semester_number','class_id','grade','subject_id','version','recorded','graded_students','commented_students'] as $key) {
            $item[$key] = (int) $item[$key];
        }
        $item['id'] = $item['id'] === null ? null : (int) $item['id'];
        $item['can_view_roster'] = $access['detail'];
        return $item;
    }

    public static function listing(array $user, array $filters): array
    {
        if (array_diff(array_keys($filters), ['semester_id'])) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        if (isset($filters['semester_id'])) $filters['semester_id'] = self::positive($filters['semester_id']);
        $db = Connection::open();
        $permissions = self::permissions($db, $user);
        $today = self::today();
        $items = [];
        foreach (self::contexts($db, $user, $today, $filters) as $row) {
            $access = self::access($row, $permissions);
            if ($access['visible']) $items[] = self::contextView($row, $access);
        }
        return ['items' => $items, 'summary_only' => !array_intersect($permissions, ['GRADES_READ', 'GRADES_OWN', 'GRADES_HOMEROOM', 'GRADES_CORRECT'])];
    }

    private static function context(PDO $db, array $user, array $key, array $permissions, string $today, ?string $asOf): array
    {
        $criteria = array_combine(['semester_id', 'class_id', 'subject_id'], $key);
        $row = self::contexts($db, $user, $today, $criteria)[0] ?? null;
        if (!$row || !self::access($row, $permissions)['visible']) {
            throw new HttpException(404, 'NOT_FOUND');
        }
        $asOf ??= max($row['starts_on'], min($today, $row['ends_on']));
        if ($asOf < $row['starts_on'] || $asOf > $row['ends_on']) {
            throw new HttpException(422, 'GRADEBOOK_DATE');
        }
        $access = self::access($row, $permissions, $asOf);
        if (!$access['visible']) {
            throw new HttpException(404, 'NOT_FOUND');
        }
        $access['can_edit'] = $access['can_edit'] && $row['status'] === 'draft' && $row['resources_active']
            && $asOf <= $today && ($access['correct'] || ($asOf >= $row['own_start'] && $asOf <= $row['own_end']));
        return [$row, $access, $asOf];
    }

    private static function roster(PDO $db, array $row, string $asOf): array
    {
        $enrolled = self::query($db, "SELECT s.id,s.code,s.full_name,s.is_active,MAX(ce.id) AS enrollment_id
            FROM class_enrollments ce JOIN students s ON s.id=ce.student_id
            WHERE ce.class_id=? AND ce.status<>'cancelled' AND ce.starts_on<=?
                AND (ce.ends_on IS NULL OR ce.ends_on>=?)
            GROUP BY s.id,s.code,s.full_name,s.is_active", [$row['class_id'], $asOf, $asOf])->fetchAll(PDO::FETCH_ASSOC);
        $students = array_column($enrolled, null, 'id');
        if ($row['id'] === null) return $students;
        $values = self::query($db, "SELECT s.id,s.code,s.full_name,gi.category,gi.sequence_number,v.score,v.assessed_on,
            (ce.status<>'cancelled' AND v.assessed_on>=ce.starts_on AND (ce.ends_on IS NULL OR v.assessed_on<=ce.ends_on)) AS valid_placement
            FROM grade_items gi JOIN grade_values v ON v.grade_item_id=gi.id JOIN students s ON s.id=v.student_id
            JOIN class_enrollments ce ON ce.id=v.enrollment_id WHERE gi.grade_book_id=?",
            [$row['id']])->fetchAll(PDO::FETCH_ASSOC);
        foreach ($values as $value) {
            $id = $value['id'];
            if ($value['assessed_on'] > $asOf && !isset($students[$id])) continue;
            $students[$id] ??= ['id' => $id, 'code' => $value['code'], 'full_name' => $value['full_name'], 'enrollment_id' => null, 'is_active' => false];
            $column = $value['category'] . '-' . $value['sequence_number'];
            $students[$id]['cells'][$column] = $value;
        }
        $comments = self::query($db, "SELECT s.id,s.code,s.full_name,gc.comment_text,gc.assessed_on,
            (ce.status<>'cancelled' AND gc.assessed_on>=ce.starts_on AND (ce.ends_on IS NULL OR gc.assessed_on<=ce.ends_on)) AS valid_placement
            FROM grade_comments gc JOIN students s ON s.id=gc.student_id
            JOIN class_enrollments ce ON ce.id=gc.enrollment_id WHERE gc.grade_book_id=?", [$row['id']]);
        foreach ($comments as $comment) {
            $id = $comment['id'];
            if ($comment['assessed_on'] > $asOf && !isset($students[$id])) continue;
            $students[$id] ??= ['id' => $id, 'code' => $comment['code'], 'full_name' => $comment['full_name'], 'enrollment_id' => null, 'is_active' => false];
            $students[$id]['comment'] = $comment;
        }
        $qualitative = self::query($db, "SELECT s.id,s.code,s.full_name,v.category,v.sequence_number,v.result,v.assessed_on,
            (ce.status<>'cancelled' AND v.assessed_on>=ce.starts_on AND (ce.ends_on IS NULL OR v.assessed_on<=ce.ends_on)) AS valid_placement
            FROM grade_qualitative_values v JOIN students s ON s.id=v.student_id
            JOIN class_enrollments ce ON ce.id=v.enrollment_id WHERE v.grade_book_id=?", [$row['id']]);
        foreach ($qualitative as $cell) {
            $id = $cell['id'];
            if ($cell['assessed_on'] > $asOf && !isset($students[$id])) continue;
            $students[$id] ??= ['id' => $id, 'code' => $cell['code'], 'full_name' => $cell['full_name'], 'enrollment_id' => null, 'is_active' => false];
            $slot = $cell['category'] . '-' . $cell['sequence_number'];
            $students[$id]['qualitative'][$slot] = $cell;
        }
        return $students;
    }

    private static function cellEditable(array $book, array $access, array $student, ?array $cell, string $asOf): bool
    {
        if (!$access['can_edit'] || !$student['enrollment_id'] || !$student['is_active']) return false;
        if ($cell === null) return true;
        $day = $cell['assessed_on'];
        return $cell['valid_placement'] && $day >= $book['starts_on'] && $day <= $asOf
            && ($access['correct'] || ($day >= $book['own_start'] && $day <= $book['own_end']));
    }

    private static function snapshot(array $row, array $access, string $asOf, array $roster, array $permissions): array
    {
        $workflowLocked = (bool) $row['workflow_locked'];
        if ($workflowLocked) $access['can_edit'] = false;
        $result = ['book' => self::contextView($row, $access), 'as_of' => $asOf, 'can_edit' => $access['can_edit'],
            'workflow_locked' => $workflowLocked,
            'mode' => $row['assessment_mode'],
            'can_view_audit' => $access['detail'] && self::has($permissions, 'GRADES_AUDIT'),
            'slots' => [], 'students' => [], 'roster_count' => null];
        if (!$access['detail']) return $result;
        $result['roster_count'] = 0;
        foreach (self::SLOTS as $code => [$category, $sequence]) {
            $result['slots'][] = ['code' => $code, 'category' => $category, 'sequence' => $sequence];
        }
        uasort($roster, static fn(array $a, array $b): int => strnatcasecmp($a['full_name'], $b['full_name']) ?: $a['id'] <=> $b['id']);
        foreach ($roster as $student) {
            $cells = [];
            foreach (self::SLOTS as $code => $_) {
                $cell = $student['cells'][$code] ?? null;
                $visible = $cell !== null && $cell['assessed_on'] <= $asOf;
                $cells[$code] = ['score' => $visible ? $cell['score'] : null,
                    'assessed_on' => $visible ? $cell['assessed_on'] : null,
                    'editable' => self::cellEditable($row, $access, $student, $cell, $asOf),
                    'after_date' => $cell !== null && !$visible];
            }
            $enrolled = $student['enrollment_id'] !== null;
            $result['roster_count'] += (int) $enrolled;
            $comment = $student['comment'] ?? null;
            $visible = $comment !== null && $comment['assessed_on'] <= $asOf;
            $qualitative = [];
            foreach (self::QUALITATIVE_SLOTS as $slot) {
                $cell = $student['qualitative'][$slot] ?? null;
                $cellVisible = $cell !== null && $cell['assessed_on'] <= $asOf;
                $qualitative[$slot] = ['result' => $cellVisible ? $cell['result'] : null,
                    'assessed_on' => $cellVisible ? $cell['assessed_on'] : null,
                    'editable' => $row['assessment_mode'] === 'qualitative' && self::cellEditable($row, $access, $student, $cell, $asOf),
                    'after_date' => $cell !== null && !$cellVisible];
            }
            $result['students'][] = ['id' => (int) $student['id'], 'code' => $student['code'], 'full_name' => $student['full_name'],
                'enrolled' => $enrolled, 'cells' => $cells, 'qualitative_cells' => $qualitative, 'comment' => [
                    'text' => $visible ? $comment['comment_text'] : null,
                    'assessed_on' => $visible ? $comment['assessed_on'] : null,
                    'editable' => self::cellEditable($row, $access, $student, $comment, $asOf),
                    'after_date' => $comment !== null && !$visible,
                ]];
        }
        return $result;
    }

    public static function detail(array $user, array $key, array $input): array
    {
        if (array_diff(array_keys($input), ['as_of'])) throw new HttpException(422, 'VALIDATION_ERROR');
        $day = isset($input['as_of']) ? self::date($input['as_of']) : null;
        $db = Connection::open();
        $db->beginTransaction();
        try {
            $permissions = self::permissions($db, $user);
            [$row, $access, $asOf] = self::context($db, $user, $key, $permissions, self::today(), $day);
            $result = self::snapshot($row, $access, $asOf, $access['detail'] ? self::roster($db, $row, $asOf) : [], $permissions);
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    private static function summarySubject(PDO $db, array $row, array $rule, int $studentId, string $asOf, bool $schoolWide): array
    {
        $mode = $rule['mode'];
        $terms = self::query($db, 'SELECT id,number,starts_on FROM semesters WHERE academic_year_id=? AND number IN (1,2)',
            [$row['academic_year_id']])->fetchAll(PDO::FETCH_ASSOC);
        $byNumber = [];
        foreach ($terms as $term) $byNumber[(int) $term['number']] = $term;
        $results = [];
        foreach ([1, 2] as $number) {
            $term = $byNumber[$number] ?? null;
            $values = [];
            $conflict = false;
            if ($term && $term['starts_on'] <= $asOf) {
                if ($schoolWide) {
                    $sourceRules = self::query($db, "SELECT DISTINCT b.class_id,r.mode,r.annual_periods
                        FROM grade_books b JOIN classes c ON c.id=b.class_id
                        LEFT JOIN grade_subject_rules r ON r.class_id=b.class_id AND r.subject_id=b.subject_id
                        WHERE c.academic_year_id=? AND b.subject_id=? AND b.semester_id=? AND b.class_id<>?
                        AND (
                            EXISTS (SELECT 1 FROM grade_items i JOIN grade_values v ON v.grade_item_id=i.id
                                JOIN class_enrollments ce ON ce.id=v.enrollment_id AND ce.class_id=b.class_id AND ce.student_id=v.student_id
                                WHERE i.grade_book_id=b.id AND v.student_id=? AND v.score IS NOT NULL AND v.assessed_on<=?
                                AND ce.status<>'cancelled' AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31'))
                            OR EXISTS (SELECT 1 FROM grade_qualitative_values v JOIN class_enrollments ce
                                ON ce.id=v.enrollment_id AND ce.class_id=b.class_id AND ce.student_id=v.student_id
                                WHERE v.grade_book_id=b.id AND v.student_id=? AND v.result IS NOT NULL AND v.assessed_on<=?
                                AND ce.status<>'cancelled' AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31'))
                        )", [$row['academic_year_id'], $rule['subject_id'], $term['id'], $row['class_id'],
                            $studentId, $asOf, $studentId, $asOf])->fetchAll(PDO::FETCH_ASSOC);
                    foreach ($sourceRules as $sourceRule) {
                        if ($sourceRule['mode'] !== $mode || ($mode === 'numeric'
                            && (int) $sourceRule['annual_periods'] !== (int) $rule['annual_periods'])) {
                            $conflict = true;
                            break;
                        }
                    }
                    if ($conflict) {
                        $results[$number] = ['status' => 'incomplete', 'value' => null, 'missing' => ['transfer_rule_conflict'],
                            'formula' => null, 'warnings' => [], 'components' => []];
                        continue;
                    }
                }
                $sql = $mode === 'numeric'
                    ? "SELECT CONCAT(i.category,'-',i.sequence_number) AS slot,v.score AS value FROM grade_items i
                        JOIN grade_values v ON v.grade_item_id=i.id JOIN grade_books b ON b.id=i.grade_book_id
                        JOIN classes c ON c.id=b.class_id JOIN class_enrollments ce ON ce.id=v.enrollment_id
                        AND ce.student_id=v.student_id AND ce.class_id=b.class_id WHERE c.academic_year_id=? AND b.subject_id=?
                        AND b.semester_id=? AND v.student_id=? AND ce.status<>'cancelled'
                        AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31') AND v.assessed_on<=? AND v.score IS NOT NULL"
                    : "SELECT CONCAT(v.category,'-',v.sequence_number) AS slot,v.result AS value
                        FROM grade_qualitative_values v JOIN grade_books b ON b.id=v.grade_book_id JOIN classes c ON c.id=b.class_id
                        JOIN class_enrollments ce ON ce.id=v.enrollment_id AND ce.student_id=v.student_id AND ce.class_id=b.class_id
                        WHERE c.academic_year_id=? AND b.subject_id=? AND b.semester_id=? AND v.student_id=?
                        AND ce.status<>'cancelled' AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31')
                        AND v.assessed_on<=? AND v.result IS NOT NULL";
                // Teachers can only inspect source cells within the class they may access.
                // If a transfer contributes scores outside that scope, return incomplete
                // rather than exposing those scores or silently calculating a partial result.
                $params = [$row['academic_year_id'], $rule['subject_id'], $term['id'], $studentId, $asOf];
                if (!$schoolWide) {
                    $hidden = self::query($db, 'SELECT COUNT(*) FROM (' . $sql . ' AND b.class_id<>?) hidden_values',
                        [...$params, $row['class_id']])->fetchColumn();
                    if ($hidden) {
                        $results[$number] = ['status' => 'incomplete', 'value' => null, 'missing' => ['transfer_scope'],
                            'formula' => null, 'warnings' => [], 'components' => []];
                        continue;
                    }
                    $sql .= ' AND b.class_id=?';
                    $params[] = $row['class_id'];
                }
                $items = self::query($db, $sql, $params);
                foreach ($items as $item) {
                    if (array_key_exists($item['slot'], $values)) $conflict = true;
                    $values[$item['slot']] = $item['value'];
                }
            }
            ksort($values);
            $results[$number] = $conflict
                ? ['status' => 'incomplete', 'value' => null, 'missing' => ['transfer_conflict'], 'formula' => null, 'warnings' => []]
                : GradeCalculations::term($mode, $rule['annual_periods'] === null ? null : (int) $rule['annual_periods'], $values);
            $results[$number]['components'] = $values;
        }
        $current = $results[(int) $row['semester_number']] ?? ['status' => 'incomplete', 'value' => null, 'missing' => ['semester'], 'formula' => null, 'warnings' => [], 'components' => []];
        return ['mode' => $mode, 'semester' => $current,
            'annual' => GradeCalculations::annual($mode, $results[1], $results[2])];
    }

    public static function summary(array $user, array $key, array $input): array
    {
        if (array_diff(array_keys($input), ['as_of'])) throw new HttpException(422, 'VALIDATION_ERROR');
        $day = isset($input['as_of']) ? self::date($input['as_of']) : null;
        $db = Connection::open();
        $db->beginTransaction();
        try {
            $permissions = self::permissions($db, $user);
            [$row, $access, $asOf] = self::context($db, $user, $key, $permissions, self::today(), $day);
            $roster = self::roster($db, $row, $asOf);
            $view = self::snapshot($row, $access, $asOf, $roster, $permissions);
            $rules = self::query($db, 'SELECT r.class_id,r.subject_id,r.mode,r.annual_periods,s.name AS subject_name
                FROM grade_subject_rules r JOIN subjects s ON s.id=r.subject_id WHERE r.class_id=?',
                [$row['class_id']])->fetchAll(PDO::FETCH_ASSOC);
            $rulesBySubject = array_column($rules, null, 'subject_id');
            $rule = $rulesBySubject[$row['subject_id']] ?? null;
            $mode = $rule['mode'] ?? 'unconfigured';
            $required = $mode === 'numeric' ? GradeCalculations::requiredRegular($rule['annual_periods'] === null ? null : (int) $rule['annual_periods']) : ($mode === 'qualitative' ? 2 : null);
            $scope = (bool) self::query($db, 'SELECT complete FROM grade_curriculum_scope WHERE class_id=?', [$row['class_id']])->fetchColumn();
            $assignedSubjects = self::query($db, 'SELECT DISTINCT subject_id FROM teaching_assignments WHERE class_id=? AND is_active=1',
                [$row['class_id']])->fetchAll(PDO::FETCH_COLUMN);
            $scope = $scope && !array_diff($assignedSubjects, array_keys($rulesBySubject));
            $schoolWide = !$access['detail'] || self::has($permissions, 'GRADES_READ') || self::has($permissions, 'GRADES_CORRECT');
            $canLearning = !$access['detail'] || self::has($permissions, 'GRADES_READ') || self::has($permissions, 'GRADES_CORRECT')
                || ($row['homeroom_start'] && self::has($permissions, 'GRADES_HOMEROOM') && $row['homeroom_start'] <= $asOf);
            $details = [];
            $emptyLevels = ['excellent' => 0, 'good' => 0, 'pass' => 0, 'fail' => 0];
            $stats = ['total' => 0, 'complete' => 0, 'incomplete' => 0, 'levels' => $emptyLevels,
                'learning_incomplete' => 0, 'annual_levels' => $emptyLevels, 'annual_learning_incomplete' => 0];
            $students = $access['detail'] ? $view['students'] : array_map(static fn(array $s): array => [
                'id' => (int) $s['id'], 'enrolled' => $s['enrollment_id'] !== null,
            ], $roster);
            foreach ($students as $student) {
                if ($student['enrolled']) $stats['total']++;
                $result = $rule ? self::summarySubject($db, $row, $rule, $student['id'], $asOf, $schoolWide)
                    : ['semester' => ['status' => 'unconfigured', 'value' => null, 'missing' => ['subject_rule'], 'formula' => null, 'warnings' => [], 'components' => []],
                        'annual' => ['status' => 'unconfigured', 'value' => null, 'missing' => ['subject_rule'], 'formula' => null, 'warnings' => []]];
                if ($student['enrolled']) $stats[$result['semester']['status'] === 'complete' ? 'complete' : 'incomplete']++;
                $learning = null;
                $annualLearning = null;
                if ($canLearning) {
                    $subjects = [];
                    $annualSubjects = [];
                    $missingSubjects = [];
                    $annualMissingSubjects = [];
                    foreach ($rules as $other) {
                        $subject = (int) $other['subject_id'] === (int) $row['subject_id'] ? $result : self::summarySubject($db, $row, $other, $student['id'], $asOf, $schoolWide);
                        $subjects[] = ['mode' => $other['mode']] + $subject['semester'];
                        $annualSubjects[] = ['mode' => $other['mode']] + $subject['annual'];
                        if ($subject['semester']['status'] !== 'complete') $missingSubjects[] = [
                            'subject_id' => (int) $other['subject_id'], 'subject_name' => $other['subject_name'], 'missing' => $subject['semester']['missing']];
                        if ($subject['annual']['status'] !== 'complete') $annualMissingSubjects[] = [
                            'subject_id' => (int) $other['subject_id'], 'subject_name' => $other['subject_name'], 'missing' => $subject['annual']['missing']];
                    }
                    $learning = GradeCalculations::learning($subjects, $scope);
                    $annualLearning = GradeCalculations::learning($annualSubjects, $scope);
                    $learning['missing_subjects'] = $missingSubjects;
                    $annualLearning['missing_subjects'] = $annualMissingSubjects;
                    if ($student['enrolled']) {
                        if ($learning['status'] === 'complete') $stats['levels'][$learning['level']]++;
                        else $stats['learning_incomplete']++;
                        if ($annualLearning['status'] === 'complete') $stats['annual_levels'][$annualLearning['level']]++;
                        else $stats['annual_learning_incomplete']++;
                    }
                }
                if ($access['detail']) {
                    $details[] = ['id' => $student['id'], 'code' => $student['code'], 'full_name' => $student['full_name'],
                        'enrolled' => $student['enrolled'], 'cells' => $student['cells'], 'semester' => $result['semester'],
                        'annual' => $result['annual'], 'learning' => $learning, 'annual_learning' => $annualLearning];
                }
            }
            $answer = ['book' => self::contextView($row, $access), 'as_of' => $asOf, 'mode' => $mode,
                'required_regular' => $required, 'students' => $details, 'statistics' => $stats, 'ranking' => ['status' => 'unconfigured']];
            $db->commit();
            return $answer;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    /**
     * Calculate a class/semester snapshot while the caller owns the operation lock.
     * Unlike the subject screen, only subjects belonging to this semester are
     * required. Results and calculation inputs come from the Day 18 implementation.
     */
    public static function workflowPreflight(PDO $db, array $scope, ?int $workflowId, ?string $onDate = null): array
    {
        $asOf = $onDate ?? min(self::today(), $scope['ends_on']);
        if ($asOf < $scope['starts_on'] || $asOf > $scope['ends_on']) throw new HttpException(422, 'GRADE_WORKFLOW_DATE');
        $students = self::query($db, "SELECT DISTINCT s.id,s.code,s.full_name
            FROM class_enrollments ce JOIN students s ON s.id=ce.student_id
            WHERE ce.class_id=? AND ce.status<>'cancelled' AND ce.starts_on<=?
              AND (ce.ends_on IS NULL OR ce.ends_on>=?)
            ORDER BY s.full_name,s.id", [$scope['class_id'], $asOf, $asOf])->fetchAll(PDO::FETCH_ASSOC);
        $subjects = self::query($db, "SELECT DISTINCT src.subject_id,s.name AS subject_name,r.mode,r.annual_periods
            FROM (SELECT subject_id FROM teaching_assignments WHERE class_id=? AND semester_id=? AND is_active=1
                UNION SELECT subject_id FROM grade_books WHERE class_id=? AND semester_id=?) src
            JOIN subjects s ON s.id=src.subject_id
            LEFT JOIN grade_subject_rules r ON r.class_id=? AND r.subject_id=src.subject_id
            ORDER BY s.name,s.id", [$scope['class_id'], $scope['semester_id'], $scope['class_id'],
                $scope['semester_id'], $scope['class_id']])->fetchAll(PDO::FETCH_ASSOC);
        $completeScope = (bool) self::query($db, 'SELECT complete FROM grade_curriculum_scope WHERE class_id=?',
            [$scope['class_id']])->fetchColumn();
        $unassignedRules = self::query($db, "SELECT r.subject_id,s.name FROM grade_subject_rules r
            JOIN subjects s ON s.id=r.subject_id
            WHERE r.class_id=? AND NOT EXISTS
                (SELECT 1 FROM teaching_assignments a WHERE a.class_id=r.class_id AND a.subject_id=r.subject_id AND a.is_active=1)
              AND NOT EXISTS (SELECT 1 FROM grade_books b WHERE b.class_id=r.class_id AND b.subject_id=r.subject_id)
            ORDER BY s.name,s.id", [$scope['class_id']])->fetchAll(PDO::FETCH_ASSOC);
        $plans = $workflowId ? self::query($db, 'SELECT student_id,assessment FROM grade_individual_plan_checks WHERE workflow_id=?',
            [$workflowId])->fetchAll(PDO::FETCH_KEY_PAIR) : [];
        $row = [
            'academic_year_id' => $scope['academic_year_id'], 'class_id' => $scope['class_id'],
            'semester_id' => $scope['semester_id'], 'semester_number' => $scope['semester_number'],
        ];
        $bookVersions = self::query($db, "SELECT subject_id,id,version,status FROM grade_books
            WHERE class_id=? AND semester_id=? ORDER BY subject_id", [$scope['class_id'], $scope['semester_id']])->fetchAll(PDO::FETCH_ASSOC);
        $configVersion = self::query($db, 'SELECT version FROM grade_config_versions WHERE class_id=?',
            [$scope['class_id']])->fetchColumn();
        $globalIssues = [];
        if (!$students) $globalIssues[] = 'empty_roster';
        if (!$subjects) $globalIssues[] = 'empty_subjects';
        if (!$completeScope || $unassignedRules) $globalIssues[] = 'curriculum_unconfigured';
        $details = $issues = $warnings = [];
        $ready = 0;
        foreach ($students as $student) {
            $id = (int) $student['id'];
            $plan = $plans[$id] ?? 'unknown';
            $studentIssues = [];
            $calculated = [];
            if ($plan === 'individual') {
                $studentIssues[] = ['student_id' => $id, 'student_name' => $student['full_name'], 'subject_id' => null,
                    'subject_name' => null, 'missing' => ['individual_plan_required']];
            } elseif ($plan === 'unknown') {
                $warnings[] = ['student_id' => $id, 'student_name' => $student['full_name'], 'code' => 'individual_plan_unreviewed'];
            }
            foreach ($subjects as $subject) {
                $subjectId = (int) $subject['subject_id'];
                if ($subject['mode'] === null) {
                    $result = ['status' => 'unconfigured', 'value' => null, 'missing' => ['subject_rule'],
                        'formula' => null, 'warnings' => [], 'components' => []];
                } else {
                    $result = self::summarySubject($db, $row, $subject, $id, $asOf, true)['semester'];
                }
                $sourceEntries = [];
                if ($subject['mode'] === 'numeric') {
                    $sourceEntries = self::query($db, "SELECT b.id AS book_id,b.class_id,b.version AS book_version,
                        i.id AS item_id,i.category,i.sequence_number,v.enrollment_id,v.assessed_on,v.score AS value,
                        r.mode AS source_mode,r.annual_periods AS source_annual_periods
                        FROM grade_items i JOIN grade_values v ON v.grade_item_id=i.id
                        JOIN grade_books b ON b.id=i.grade_book_id JOIN classes c ON c.id=b.class_id
                        JOIN class_enrollments ce ON ce.id=v.enrollment_id AND ce.class_id=b.class_id AND ce.student_id=v.student_id
                        LEFT JOIN grade_subject_rules r ON r.class_id=b.class_id AND r.subject_id=b.subject_id
                        WHERE c.academic_year_id=? AND b.semester_id=? AND b.subject_id=? AND v.student_id=?
                          AND ce.status<>'cancelled' AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31')
                          AND v.assessed_on<=? AND v.score IS NOT NULL
                        ORDER BY b.class_id,b.id,i.category,i.sequence_number",
                        [$scope['academic_year_id'],$scope['semester_id'],$subjectId,$id,$asOf])->fetchAll(PDO::FETCH_ASSOC);
                } elseif ($subject['mode'] === 'qualitative') {
                    $sourceEntries = self::query($db, "SELECT b.id AS book_id,b.class_id,b.version AS book_version,
                        v.category,v.sequence_number,v.enrollment_id,v.assessed_on,v.result AS value,
                        r.mode AS source_mode,r.annual_periods AS source_annual_periods
                        FROM grade_qualitative_values v JOIN grade_books b ON b.id=v.grade_book_id
                        JOIN classes c ON c.id=b.class_id
                        JOIN class_enrollments ce ON ce.id=v.enrollment_id AND ce.class_id=b.class_id AND ce.student_id=v.student_id
                        LEFT JOIN grade_subject_rules r ON r.class_id=b.class_id AND r.subject_id=b.subject_id
                        WHERE c.academic_year_id=? AND b.semester_id=? AND b.subject_id=? AND v.student_id=?
                          AND ce.status<>'cancelled' AND v.assessed_on BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31')
                          AND v.assessed_on<=? AND v.result IS NOT NULL
                        ORDER BY b.class_id,b.id,v.category,v.sequence_number",
                        [$scope['academic_year_id'],$scope['semester_id'],$subjectId,$id,$asOf])->fetchAll(PDO::FETCH_ASSOC);
                }
                $comment = self::query($db, "SELECT gc.comment_text FROM grade_comments gc
                    JOIN grade_books b ON b.id=gc.grade_book_id WHERE b.class_id=? AND b.semester_id=?
                    AND b.subject_id=? AND gc.student_id=? AND gc.assessed_on<=?",
                    [$scope['class_id'], $scope['semester_id'], $subjectId, $id, $asOf])->fetchColumn();
                $calculated[] = ['subject_id' => $subjectId, 'subject_name' => $subject['subject_name'],
                    'mode' => $subject['mode'], 'annual_periods' => $subject['annual_periods'] === null ? null : (int) $subject['annual_periods'],
                    'result' => $result, 'source_entries' => $sourceEntries, 'comment' => $comment === false ? null : $comment];
                if ($result['status'] !== 'complete') {
                    $studentIssues[] = ['student_id' => $id, 'student_name' => $student['full_name'],
                        'subject_id' => $subjectId, 'subject_name' => $subject['subject_name'], 'missing' => $result['missing']];
                }
                foreach ($result['warnings'] as $warning) {
                    $warnings[] = ['student_id' => $id, 'student_name' => $student['full_name'], 'subject_id' => $subjectId,
                        'subject_name' => $subject['subject_name'], 'code' => $warning];
                }
            }
            foreach ($globalIssues as $global) {
                $studentIssues[] = ['student_id' => $id, 'student_name' => $student['full_name'],
                    'subject_id' => null, 'subject_name' => null, 'missing' => [$global]];
            }
            $learning = GradeCalculations::learning(array_map(static fn(array $entry): array =>
                ['mode' => $entry['mode']] + $entry['result'], $calculated), !$globalIssues);
            if (!$studentIssues) $ready++;
            array_push($issues, ...$studentIssues);
            $details[] = ['student_id' => $id, 'student_name' => $student['full_name'], 'student_code' => $student['code'],
                'plan' => $plan, 'subjects' => $calculated, 'learning' => $learning, 'issues' => $studentIssues];
        }
        return ['as_of' => $asOf, 'total' => count($students), 'ready' => $ready, 'incomplete' => count($students) - $ready,
            'issues' => $issues, 'global_issues' => $globalIssues, 'warnings' => $warnings, 'students' => $details,
            'sources' => ['scope_complete' => $completeScope, 'config_version' => $configVersion === false ? 0 : (int) $configVersion,
                'subjects' => $subjects, 'unassigned_rules' => $unassignedRules, 'books' => $bookVersions]];
    }

    private static function score(mixed $value): ?string
    {
        if ($value === null) return null;
        if (!(is_string($value) || is_int($value) || is_float($value))
            || !preg_match('/^(0|[1-9]|10)(?:\.\d{1,2})?$/D', (string) $value) || (float) $value > 10) {
            throw new HttpException(422, 'GRADE_SCORE');
        }
        return number_format((float) $value, 2, '.', '');
    }

    private static function changes(array $book, array $access, array $roster, string $asOf, array $batch): array
    {
        $errors = $changes = $seen = [];
        foreach ($batch as $index => $entry) {
            $student = is_array($entry) ? ($entry['student_id'] ?? null) : null;
            $slot = is_array($entry) ? ($entry['slot'] ?? null) : null;
            $code = null;
            $score = null;
            if (!is_array($entry) || array_diff(array_keys($entry), ['student_id', 'slot', 'score'])
                || !is_int($student) || $student < 1 || !array_key_exists('score', $entry)) {
                $code = 'GRADE_CELL';
            } elseif (!is_string($slot) || !isset(self::SLOTS[$slot])) {
                $code = 'GRADE_SLOT';
            } elseif (isset($seen[$student][$slot])) {
                $code = 'GRADE_DUPLICATE';
            } elseif (!isset($roster[$student]) || !self::cellEditable($book, $access, $roster[$student], $roster[$student]['cells'][$slot] ?? null, $asOf)) {
                $code = 'GRADE_ROSTER';
            } else {
                try {
                    $score = self::score($entry['score']);
                } catch (HttpException $error) {
                    $code = $error->getMessage();
                }
            }
            if (is_int($student) && is_string($slot)) $seen[$student][$slot] = true;
            if ($code !== null) {
                $errors[] = ['index' => $index, 'student_id' => is_int($student) ? $student : null,
                    'slot' => is_string($slot) && isset(self::SLOTS[$slot]) ? $slot : null, 'code' => $code];
                continue;
            }
            $previous = $roster[$student]['cells'][$slot]['score'] ?? null;
            if ($previous !== $score) {
                $changes[] = [$student, $slot, $score, $previous, $roster[$student]['enrollment_id']];
            }
        }
        return [$changes, $errors];
    }

    private static function commentChanges(array $book, array $access, array $roster, string $asOf, array $batch): array
    {
        $errors = $changes = $seen = [];
        foreach ($batch as $index => $entry) {
            $student = is_array($entry) ? ($entry['student_id'] ?? null) : null;
            $text = is_array($entry) ? ($entry['text'] ?? null) : null;
            $code = null;
            if (!is_array($entry) || array_diff(array_keys($entry), ['student_id', 'text'])
                || !is_int($student) || $student < 1 || !array_key_exists('text', $entry)
                || ($text !== null && (!is_string($text) || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $text)))) {
                $code = 'COMMENT_INVALID';
            } elseif (isset($seen[$student])) {
                $code = 'GRADE_DUPLICATE';
            } elseif (!isset($roster[$student]) || !self::cellEditable($book, $access, $roster[$student], $roster[$student]['comment'] ?? null, $asOf)) {
                $code = 'GRADE_ROSTER';
            } elseif ($text !== null && mb_strlen($text, 'UTF-8') > 1000) {
                $code = 'COMMENT_LENGTH';
            }
            if (is_int($student)) $seen[$student] = true;
            if ($code !== null) {
                $errors[] = ['index' => $index, 'student_id' => is_int($student) ? $student : null, 'code' => $code];
                continue;
            }
            if ($text !== null) {
                $text = trim(str_replace(["\r\n", "\r"], "\n", $text));
                if ($text === '') $text = null;
            }
            $previous = $roster[$student]['comment']['comment_text'] ?? null;
            if ($previous !== $text) $changes[] = [$student, $text, $previous, $roster[$student]['enrollment_id']];
        }
        return [$changes, $errors];
    }

    public static function save(array $user, array $key, array $input): array
    {
        $version = $input['version'] ?? null;
        $batch = array_key_exists('changes', $input) ? $input['changes'] : [];
        $comments = array_key_exists('comments', $input) ? $input['comments'] : [];
        if (array_diff(array_keys($input), ['as_of', 'version', 'changes', 'comments']) || !is_int($version) || $version < 0
            || !is_array($batch) || !array_is_list($batch) || count($batch) > 500
            || !is_array($comments) || !array_is_list($comments) || count($comments) > 100 || (!$batch && !$comments)) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $day = self::date($input['as_of'] ?? null);
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            // Serialize with teaching assignment and placement edits, including the first write of a virtual book.
            if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
                throw new HttpException(503, 'SERVICE_UNAVAILABLE');
            }
            $permissions = self::permissions($db, $user);
            $today = self::today();
            [$row, $access, $asOf] = self::context($db, $user, $key, $permissions, $today, $day);
            if (!$access['detail'] || !array_intersect($permissions, ['GRADES_OWN', 'GRADES_CORRECT'])) {
                throw new HttpException(403, 'FORBIDDEN');
            }
            if ($row['id'] !== null) {
                $locked = self::query($db, 'SELECT status,version FROM grade_books WHERE id=? FOR UPDATE', [$row['id']])->fetch(PDO::FETCH_ASSOC);
                if ($locked['status'] !== 'draft' || (int) $locked['version'] !== $version) {
                    throw new HttpException(409, 'GRADEBOOK_CONFLICT');
                }
            } elseif ($version !== 0) {
                throw new HttpException(409, 'GRADEBOOK_CONFLICT');
            }
            if (!$access['can_edit']) throw new HttpException(403, 'FORBIDDEN');
            GradeWorkflow::ensureEditable($db, (int) $key[1], (int) $key[0]);
            if ($batch && $row['assessment_mode'] === 'qualitative') throw new HttpException(422, 'GRADE_MODE');
            $students = self::roster($db, $row, $asOf);
            [$changes, $cellErrors] = self::changes($row, $access, $students, $asOf, $batch);
            [$commentChanges, $commentErrors] = self::commentChanges($row, $access, $students, $asOf, $comments);
            if ($cellErrors || $commentErrors) {
                throw new HttpException(422, 'GRADE_BATCH_INVALID', ['cells' => $cellErrors, 'comments' => $commentErrors]);
            }
            if ($changes || $commentChanges) {
                $id = $row['id'];
                if ($id === null) {
                    self::query($db, 'INSERT INTO grade_books(semester_id,class_id,subject_id) VALUES (?,?,?)', $key);
                    $id = (int) $db->lastInsertId();
                    foreach (self::SLOTS as [$category, $sequence]) {
                        self::query($db, 'INSERT INTO grade_items(grade_book_id,category,sequence_number) VALUES (?,?,?)', [$id, $category, $sequence]);
                    }
                }
                $ids = self::query($db, "SELECT CONCAT(category,'-',sequence_number),id FROM grade_items WHERE grade_book_id=?",
                    [$id])->fetchAll(PDO::FETCH_KEY_PAIR);
                foreach ($changes as [$student, $slot, $score, $previous, $enrollment]) {
                    $item = $ids[$slot];
                    self::query($db, 'INSERT INTO grade_values(grade_item_id,student_id,enrollment_id,assessed_on,score)
                        VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE score=VALUES(score)', [$item, $student, $enrollment, $asOf, $score]);
                    self::query($db, 'INSERT INTO grade_value_history(grade_item_id,student_id,actor_user_id,old_score,new_score)
                        VALUES (?,?,?,?,?)', [$item, $student, $user['id'], $previous, $score]);
                }
                foreach ($commentChanges as [$student, $text, $previous, $enrollment]) {
                    self::query($db, 'INSERT INTO grade_comments(grade_book_id,student_id,enrollment_id,assessed_on,comment_text)
                        VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE comment_text=VALUES(comment_text)',
                        [$id, $student, $enrollment, $asOf, $text]);
                    self::query($db, 'INSERT INTO grade_comment_history(grade_book_id,student_id,actor_user_id,old_comment,new_comment)
                        VALUES (?,?,?,?,?)', [$id, $student, $user['id'], $previous, $text]);
                }
                self::query($db, 'UPDATE grade_books SET version=version+1 WHERE id=?', [$id]);
                [$row, $access] = self::context($db, $user, $key, $permissions, $today, $asOf);
                $students = self::roster($db, $row, $asOf);
            }
            $result = self::snapshot($row, $access, $asOf, $students, $permissions);
            $result['saved'] = ['cells' => count($changes), 'comments' => count($commentChanges)];
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function saveQualitative(array $user, array $key, array $input): array
    {
        $version = $input['version'] ?? null;
        $batch = $input['changes'] ?? [];
        $comments = $input['comments'] ?? [];
        if (array_diff(array_keys($input), ['as_of', 'version', 'changes', 'comments'])
            || !is_int($version) || $version < 0 || !is_array($batch) || !array_is_list($batch) || count($batch) > 500
            || !is_array($comments) || !array_is_list($comments) || count($comments) > 100 || (!$batch && !$comments)) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $day = self::date($input['as_of'] ?? null);
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
                throw new HttpException(503, 'SERVICE_UNAVAILABLE');
            }
            $permissions = self::permissions($db, $user);
            $today = self::today();
            [$row, $access, $asOf] = self::context($db, $user, $key, $permissions, $today, $day);
            if (!$access['detail'] || !array_intersect($permissions, ['GRADES_OWN', 'GRADES_CORRECT'])) throw new HttpException(403, 'FORBIDDEN');
            if ($row['id'] !== null) {
                $locked = self::query($db, 'SELECT status,version FROM grade_books WHERE id=? FOR UPDATE', [$row['id']])->fetch(PDO::FETCH_ASSOC);
                if ($locked['status'] !== 'draft' || (int) $locked['version'] !== $version) throw new HttpException(409, 'GRADEBOOK_CONFLICT');
            } elseif ($version !== 0) {
                throw new HttpException(409, 'GRADEBOOK_CONFLICT');
            }
            if (!$access['can_edit']) throw new HttpException(403, 'FORBIDDEN');
            GradeWorkflow::ensureEditable($db, (int) $key[1], (int) $key[0]);
            if ($row['assessment_mode'] !== 'qualitative') throw new HttpException(422, 'GRADE_MODE');
            $students = self::roster($db, $row, $asOf);
            $changes = $errors = $seen = [];
            foreach ($batch as $index => $entry) {
                $student = is_array($entry) ? ($entry['student_id'] ?? null) : null;
                $slot = is_array($entry) ? ($entry['slot'] ?? null) : null;
                $result = is_array($entry) ? ($entry['result'] ?? null) : null;
                $code = null;
                if (!is_array($entry) || array_diff(array_keys($entry), ['student_id', 'slot', 'result'])
                    || !is_int($student) || $student < 1 || !array_key_exists('result', $entry)) {
                    $code = 'GRADE_CELL';
                } elseif (!is_string($slot) || !in_array($slot, self::QUALITATIVE_SLOTS, true)) {
                    $code = 'GRADE_SLOT';
                } elseif (isset($seen[$student][$slot])) {
                    $code = 'GRADE_DUPLICATE';
                } elseif (!isset($students[$student])
                    || !self::cellEditable($row, $access, $students[$student], $students[$student]['qualitative'][$slot] ?? null, $asOf)) {
                    $code = 'GRADE_ROSTER';
                } elseif (!in_array($result, [null, 'pass', 'fail'], true)) {
                    $code = 'GRADE_RESULT';
                }
                if (is_int($student) && is_string($slot)) $seen[$student][$slot] = true;
                if ($code !== null) {
                    $errors[] = ['index' => $index, 'student_id' => is_int($student) ? $student : null,
                        'slot' => is_string($slot) && in_array($slot, self::QUALITATIVE_SLOTS, true) ? $slot : null, 'code' => $code];
                    continue;
                }
                $previous = $students[$student]['qualitative'][$slot]['result'] ?? null;
                if ($previous !== $result) $changes[] = [$student, $slot, $result, $previous, $students[$student]['enrollment_id']];
            }
            [$commentChanges, $commentErrors] = self::commentChanges($row, $access, $students, $asOf, $comments);
            if ($errors || $commentErrors) throw new HttpException(422, 'GRADE_BATCH_INVALID', ['cells' => $errors, 'comments' => $commentErrors]);
            if ($changes || $commentChanges) {
                $id = $row['id'];
                if ($id === null) {
                    self::query($db, 'INSERT INTO grade_books(semester_id,class_id,subject_id) VALUES (?,?,?)', $key);
                    $id = (int) $db->lastInsertId();
                    foreach (self::SLOTS as [$category, $sequence]) {
                        self::query($db, 'INSERT INTO grade_items(grade_book_id,category,sequence_number) VALUES (?,?,?)', [$id, $category, $sequence]);
                    }
                }
                foreach ($changes as [$student, $slot, $result, $previous, $enrollment]) {
                    [$category, $sequence] = self::SLOTS[$slot];
                    self::query($db, 'INSERT INTO grade_qualitative_values(grade_book_id,student_id,category,sequence_number,enrollment_id,assessed_on,result)
                        VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE result=VALUES(result)',
                        [$id, $student, $category, $sequence, $enrollment, $asOf, $result]);
                    self::query($db, 'INSERT INTO grade_qualitative_history(grade_book_id,student_id,category,sequence_number,actor_user_id,old_result,new_result)
                        VALUES (?,?,?,?,?,?,?)', [$id, $student, $category, $sequence, $user['id'], $previous, $result]);
                }
                foreach ($commentChanges as [$student, $text, $previous, $enrollment]) {
                    self::query($db, 'INSERT INTO grade_comments(grade_book_id,student_id,enrollment_id,assessed_on,comment_text)
                        VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE comment_text=VALUES(comment_text)', [$id, $student, $enrollment, $asOf, $text]);
                    self::query($db, 'INSERT INTO grade_comment_history(grade_book_id,student_id,actor_user_id,old_comment,new_comment)
                        VALUES (?,?,?,?,?)', [$id, $student, $user['id'], $previous, $text]);
                }
                self::query($db, 'UPDATE grade_books SET version=version+1 WHERE id=?', [$id]);
                [$row, $access] = self::context($db, $user, $key, $permissions, $today, $asOf);
                $students = self::roster($db, $row, $asOf);
            }
            $result = self::snapshot($row, $access, $asOf, $students, $permissions);
            $result['saved'] = ['qualitative' => count($changes), 'comments' => count($commentChanges)];
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function history(array $user, array $key, array $input): array
    {
        $kind = $input['kind'] ?? 'scores';
        if (array_diff(array_keys($input), ['before', 'kind']) || !in_array($kind, ['scores', 'comments', 'qualitative'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $before = isset($input['before']) ? self::positive($input['before']) : null;
        $db = Connection::open();
        $permissions = self::permissions($db, $user);
        if (!self::has($permissions, 'GRADES_AUDIT')) throw new HttpException(403, 'FORBIDDEN');
        [$row, $access] = self::context($db, $user, $key, $permissions, self::today(), null);
        if (!$access['detail']) throw new HttpException(403, 'FORBIDDEN');
        $params = [$row['id']];
        if ($before !== null) $params[] = $before;
        $sql = $kind === 'qualitative' ? "SELECT h.id,h.student_id,s.full_name,CONCAT(h.category,'-',h.sequence_number) AS slot,
            h.old_result,h.new_result,h.actor_user_id,u.username AS actor,h.recorded_at,v.assessed_on
            FROM grade_qualitative_history h JOIN grade_qualitative_values v ON v.grade_book_id=h.grade_book_id
            AND v.student_id=h.student_id AND v.category=h.category AND v.sequence_number=h.sequence_number
            JOIN students s ON s.id=h.student_id JOIN users u ON u.id=h.actor_user_id WHERE h.grade_book_id=?"
            : ($kind === 'comments' ? "SELECT h.id,h.student_id,s.full_name,h.old_comment,h.new_comment,
            h.actor_user_id,u.username AS actor,h.recorded_at,gc.assessed_on
            FROM grade_comment_history h
            JOIN grade_comments gc ON gc.grade_book_id=h.grade_book_id AND gc.student_id=h.student_id
            JOIN students s ON s.id=h.student_id JOIN users u ON u.id=h.actor_user_id
            WHERE h.grade_book_id=?" : "SELECT h.id,h.student_id,s.full_name,CONCAT(i.category,'-',i.sequence_number) AS slot,
            h.old_score,h.new_score,h.actor_user_id,u.username AS actor,h.recorded_at,v.assessed_on
            FROM grade_value_history h JOIN grade_items i ON i.id=h.grade_item_id
            JOIN grade_values v ON v.grade_item_id=h.grade_item_id AND v.student_id=h.student_id
            JOIN students s ON s.id=h.student_id JOIN users u ON u.id=h.actor_user_id
            WHERE i.grade_book_id=?");
        $items = self::query($db, $sql . ($before === null ? '' : ' AND h.id<?')
            . ' ORDER BY h.id DESC LIMIT 101', $params)->fetchAll(PDO::FETCH_ASSOC);
        return ['items' => array_slice($items, 0, 100), 'more' => count($items) > 100];
    }
}
