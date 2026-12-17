<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli' || !in_array(getenv('APP_ENV') ?: 'development', ['development', 'test'], true)) {
    exit("Development CLI only.\n");
}
spl_autoload_register(static function(string $class): void {
    if(str_starts_with($class,'App\\')) {
        $file=dirname(__DIR__).'/src/'.str_replace('\\','/',substr($class,4)).'.php';
        if(is_file($file)) require_once $file;
    }
});
use App\Database\Connection;
use App\Http\HttpException;
use App\Modules\Catalog\Catalog;

require_once __DIR__ . '/seeds/demo-target.php';
$pdo = getenv('APP_ENV') === 'test' ? demoTarget() : Connection::open();
function findCode(PDO $pdo,string $table,string $code): ?array {
    if(!in_array($table,['academic_years','subjects','rooms'],true)) throw new RuntimeException('Unexpected table');
    $q=$pdo->prepare("SELECT * FROM $table WHERE code=?");
    $q->execute([$code]);$row=$q->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}
function addSample(string $resource,array $data): ?array {
    try { return Catalog::save($resource,null,$data); }
    catch(HttpException $e) {
        if(in_array($e->getMessage(),['DUPLICATE_CODE','DATE_OVERLAP','CURRENT_CONFLICT'],true)) {
            echo "SKIPPED existing or conflicting $resource sample\n";return null;
        }
        throw $e;
    }
}
try {
    foreach ([['2025-2026','2025-09-01','2026-05-31'],['2026-2027','2026-09-01','2027-05-31']] as [$code,$start,$end]) {
        $year=findCode($pdo,'academic_years',$code);
        if (!$year) {
            $created=addSample('academic-years',['code'=>$code,'name'=>'Năm học '.$code,'starts_on'=>$start,'ends_on'=>$end,'status'=>'active']);
            if (!$created) continue;
            $year=findCode($pdo,'academic_years',$code);
        }
        if ($year['starts_on']!==$start || $year['ends_on']!==$end) {
            echo "SKIPPED semesters for an existing year with different dates\n";continue;
        }
        $startYear=(int)substr($start,0,4);$endYear=$startYear+1;
        foreach ([[1,$start,$endYear.'-01-15'],[2,$endYear.'-01-16',$end]] as [$number,$from,$to]) {
            $q=$pdo->prepare('SELECT 1 FROM semesters WHERE academic_year_id=? AND number=?');
            $q->execute([$year['id'],$number]);
            if (!$q->fetchColumn()) addSample('semesters',['academic_year_id'=>(int)$year['id'],'number'=>$number,
                'name'=>$number===1?'Học kỳ I':'Học kỳ II','starts_on'=>$from,'ends_on'=>$to,'status'=>'active']);
        }
    }
    foreach ([['TOAN','Toán','Mathematics'],['NGUVAN','Ngữ văn','Literature'],['TIENGANH','Tiếng Anh','English'],
        ['VATLY','Vật lý','Physics'],['HOAHOC','Hóa học','Chemistry'],['SINHHOC','Sinh học','Biology'],['TINHOC','Tin học','Informatics']] as [$code,$name,$en]) {
        if (!findCode($pdo,'subjects',$code)) addSample('subjects',['code'=>$code,'name'=>$name,'name_en'=>$en,'is_active'=>true]);
    }
    foreach ([['A101','Phòng A101','A',1,'general'],['A102','Phòng A102','A',1,'general'],
        ['A203','Phòng A203','A',2,'general'],['B105','Phòng B105','B',1,'general'],['TIN01','Phòng tin học','B',2,'computer']] as [$code,$name,$building,$floor,$type]) {
        if (!findCode($pdo,'rooms',$code)) addSample('rooms',['code'=>$code,'name'=>$name,'building'=>$building,'floor'=>$floor,
            'capacity'=>40,'room_type'=>$type,'status'=>'active','description'=>'Dữ liệu minh họa phát triển']);
    }
    echo "Development catalog samples checked; current year and semester unchanged.\n";
} catch(Throwable $e) {
    fwrite(STDERR,"Could not seed all samples; existing records were preserved.\n");
    exit(1);
}
