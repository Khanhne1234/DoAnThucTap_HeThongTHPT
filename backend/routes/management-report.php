<?php
declare(strict_types=1);
use App\Http\Middleware\Authenticate;
use App\Modules\Reports\ManagementReport;
return static function(string $path): array {
    if($path==='/api/management-report/options')return ['GET'=>static fn()=>[200,'ok','Report options',ManagementReport::options(Authenticate::user())]];
    if($path==='/api/management-report')return ['GET'=>static fn()=>[200,'ok','Management report',ManagementReport::report(Authenticate::user(),$_GET)]];
    return [];
};
