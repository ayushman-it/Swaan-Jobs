<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
define('SWAAN_API',true);
require __DIR__.'/storage.php';
require __DIR__.'/push.php';
pushRun(db());
