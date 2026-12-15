<?php
declare(strict_types=1);

use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Catalog\Catalog;

return static function (string $path): array {
    if ($path==='/api/catalog/capabilities') {
        return ['GET'=>static function (): array {
            $user=Authenticate::user();
            return [200,'ok','Quyền danh mục',['permissions'=>Catalog::permissions($user)]];
        }];
    }
    if ($path==='/api/catalog/current') {
        return ['GET'=>static function (): array {
            $user=Authenticate::user();$full=Catalog::authorize($user,false);
            return [200,'ok','Năm học và học kỳ hiện hành',Catalog::current($full)];
        }];
    }
    if (!preg_match('#^/api/(academic-years|semesters|subjects|rooms)(?:/([1-9][0-9]{0,17})(/activate)?)?$#D',$path,$matches)) return [];
    $resource=$matches[1];
    $id=isset($matches[2]) ? (int)$matches[2] : null;
    $activate=isset($matches[3]);
    $input=static function (): array {
        $type=strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]));
        if ($type!=='application/json') throw new HttpException(400,'VALIDATION_ERROR');
        $raw=file_get_contents('php://input',false,null,0,8193);
        if (!is_string($raw) || strlen($raw)>8192) throw new HttpException(400,'VALIDATION_ERROR');
        try { $value=json_decode($raw,true,16,JSON_THROW_ON_ERROR); }
        catch (JsonException) { throw new HttpException(400,'VALIDATION_ERROR'); }
        if (!is_array($value) || array_is_list($value)) throw new HttpException(400,'VALIDATION_ERROR');
        return $value;
    };
    $write=static function () {
        $user=Authenticate::user();
        Session::checkCsrf();
        Catalog::authorize($user,true);
    };
    if ($activate) {
        if (!in_array($resource,['academic-years','semesters'],true)) return [];
        return ['POST'=>static function () use($resource,$id,$write): array {
            $write();
            return [200,'ok','Đã chọn hiện hành',['item'=>Catalog::activate($resource,$id)]];
        }];
    }
    if ($id!==null) {
        return [
            'GET'=>static function () use($resource,$id): array {
                $user=Authenticate::user();$full=Catalog::authorize($user,false);
                return [200,'ok','Chi tiết danh mục',['item'=>Catalog::get($resource,$id,$full)]];
            },
            'PATCH'=>static function () use($resource,$id,$write,$input): array {
                $write();
                return [200,'ok','Đã cập nhật danh mục',['item'=>Catalog::save($resource,$id,$input())]];
            },
        ];
    }
    return [
        'GET'=>static function () use($resource): array {
            $user=Authenticate::user();$full=Catalog::authorize($user,false);
            return [200,'ok','Danh sách danh mục',Catalog::listing($resource,$_GET,$full)];
        },
        'POST'=>static function () use($resource,$write,$input): array {
            $write();
            return [201,'ok','Đã tạo danh mục',['item'=>Catalog::save($resource,null,$input())]];
        },
    ];
};
