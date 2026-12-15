<?php
declare(strict_types=1);

namespace App\Http\Middleware;

use App\Database\Connection;
use App\Http\HttpException;

final class Authorize
{
    public static function role(array $user, array $allowed): void
    {
        if (!array_intersect(array_column($user['roles'], 'code'), $allowed)) {
            throw new HttpException(403, 'Bạn không có quyền thực hiện thao tác này');
        }
    }

    public static function student(array $user, int $studentId, bool $manage = false): void
    {
        $pdo = Connection::open();
        $query = $pdo->prepare('SELECT id,user_id FROM students WHERE id=? AND is_active=1');
        $query->execute([$studentId]);
        $student = $query->fetch(\PDO::FETCH_ASSOC);
        if (!$student) {
            throw new HttpException(403, 'Bạn không có quyền truy cập hồ sơ này');
        }
        $roles = array_column($user['roles'], 'code');
        if (in_array('ACADEMIC_AFFAIRS', $roles, true)) {
            return;
        }
        if (!$manage && in_array('STUDENT', $roles, true) && (int) $student['user_id'] === $user['id']) {
            return;
        }
        $today = (new \DateTimeImmutable('now', new \DateTimeZone('Asia/Bangkok')))->format('Y-m-d');
        if (!$manage && in_array('GUARDIAN', $roles, true)) {
            $query = $pdo->prepare('SELECT 1 FROM student_guardians sg JOIN guardians g ON g.id=sg.guardian_id
                WHERE sg.student_id=? AND g.user_id=? AND g.is_active=1 AND sg.is_active=1
                AND sg.starts_on<=? AND (sg.ends_on IS NULL OR sg.ends_on>=?)');
            $query->execute([$studentId, $user['id'], $today, $today]);
            if ($query->fetchColumn()) {
                return;
            }
        }
        if (in_array('HOMEROOM_TEACHER', $roles, true)) {
            $query = $pdo->prepare("SELECT 1 FROM class_enrollments ce
                JOIN classes c ON c.id=ce.class_id AND c.is_active=1
                JOIN homeroom_assignments ha ON ha.class_id=c.id
                JOIN teachers t ON t.id=ha.teacher_id AND t.is_active=1
                WHERE ce.student_id=? AND t.user_id=? AND ce.status<>'cancelled'
                AND ce.starts_on<=? AND (ce.ends_on IS NULL OR ce.ends_on>=?)
                AND ha.starts_on<=? AND (ha.ends_on IS NULL OR ha.ends_on>=?)");
            $query->execute([$studentId, $user['id'], $today, $today, $today, $today]);
            if ($query->fetchColumn()) {
                return;
            }
        }
        throw new HttpException(403, 'Bạn không có quyền truy cập hồ sơ này');
    }

    public static function teaching(array $user, int $assignmentId): void
    {
        self::role($user, ['SUBJECT_TEACHER']);
        $today = (new \DateTimeImmutable('now', new \DateTimeZone('Asia/Bangkok')))->format('Y-m-d');
        $query = Connection::open()->prepare('SELECT 1 FROM teaching_assignments ta
            JOIN teachers t ON t.id=ta.teacher_id AND t.is_active=1
            JOIN classes c ON c.id=ta.class_id AND c.is_active=1
            JOIN subjects sub ON sub.id=ta.subject_id AND sub.is_active=1
            JOIN semesters s ON s.id=ta.semester_id AND s.academic_year_id=c.academic_year_id
            JOIN academic_years y ON y.id=s.academic_year_id
            LEFT JOIN teaching_assignment_details ad ON ad.assignment_id=ta.id
            WHERE ta.id=? AND t.user_id=? AND ta.is_active=1
            AND s.starts_on<=? AND s.ends_on>=? AND y.starts_on<=? AND y.ends_on>=?
            AND COALESCE(ad.starts_on,s.starts_on)<=? AND COALESCE(ad.ends_on,s.ends_on)>=?');
        $query->execute([$assignmentId, $user['id'], $today, $today, $today, $today, $today, $today]);
        if (!$query->fetchColumn()) {
            throw new HttpException(403, 'Bạn không được phân công lớp, môn và học kỳ này');
        }
    }
}
