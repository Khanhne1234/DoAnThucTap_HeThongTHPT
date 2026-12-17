<?php
declare(strict_types=1);
namespace App\Modules\Reports;

use App\Database\Connection;
use App\Http\HttpException;
use App\Modules\Attendance\Attendance;
use PDO;

/** Aggregates only; never expose pupil identifiers or internal record content. */
final class ManagementReport
{
    private const LEVELS=['excellent','good','pass','fail'];
    private static function query(PDO $db,string $sql,array $args=[]): \PDOStatement {$q=$db->prepare($sql);$q->execute($args);return $q;}
    private static function authorize(PDO $db,array $user): void {
        $roles=array_column($user['roles'],'code');
        $p=self::query($db,"SELECT DISTINCT p.code FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id WHERE ur.user_id=? AND p.code IN ('GRADES_SUMMARY','ATTENDANCE_REPORT','STUDENTS_READ')",[$user['id']])->fetchAll(PDO::FETCH_COLUMN);
        if(!in_array('MANAGEMENT',$roles,true)||count(array_intersect(['GRADES_SUMMARY','ATTENDANCE_REPORT','STUDENTS_READ'],$p))!==3)throw new HttpException(403,'FORBIDDEN');
    }
    public static function options(array $user): array {
        $db=Connection::open();self::authorize($db,$user);
        $years=self::query($db,"SELECT y.id,y.code,COALESCE(d.name,y.code) name,y.starts_on,y.ends_on FROM academic_years y LEFT JOIN academic_year_details d ON d.academic_year_id=y.id ORDER BY y.starts_on DESC,y.id DESC")->fetchAll(PDO::FETCH_ASSOC);
        $semesters=self::query($db,"SELECT s.id,s.academic_year_id,s.number,COALESCE(d.name,CONCAT('Học kỳ ',s.number)) name,s.starts_on,s.ends_on FROM semesters s LEFT JOIN semester_details d ON d.semester_id=s.id ORDER BY s.academic_year_id DESC,s.number")->fetchAll(PDO::FETCH_ASSOC);
        $classes=self::query($db,"SELECT id,academic_year_id,grade,code,name FROM classes ORDER BY code,id")->fetchAll(PDO::FETCH_ASSOC);
        foreach($years as &$y)$y['id']=(int)$y['id'];unset($y);
        foreach($semesters as &$s){foreach(['id','academic_year_id','number'] as $key)$s[$key]=(int)$s[$key];}unset($s);
        foreach($classes as &$c){foreach(['id','academic_year_id','grade'] as $key)$c[$key]=(int)$c[$key];}unset($c);
        return compact('years','semesters','classes');
    }
    private static function positive(mixed $value): int {
        if(!is_string($value)||!preg_match('/^[1-9][0-9]{0,9}$/D',$value))throw new HttpException(422,'VALIDATION_ERROR');return (int)$value;
    }
    private static function date(mixed $value): string {
        if(!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value))throw new HttpException(422,'VALIDATION_ERROR');
        $date=\DateTimeImmutable::createFromFormat('!Y-m-d',$value);if(!$date||$date->format('Y-m-d')!==$value)throw new HttpException(422,'VALIDATION_ERROR');return $value;
    }
    public static function report(array $user,array $input): array {
        if(array_diff(array_keys($input),['year_id','semester_id','grade','class_id','as_of']))throw new HttpException(422,'VALIDATION_ERROR');
        $db=Connection::open();self::authorize($db,$user);
        $year=self::positive($input['year_id']??null);$semester=self::positive($input['semester_id']??null);
        $period=self::query($db,"SELECT y.starts_on year_start,y.ends_on year_end,s.starts_on,s.ends_on FROM academic_years y JOIN semesters s ON s.academic_year_id=y.id WHERE y.id=? AND s.id=?",[$year,$semester])->fetch(PDO::FETCH_ASSOC);
        if(!$period)throw new HttpException(422,'VALIDATION_ERROR');
        $today=(new \DateTimeImmutable('now',new \DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
        $asOf=isset($input['as_of'])?self::date($input['as_of']):max($period['year_start'],min($today,$period['ends_on']));
        if($asOf<$period['year_start']||$asOf>$period['year_end'])throw new HttpException(422,'VALIDATION_ERROR');
        $grade=isset($input['grade'])?self::positive($input['grade']):null;$class=isset($input['class_id'])?self::positive($input['class_id']):null;
        if($grade!==null&&!in_array($grade,[10,11,12],true))throw new HttpException(422,'VALIDATION_ERROR');
        if($class!==null&&!self::query($db,'SELECT 1 FROM classes WHERE id=? AND academic_year_id=? AND (? IS NULL OR grade=?)',[$class,$year,$grade,$grade])->fetchColumn())throw new HttpException(422,'VALIDATION_ERROR');
        $sql='SELECT c.id,c.code,c.name,c.grade FROM classes c WHERE c.academic_year_id=?';$args=[$year];
        if($grade!==null){$sql.=' AND c.grade=?';$args[]=$grade;}if($class!==null){$sql.=' AND c.id=?';$args[]=$class;}
        $classRows=self::query($db,$sql.' ORDER BY c.grade,c.code,c.id',$args)->fetchAll(PDO::FETCH_ASSOC);
        $classes=[];foreach($classRows as $c){$classes[(int)$c['id']]=['class_id'=>(int)$c['id'],'class_name'=>$c['code'],'grade'=>(int)$c['grade']];}
        $ids=array_keys($classes);$levels=array_fill_keys(self::LEVELS,0);$byClass=[];
        foreach($classes as $id=>$c)$byClass[$id]=$c+['total'=>0,'published'=>0,'missing'=>0,'levels'=>$levels];
        // Resolve overlapping enrollment deterministically across the entire year BEFORE filtering class/grade.
        $enroll=self::query($db,"SELECT e.student_id,e.class_id FROM class_enrollments e JOIN classes c ON c.id=e.class_id WHERE c.academic_year_id=? AND e.status<>'cancelled' AND e.starts_on<=? AND (e.ends_on IS NULL OR e.ends_on>=?) ORDER BY e.student_id,e.starts_on DESC,e.id DESC",[$year,$asOf,$asOf])->fetchAll(PDO::FETCH_ASSOC);
        $roster=[];$seen=[];foreach($enroll as $e){$student=(int)$e['student_id'];if(isset($seen[$student]))continue;$seen[$student]=true;$cid=(int)$e['class_id'];if(!isset($classes[$cid]))continue;$roster[$student]=$cid;$byClass[$cid]['total']++;}
        $work=[];$counts=array_fill_keys(['not_started','draft','pending','returned','approved','published'],0);$pending=[];$publishedByClass=[];
        if($ids){
            // Search all published snapshots in the year so a transferred student keeps
            // their already-published result even when their current class has no snapshot.
            $rows=self::query($db,"SELECT w.id,w.class_id,w.semester_id,w.status,w.version,s.id snapshot_id,s.payload,s.payload_hash,
               (SELECT MIN(e.recorded_at) FROM grade_workflow_events e WHERE e.workflow_id=w.id AND e.snapshot_id=s.id AND e.action='publish' AND e.to_status='published') published_at
               FROM grade_workflows w JOIN classes wc ON wc.id=w.class_id
               LEFT JOIN grade_workflow_snapshots s ON s.id=w.published_snapshot_id AND s.workflow_id=w.id
               WHERE w.semester_id=? AND wc.academic_year_id=?",[$semester,$year])->fetchAll(PDO::FETCH_ASSOC);
            foreach($rows as $r){$cid=(int)$r['class_id'];if(isset($classes[$cid]))$work[$cid]=$r;
                if(!$r['snapshot_id']||!$r['published_at']||!hash_equals((string)$r['payload_hash'],hash('sha256',(string)$r['payload'])))continue;
                $payload=json_decode($r['payload'],true);$scope=$payload['scope']??[];
                if((int)($scope['class_id']??0)!==$cid||(int)($scope['academic_year_id']??0)!==$year||(int)($scope['semester_id']??0)!==$semester)continue;
                foreach(($payload['preflight']['students']??[]) as $student){$sid=(int)($student['student_id']??0);$learning=$student['learning']??[];$level=$learning['level']??null;
                    if(isset($roster[$sid])&&($learning['status']??null)==='complete'&&in_array($level,self::LEVELS,true)){
                        $score=[(int)($roster[$sid]===$cid),$r['published_at'],(int)$r['snapshot_id']];
                        if(!isset($publishedByClass[$sid])||$score>$publishedByClass[$sid]['score'])$publishedByClass[$sid]=['level'=>$level,'score'=>$score];
                    }
                }
            }
        }
        foreach($classes as $cid=>$c){$status=$work[$cid]['status']??'not_started';$counts[$status]++;if($status==='pending')$pending[]=$c+['semester_id'=>$semester,'version'=>(int)$work[$cid]['version']];}
        foreach($roster as $sid=>$cid){$level=$publishedByClass[$sid]['level']??null;if($level!==null){$byClass[$cid]['published']++;$byClass[$cid]['levels'][$level]++;$levels[$level]++;}else $byClass[$cid]['missing']++;}
        $pub=count($publishedByClass);$total=count($roster);$enrollment=['as_of'=>$asOf,'total'=>$total,'by_class'=>array_values(array_map(static fn($c)=>array_intersect_key($c,array_flip(['class_id','class_name','grade','total'])),$byClass))];
        $learning=['published'=>$pub,'missing'=>$total-$pub,'levels'=>$levels,'numerator'=>$pub,'denominator'=>$total,'rate'=>$total?round($pub*100/$total,1):null,'by_class'=>array_values($byClass)];
        $attendanceInput=['semester_id'=>(string)$semester,'summary'=>'1'];if($grade!==null)$attendanceInput['grade']=(string)$grade;if($class!==null)$attendanceInput['class_id']=(string)$class;
        $a=Attendance::report($user,$attendanceInput);$aTotals=$a['totals'];$aCounts=[];foreach(['present','late','excused_absence','unexcused_absence','unrecorded'] as $key)$aCounts[$key]=$aTotals[$key];
        $attendance=['counts'=>$aCounts,'numerator'=>$aTotals['present']+$aTotals['late'],'denominator'=>$aTotals['entries_recorded'],'rate'=>$aTotals['rate'],'from'=>$a['from'],'to'=>$a['to']];
        $decisions=['reward'=>0,'discipline'=>0];if($ids){$marks=implode(',',array_fill(0,count($ids),'?'));$rows=self::query($db,"SELECT kind,COUNT(*) n FROM homeroom_tracking_records WHERE status='decision' AND kind IN ('reward','discipline') AND decision_date BETWEEN ? AND ? AND class_id IN ($marks) GROUP BY kind",array_merge([$period['starts_on'],$period['ends_on']],$ids))->fetchAll(PDO::FETCH_ASSOC);foreach($rows as $r)$decisions[$r['kind']]=(int)$r['n'];}
        return ['filters'=>['year_id'=>$year,'semester_id'=>$semester,'grade'=>$grade,'class_id'=>$class,'as_of'=>$asOf,'from'=>$period['starts_on'],'to'=>$period['ends_on']],
            'enrollment'=>$enrollment,'learning'=>$learning,'workflow'=>['counts'=>$counts,'pending_classes'=>$pending],'attendance'=>$attendance,'decisions'=>$decisions];
    }
}
