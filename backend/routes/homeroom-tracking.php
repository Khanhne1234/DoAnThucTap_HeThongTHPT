<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Profiles\HomeroomTracking;

return static function(string $path): array {
    if($path==='/api/homeroom-tracking/classes')return ['GET'=>static fn()=>[200,'ok','Classes',HomeroomTracking::classes(Authenticate::user())]];
    if(!preg_match('#^/api/homeroom-tracking/classes/([1-9][0-9]{0,17})/students(?:/([1-9][0-9]{0,17})/records(?:/([1-9][0-9]{0,17}))?)?$#D',$path,$m))return [];
    $class=(int)$m[1];
    if(empty($m[2]))return ['GET'=>static fn()=>[200,'ok','Students',HomeroomTracking::students(Authenticate::user(),$class)]];
    $student=(int)$m[2];$id=empty($m[3])?null:(int)$m[3];
    $body=static function(): array {
        Session::checkCsrf();if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');
        $raw=file_get_contents('php://input',false,null,0,65537);if($raw===false||strlen($raw)>65536)throw new HttpException(400,'VALIDATION_ERROR');
        try{$data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}
        if(!is_array($data))throw new HttpException(422,'VALIDATION_ERROR');return $data;
    };
    if($id===null)return [
        'GET'=>static fn()=>[200,'ok','Tracking records',HomeroomTracking::listing(Authenticate::user(),$class,$student)],
        'POST'=>static function()use($class,$student,$body){$u=Authenticate::user();return [200,'ok','Tracking record',HomeroomTracking::save($u,$class,$student,$body())];},
    ];
    return [
        'GET'=>static fn()=>[200,'ok','Tracking record',HomeroomTracking::detail(Authenticate::user(),$class,$student,$id)],
        'PUT'=>static function()use($class,$student,$id,$body){$u=Authenticate::user();return [200,'ok','Tracking record',HomeroomTracking::save($u,$class,$student,$body(),$id)];},
    ];
};
