<?php
declare(strict_types=1);

namespace App\Modules\Grades;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;
use Throwable;

final class GradeWorkflow
{
    private static function query(PDO $db, string $sql, array $params = []): \PDOStatement
    {
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    private static function access(PDO $db, array $user): array
    {
        $roles = array_column($user['roles'], 'code');
        if (!array_intersect($roles, ['ACADEMIC_AFFAIRS','MANAGEMENT','SUBJECT_TEACHER','HOMEROOM_TEACHER'])) {
            throw new HttpException(403, 'FORBIDDEN');
        }
        $codes = self::query($db, "SELECT DISTINCT p.code FROM permissions p
            JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id
            WHERE ur.user_id=?", [$user['id']])->fetchAll(PDO::FETCH_COLUMN);
        return [
            'submit' => in_array('ACADEMIC_AFFAIRS', $roles, true) && in_array('GRADES_WORKFLOW_SUBMIT', $codes, true),
            'approve' => in_array('MANAGEMENT', $roles, true) && in_array('GRADES_WORKFLOW_APPROVE', $codes, true),
            'publish' => in_array('ACADEMIC_AFFAIRS', $roles, true) && in_array('GRADES_WORKFLOW_PUBLISH', $codes, true),
            'teacher' => in_array('SUBJECT_TEACHER', $roles, true) && in_array('GRADES_OWN', $codes, true),
            'homeroom' => in_array('HOMEROOM_TEACHER', $roles, true) && in_array('GRADES_HOMEROOM', $codes, true),
        ];
    }

    private static function scope(PDO $db, int $semesterId, int $classId): array
    {
        $scope = self::query($db, "SELECT c.id AS class_id,c.code AS class_name,c.academic_year_id,
            COALESCE(yd.name,y.code) AS year_name,s.id AS semester_id,s.number AS semester_number,
            COALESCE(sd.name,CONCAT('Học kỳ ',s.number)) AS semester_name,s.starts_on,s.ends_on
            FROM classes c JOIN academic_years y ON y.id=c.academic_year_id
            JOIN semesters s ON s.academic_year_id=y.id
            LEFT JOIN academic_year_details yd ON yd.academic_year_id=y.id
            LEFT JOIN semester_details sd ON sd.semester_id=s.id
            WHERE c.id=? AND s.id=?", [$classId, $semesterId])->fetch(PDO::FETCH_ASSOC);
        if (!$scope) throw new HttpException(404, 'NOT_FOUND');
        foreach (['class_id','academic_year_id','semester_id','semester_number'] as $key) $scope[$key] = (int) $scope[$key];
        return $scope;
    }

    private static function canView(PDO $db, array $user, array $access, array $scope): bool
    {
        if ($access['submit'] || $access['approve'] || $access['publish']) return true;
        $today = (new \DateTimeImmutable('now', new \DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
        if ($access['teacher'] && self::query($db, "SELECT 1 FROM teaching_assignments a JOIN teachers t ON t.id=a.teacher_id
            LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=a.id
            WHERE t.user_id=? AND t.is_active=1 AND a.is_active=1 AND a.class_id=? AND a.semester_id=?
            AND NOT EXISTS (SELECT 1 FROM teacher_details td WHERE td.teacher_id=t.id AND td.status<>'active')
            AND ? BETWEEN ? AND ? AND ? BETWEEN COALESCE(ad.starts_on,?) AND COALESCE(ad.ends_on,?) LIMIT 1",
            [$user['id'],$scope['class_id'],$scope['semester_id'],$today,$scope['starts_on'],$scope['ends_on'],
                $today,$scope['starts_on'],$scope['ends_on']])->fetchColumn()) return true;
        return $access['homeroom'] && (bool) self::query($db, "SELECT 1 FROM homeroom_assignments h JOIN teachers t ON t.id=h.teacher_id
            WHERE t.user_id=? AND t.is_active=1 AND h.class_id=? AND h.starts_on<=? AND (h.ends_on IS NULL OR h.ends_on>=?)
            AND NOT EXISTS (SELECT 1 FROM teacher_details td WHERE td.teacher_id=t.id AND td.status<>'active') LIMIT 1",
            [$user['id'],$scope['class_id'],$today,$today])->fetchColumn();
    }

    public static function ensureEditable(PDO $db, int $classId, int $semesterId): void
    {
        $locked = self::query($db, "SELECT 1 FROM grade_workflows WHERE class_id=? AND semester_id=?
            AND status IN ('pending','approved','published') LIMIT 1", [$classId,$semesterId])->fetchColumn();
        if ($locked) throw new HttpException(409, 'GRADE_WORKFLOW_LOCKED');
    }

    public static function ensureClassEditable(PDO $db, int $classId): void
    {
        $locked = self::query($db, "SELECT 1 FROM grade_workflows WHERE class_id=?
            AND status IN ('pending','approved') LIMIT 1", [$classId])->fetchColumn();
        if ($locked) throw new HttpException(409, 'GRADE_WORKFLOW_LOCKED');
    }

    private static function current(PDO $db, int $semesterId, int $classId): array
    {
        $row = self::query($db, 'SELECT * FROM grade_workflows WHERE semester_id=? AND class_id=?',
            [$semesterId,$classId])->fetch(PDO::FETCH_ASSOC);
        if (!$row) return ['id' => null, 'status' => 'draft', 'version' => 0, 'current_snapshot_id' => null, 'published_snapshot_id' => null];
        foreach (['id','version','current_snapshot_id','published_snapshot_id'] as $key) $row[$key] = $row[$key] === null ? null : (int) $row[$key];
        return $row;
    }

    private static function create(PDO $db, int $semesterId, int $classId, array $current): array
    {
        if ($current['id'] !== null) return $current;
        self::query($db, 'INSERT INTO grade_workflows(semester_id,class_id) VALUES (?,?)', [$semesterId,$classId]);
        return self::current($db, $semesterId, $classId);
    }

    private static function safeSummary(array $data): array
    {
        $warningCounts = [];
        foreach ($data['warnings'] as $warning) $warningCounts[$warning['code']] = ($warningCounts[$warning['code']] ?? 0) + 1;
        return ['as_of' => $data['as_of'], 'total' => $data['total'], 'ready' => $data['ready'], 'incomplete' => $data['incomplete'],
            'global_issues' => $data['global_issues'], 'warnings' => array_map(static fn($code, $count) =>
                ['code' => $code, 'count' => $count], array_keys($warningCounts), array_values($warningCounts))];
    }

    private static function snapshot(PDO $db, int $workflowId, int $snapshotId, bool $detail): array
    {
        $row = self::query($db, 'SELECT id,revision,payload,submitted_by,submitted_at FROM grade_workflow_snapshots
            WHERE workflow_id=? AND id=?', [$workflowId,$snapshotId])->fetch(PDO::FETCH_ASSOC);
        if (!$row) throw new HttpException(404, 'NOT_FOUND');
        $payload = json_decode($row['payload'], true, 128, JSON_THROW_ON_ERROR);
        return ['id' => (int) $row['id'], 'revision' => (int) $row['revision'],
            'submitted_by' => (int) $row['submitted_by'], 'submitted_at' => $row['submitted_at'],
            'scope' => $payload['scope'], 'summary' => self::safeSummary($payload['preflight']),
            'warnings' => $detail ? $payload['preflight']['warnings'] : self::safeSummary($payload['preflight'])['warnings'],
            'sources' => $detail ? $payload['preflight']['sources'] : null,
            'students' => $detail ? $payload['preflight']['students'] : []];
    }

    public static function listing(array $user, array $input): array
    {
        if (array_diff(array_keys($input), ['class_id','semester_id'])) throw new HttpException(422, 'VALIDATION_ERROR');
        $db = Connection::open();
        $access = self::access($db, $user);
        foreach (['class_id','semester_id'] as $key) {
            if (!isset($input[$key])) continue;
            if (!is_string($input[$key]) || !preg_match('/^[1-9]\d{0,17}$/D', $input[$key])) throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $rows = self::query($db, "SELECT c.id AS class_id,s.id AS semester_id
            FROM classes c JOIN semesters s ON s.academic_year_id=c.academic_year_id
            WHERE EXISTS (SELECT 1 FROM teaching_assignments a WHERE a.class_id=c.id AND a.semester_id=s.id)
               OR EXISTS (SELECT 1 FROM grade_workflows w WHERE w.class_id=c.id AND w.semester_id=s.id)
            ORDER BY s.starts_on DESC,c.code,s.id", [])->fetchAll(PDO::FETCH_ASSOC);
        $items = [];
        foreach ($rows as $row) {
            if (isset($input['class_id']) && (int) $input['class_id'] !== (int) $row['class_id']) continue;
            if (isset($input['semester_id']) && (int) $input['semester_id'] !== (int) $row['semester_id']) continue;
            $scope = self::scope($db, (int) $row['semester_id'], (int) $row['class_id']);
            if (!self::canView($db, $user, $access, $scope)) continue;
            $record = self::current($db, $scope['semester_id'], $scope['class_id']);
            $items[] = $scope + ['status' => $record['status'], 'version' => $record['version']];
        }
        return ['items' => $items];
    }

    public static function detail(array $user, int $semesterId, int $classId): array
    {
        $db = Connection::open();
        $db->beginTransaction();
        try {
            $access = self::access($db, $user);
            $scope = self::scope($db, $semesterId, $classId);
            if (!self::canView($db, $user, $access, $scope)) throw new HttpException(404, 'NOT_FOUND');
            $current = self::current($db, $semesterId, $classId);
            $history = $current['id'] ? self::query($db, "SELECT e.id,e.action,e.from_status,e.to_status,e.version,e.reason,
                e.recorded_at,e.snapshot_id,u.username AS actor FROM grade_workflow_events e
                JOIN users u ON u.id=e.actor_user_id WHERE e.workflow_id=? ORDER BY e.id DESC",
                [$current['id']])->fetchAll(PDO::FETCH_ASSOC) : [];
            $snapshots = $current['id'] ? self::query($db, "SELECT id,revision,submitted_at FROM grade_workflow_snapshots
                WHERE workflow_id=? ORDER BY revision DESC", [$current['id']])->fetchAll(PDO::FETCH_ASSOC) : [];
            $preflight = null;
            if ($access['submit']) $preflight = Gradebooks::workflowPreflight($db, $scope, $current['id']);
            $record = ['scope' => $scope, 'status' => $current['status'], 'version' => $current['version'],
                'history' => $history, 'snapshots' => $snapshots, 'preflight' => $preflight,
                'current_snapshot' => $current['current_snapshot_id'] === null ? null
                    : self::snapshot($db, $current['id'], $current['current_snapshot_id'], $access['submit']),
                'published_snapshot_id' => $current['published_snapshot_id'],
                'permissions' => ['submit' => $access['submit'], 'approve' => $access['approve'],
                    'return' => $access['approve'], 'publish' => $access['publish'], 'mark_individual' => $access['submit']]];
            $db->commit();
            return $record;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function check(array $user, int $semesterId, int $classId): array
    {
        $db = Connection::open();
        $db->beginTransaction();
        try {
            $access = self::access($db, $user);
            $scope = self::scope($db, $semesterId, $classId);
            if (!$access['submit']) throw new HttpException(403, 'FORBIDDEN');
            $current = self::current($db, $semesterId, $classId);
            $result = Gradebooks::workflowPreflight($db, $scope, $current['id']);
            $db->commit();
            return $result;
        } catch (Throwable $error) {
            $db->rollBack();
            throw $error;
        }
    }

    public static function readSnapshot(array $user, int $semesterId, int $classId, int $snapshotId): array
    {
        $db = Connection::open();
        $access = self::access($db, $user);
        $scope = self::scope($db, $semesterId, $classId);
        if (!$access['submit'] && !$access['approve'] && !$access['publish']) throw new HttpException(403, 'FORBIDDEN');
        $current = self::current($db, $semesterId, $classId);
        if (!$current['id']) throw new HttpException(404, 'NOT_FOUND');
        return self::snapshot($db, $current['id'], $snapshotId, $access['submit']);
    }

    private static function event(PDO $db, array $current, int $actor, string $action, string $next, ?string $reason, ?int $snapshotId): void
    {
        self::query($db, 'INSERT INTO grade_workflow_events(workflow_id,snapshot_id,actor_user_id,action,from_status,to_status,version,reason)
            VALUES (?,?,?,?,?,?,?,?)', [$current['id'],$snapshotId,$actor,$action,$current['status'],$next,$current['version'] + 1,$reason]);
    }

    private static function locked(PDO $db): void
    {
        if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
            throw new HttpException(503, 'SERVICE_UNAVAILABLE');
        }
    }

    public static function plans(array $user, int $semesterId, int $classId, array $input): array
    {
        if (array_diff(array_keys($input), ['version','students']) || !is_int($input['version'] ?? null) || $input['version'] < 0
            || !is_array($input['students'] ?? null) || !array_is_list($input['students']) || !$input['students'] || count($input['students']) > 1000) {
            throw new HttpException(422, 'VALIDATION_ERROR');
        }
        $seen = [];
        foreach ($input['students'] as $entry) {
            if (!is_array($entry) || array_diff(array_keys($entry), ['student_id','plan']) || !is_int($entry['student_id'] ?? null)
                || $entry['student_id'] < 1 || !in_array($entry['plan'] ?? null, ['standard','individual','unknown'], true)
                || isset($seen[$entry['student_id']])) throw new HttpException(422, 'VALIDATION_ERROR');
            $seen[$entry['student_id']] = true;
        }
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            self::locked($db);
            $access = self::access($db, $user);
            if (!$access['submit']) throw new HttpException(403, 'FORBIDDEN');
            $scope = self::scope($db, $semesterId, $classId);
            $current = self::current($db, $semesterId, $classId);
            if ($current['version'] !== $input['version']) throw new HttpException(409, 'GRADE_WORKFLOW_CONFLICT');
            if (!in_array($current['status'], ['draft','returned'], true)) throw new HttpException(409, 'GRADE_WORKFLOW_LOCKED');
            $preflight = Gradebooks::workflowPreflight($db, $scope, $current['id']);
            $roster = array_column($preflight['students'], null, 'student_id');
            $changes = [];
            foreach ($input['students'] as $entry) {
                if (!isset($roster[$entry['student_id']])) throw new HttpException(422, 'GRADE_WORKFLOW_STUDENT');
                if ($roster[$entry['student_id']]['plan'] !== $entry['plan']) $changes[] = $entry;
            }
            if ($changes) {
                $current = self::create($db, $semesterId, $classId, $current);
                foreach ($changes as $entry) {
                    if ($entry['plan'] === 'unknown') {
                        self::query($db, 'DELETE FROM grade_individual_plan_checks WHERE workflow_id=? AND student_id=?', [$current['id'],$entry['student_id']]);
                    } else {
                        self::query($db, 'INSERT INTO grade_individual_plan_checks(workflow_id,student_id,assessment,checked_by,checked_at)
                            VALUES (?,?,?,?,CURRENT_TIMESTAMP) ON DUPLICATE KEY UPDATE assessment=VALUES(assessment),
                            checked_by=VALUES(checked_by),checked_at=VALUES(checked_at)',
                            [$current['id'],$entry['student_id'],$entry['plan'],$user['id']]);
                    }
                }
                self::event($db, $current, (int) $user['id'], 'plan_reviewed', $current['status'], null, null);
                self::query($db, 'UPDATE grade_workflows SET version=version+1 WHERE id=?', [$current['id']]);
            }
            $db->commit();
            return self::detail($user, $semesterId, $classId);
        } catch (Throwable $error) {
            if ($db->inTransaction()) $db->rollBack();
            throw $error;
        }
    }

    public static function transition(array $user, int $semesterId, int $classId, string $action, array $input): array
    {
        if (!in_array($action, ['submit','approve','return','publish'], true)
            || array_diff(array_keys($input), ['version','reason']) || !is_int($input['version'] ?? null) || $input['version'] < 0
            || (isset($input['reason']) && !is_string($input['reason']))) throw new HttpException(422, 'VALIDATION_ERROR');
        $reason = isset($input['reason']) ? trim($input['reason']) : null;
        if (($action === 'return' && (!$reason || mb_strlen($reason, 'UTF-8') > 1000))
            || ($action !== 'return' && $reason !== null && $reason !== '')) throw new HttpException(422, 'GRADE_WORKFLOW_REASON');
        $db = Connection::open();
        $db->exec("SET time_zone='+07:00'");
        $db->beginTransaction();
        try {
            self::locked($db);
            $access = self::access($db, $user);
            $required = $action === 'return' ? 'approve' : $action;
            if (!$access[$required]) throw new HttpException(403, 'FORBIDDEN');
            $scope = self::scope($db, $semesterId, $classId);
            $current = self::current($db, $semesterId, $classId);
            if ($action === 'publish' && $current['status'] === 'published'
                && in_array($input['version'], [$current['version'], $current['version'] - 1], true)) {
                $db->commit();
                return self::detail($user, $semesterId, $classId);
            }
            if ($current['version'] !== $input['version']) throw new HttpException(409, 'GRADE_WORKFLOW_CONFLICT');
            $permitted = ['submit'=>['draft','returned'],'approve'=>['pending'],'return'=>['pending'],'publish'=>['approved']];
            if (!in_array($current['status'], $permitted[$action], true)) throw new HttpException(409, 'GRADE_WORKFLOW_STATE');
            $current = self::create($db, $semesterId, $classId, $current);
            $snapshotId = $current['current_snapshot_id'];
            if ($action === 'submit') {
                $preflight = Gradebooks::workflowPreflight($db, $scope, $current['id']);
                if ($preflight['global_issues'] || $preflight['incomplete'] || !$preflight['total']) {
                    throw new HttpException(422, 'GRADE_WORKFLOW_INCOMPLETE', ['preflight' => $preflight]);
                }
                $payload = json_encode(['scope'=>$scope,'preflight'=>$preflight], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
                self::query($db, 'INSERT INTO grade_workflow_snapshots(workflow_id,revision,payload,payload_hash,submitted_by)
                    VALUES (?,?,?,?,?)', [$current['id'],$current['version'] + 1,$payload,hash('sha256',$payload),$user['id']]);
                $snapshotId = (int) $db->lastInsertId();
            } elseif ($action === 'approve' || $action === 'publish') {
                $stored = self::query($db, 'SELECT payload,payload_hash FROM grade_workflow_snapshots WHERE workflow_id=? AND id=?',
                    [$current['id'],$snapshotId])->fetch(PDO::FETCH_ASSOC);
                if (!$stored) throw new HttpException(409, 'GRADE_WORKFLOW_STATE');
                $payload = json_decode($stored['payload'], true, 128, JSON_THROW_ON_ERROR);
                $rechecked = Gradebooks::workflowPreflight($db, $scope, $current['id'], $payload['preflight']['as_of']);
                $currentPayload = json_encode(['scope'=>$scope,'preflight'=>$rechecked], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
                if (!hash_equals($stored['payload_hash'], hash('sha256', $currentPayload))) {
                    throw new HttpException(409, 'GRADE_WORKFLOW_SOURCE_CHANGED');
                }
            }
            $next = ['submit'=>'pending','approve'=>'approved','return'=>'returned','publish'=>'published'][$action];
            self::event($db, $current, (int) $user['id'], $action, $next, $reason, $snapshotId);
            self::query($db, 'UPDATE grade_workflows SET status=?,version=version+1,current_snapshot_id=?,published_snapshot_id=? WHERE id=?',
                [$next,$snapshotId,$action === 'publish' ? $snapshotId : $current['published_snapshot_id'],$current['id']]);
            $db->commit();
            return self::detail($user, $semesterId, $classId);
        } catch (Throwable $error) {
            if ($db->inTransaction()) $db->rollBack();
            throw $error;
        }
    }
}
