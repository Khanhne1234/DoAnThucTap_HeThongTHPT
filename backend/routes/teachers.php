<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Teachers\Teachers;

return static function(string $path): array {
    $authenticate=static fn()=>Authenticate::user();
    $write=static function() use($authenticate): void {$user=$authenticate();Session::checkCsrf();Teachers::requirePermission($user,'TEACHERS_WRITE');};
    $input=static function(): array {
        if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') throw new HttpException(400,'VALIDATION_ERROR');
        $raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768) throw new HttpException(400,'VALIDATION_ERROR');
        try {$data=json_decode($raw,true,16,JSON_THROW_ON_ERROR);} catch (JsonException) {throw new HttpException(400,'VALIDATION_ERROR');}
        if(!is_array($data)||array_is_list($data)) throw new HttpException(400,'VALIDATION_ERROR');return $data;
    };
    if ($path==='/api/teachers/capabilities') return ['GET'=>static function() use($authenticate): array {return [200,'ok','Quyền hồ sơ giáo viên',['permissions'=>Teachers::permissions($authenticate())]];}];
    if ($path==='/api/teachers/me') return ['GET'=>static function() use($authenticate): array {return [200,'ok','Hồ sơ cá nhân',['item'=>Teachers::own($authenticate())]];}];
    if ($path==='/api/teachers/statistics') return ['GET'=>static function() use($authenticate): array {$u=$authenticate();Teachers::requirePermission($u,'TEACHERS_READ');return [200,'ok','Thống kê giáo viên',Teachers::statistics()];}];
    if ($path==='/api/teachers') return [
        'GET'=>static function() use($authenticate): array {$u=$authenticate();Teachers::requirePermission($u,'TEACHERS_READ');return [200,'ok','Danh sách giáo viên',Teachers::listing($_GET)];},
        'POST'=>static function() use($write,$input): array {$write();return [201,'ok','Đã tạo hồ sơ',['item'=>Teachers::save(null,$input())]];},
    ];
    if (!preg_match('#^/api/teachers/([1-9][0-9]{0,17})(/status)?$#D',$path,$matches)) return [];
    $id=(int)$matches[1];
    if (isset($matches[2])) return ['PATCH'=>static function() use($id,$write,$input): array {$write();$data=$input();if(array_keys($data)!==['status'])throw new HttpException(400,'VALIDATION_ERROR');return [200,'ok','Đã cập nhật trạng thái',['item'=>Teachers::save($id,$data)]];}];
    return [
        'GET'=>static function() use($id,$authenticate): array {$u=$authenticate();if(!in_array('TEACHERS_READ',Teachers::permissions($u),true)) {try {$own=Teachers::own($u);} catch (HttpException $e) {if($e->status===404)throw new HttpException(403,'FORBIDDEN');throw $e;}if($own['id']!==$id) throw new HttpException(403,'FORBIDDEN');return [200,'ok','Hồ sơ cá nhân',['item'=>$own]];}return [200,'ok','Hồ sơ giáo viên',['item'=>Teachers::get($id)]];},
        'PATCH'=>static function() use($id,$write,$input): array {$write();return [200,'ok','Đã cập nhật hồ sơ',['item'=>Teachers::save($id,$input())]];},
    ];
};
