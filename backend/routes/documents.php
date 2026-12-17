<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Documents\Documents;

return static function(string $path): array {
    $body=static function(): array {
        Session::checkCsrf();if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');
        $raw=file_get_contents('php://input',false,null,0,65537);if($raw===false||strlen($raw)>65536)throw new HttpException(400,'VALIDATION_ERROR');
        try{$data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}
        if(!is_array($data)||array_is_list($data)&&count($data)!==0)throw new HttpException(422,'VALIDATION_ERROR');return $data;
    };
    if($path==='/api/documents')return ['GET'=>static fn()=>[200,'ok','Documents',Documents::listing(Authenticate::user(),$_GET)]];
    if($path==='/api/documents/manage')return [
        'GET'=>static fn()=>[200,'ok','Documents',Documents::management(Authenticate::user())],
        'POST'=>static function()use($body){return [200,'ok','Document created',Documents::create(Authenticate::user(),$body())];}
    ];
    if(preg_match('#^/api/documents/manage/([1-9][0-9]{0,17})(?:/(archive|versions)(?:/([1-9][0-9]{0,17})(?:/(publish))?)?)?$#D',$path,$m)){
        $id=(int)$m[1];$part=$m[2]??'';$vid=empty($m[3])?null:(int)$m[3];$publish=!empty($m[4]);
        if($part==='')return ['GET'=>static fn()=>[200,'ok','Document',Documents::management(Authenticate::user(),$id)]];
        if($part==='archive'&&$vid===null)return ['POST'=>static function()use($id,$body){$user=Authenticate::user();$input=$body();if($input)throw new HttpException(422,'VALIDATION_ERROR');return [200,'ok','Document archived',Documents::archive($user,$id)];}];
        if($part==='versions'&&$vid===null)return ['POST'=>static fn()=>[200,'ok','Draft created',Documents::newVersion(Authenticate::user(),$id,$body())]];
        if($part==='versions'&&$publish)return ['POST'=>static fn()=>[200,'ok','Document published',Documents::publish(Authenticate::user(),$id,$vid,$body())]];
        if($part==='versions'&&$vid!==null)return ['PUT'=>static fn()=>[200,'ok','Draft updated',Documents::update(Authenticate::user(),$id,$vid,$body())]];
    }
    if(preg_match('#^/api/documents/([1-9][0-9]{0,17})$#D',$path,$m)){$id=(int)$m[1];return ['GET'=>static fn()=>[200,'ok','Document',Documents::detail(Authenticate::user(),$id)]];}
    return [];
};
