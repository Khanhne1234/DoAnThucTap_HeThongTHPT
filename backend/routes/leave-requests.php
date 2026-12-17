<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Documents\LeaveRequests;

return static function(string $path): array {
    $body=static function(): array {
        Session::checkCsrf();
        if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');
        $raw=file_get_contents('php://input',false,null,0,65537);if($raw===false||strlen($raw)>65536)throw new HttpException(400,'VALIDATION_ERROR');
        try{$data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}
        if(!is_array($data))throw new HttpException(422,'VALIDATION_ERROR');return $data;
    };
    if($path==='/api/leave-requests/template')return [
        'GET'=>static fn()=>[200,'ok','Leave form',LeaveRequests::template(Authenticate::user())],
        'PUT'=>static function()use($body){$u=Authenticate::user();return [200,'ok','Leave form',LeaveRequests::saveTemplate($u,$body())];},
    ];
    if($path==='/api/leave-requests/students')return ['GET'=>static fn()=>[200,'ok','Students',LeaveRequests::students(Authenticate::user())]];
    if($path==='/api/leave-requests')return [
        'GET'=>static fn()=>[200,'ok','Leave requests',LeaveRequests::listing(Authenticate::user(),$_GET)],
        'POST'=>static function()use($body){$u=Authenticate::user();return [200,'ok','Leave request',LeaveRequests::submit($u,$body())];},
    ];
    if(!preg_match('#^/api/leave-requests/([1-9][0-9]{0,17})(/receive)?$#D',$path,$m))return [];
    $id=(int)$m[1];
    if(!empty($m[2]))return ['POST'=>static function()use($body,$id){$u=Authenticate::user();$input=$body();if($input)throw new HttpException(422,'VALIDATION_ERROR');return [200,'ok','Leave receipt',LeaveRequests::receive($u,$id)];}];
    return ['GET'=>static fn()=>[200,'ok','Leave request',LeaveRequests::detail(Authenticate::user(),$id,$_GET)]];
};
