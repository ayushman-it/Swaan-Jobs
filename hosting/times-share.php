<?php
declare(strict_types=1);
define('SWAAN_API',true);
require __DIR__.'/api/storage.php';
require __DIR__.'/api/public-share.php';
function respond(int $status,array $data):never{http_response_code($status);header('Content-Type: text/plain; charset=utf-8');echo $data['error']??'Post unavailable';exit;}
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=60');
$id=(string)($_GET['id']??'');
if(!preg_match('/^[1-9][0-9]{0,14}$/D',$id)){http_response_code(404);exit;}
try{$post=publicShareRow(db(),'times',$id);}catch(Throwable $e){error_log('Times public share unavailable: '.$e->getMessage());respond(503,['error'=>'Post temporarily unavailable']);}
if(!$post){http_response_code(404);exit('Post unavailable');}
$origin='https://cuboidsoft.in/swaanjobs';
$slug=trim(preg_replace('/[^a-z0-9]+/','-',strtolower((string)$post['title']))??'','-');
$slug=rtrim(substr($slug,0,72),'-')?:'post';
$url=$origin.'/times/'.$slug.'-'.$id;
$image=(string)($post['image']??'');
$valid=preg_match('~^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$~D',$image,$matches);
if(isset($_GET['image'])){
 if(!$valid){http_response_code(404);exit;}
 $bytes=base64_decode($matches[2],true);
 if($bytes===false||strlen($bytes)>500000){http_response_code(404);exit;}
 $info=@getimagesizefromstring($bytes);
 if(!$info||($info['mime']??'')!=='image/'.$matches[1]){http_response_code(404);exit;}
 header('Content-Type: '.$info['mime']);header('Content-Length: '.strlen($bytes));echo $bytes;exit;
}
$esc=static fn(string $v):string=>htmlspecialchars($v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
$title=(string)$post['title'].' | Swaan Times';
$body=trim(preg_replace('/\s+/u',' ',(string)$post['detail'])??'');
$desc=(string)$post['name'].' · '.(function_exists('mb_substr')?mb_substr($body,0,220):substr($body,0,220));
$target='/swaanjobs/';
header('Content-Type: text/html; charset=utf-8');
?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title><?=$esc($title)?></title><meta name="description" content="<?=$esc($desc)?>"><link rel="canonical" href="<?=$esc($url)?>"><meta property="og:type" content="article"><meta property="og:site_name" content="Swaan Times"><meta property="og:title" content="<?=$esc($title)?>"><meta property="og:description" content="<?=$esc($desc)?>"><meta property="og:url" content="<?=$esc($url)?>"><meta name="twitter:card" content="summary_large_image"><?php if($valid): ?><meta property="og:image" content="<?=$esc($origin.'/times/media/'.$id)?>"><meta property="og:image:alt" content="<?=$esc((string)$post['title'])?>"><meta name="twitter:image" content="<?=$esc($origin.'/times/media/'.$id)?>"><?php endif; ?></head><body style="margin:0;background:#f7f8f4;font:16px system-ui;color:#182018"><main style="max-width:680px;margin:24px auto;padding:24px;background:white;border-radius:16px"><p style="font-weight:800;color:#315b28">SWAAN TIMES</p><h1><?=$esc((string)$post['title'])?></h1><p><?=$esc((string)$post['name'])?></p><p style="white-space:pre-wrap;overflow-wrap:anywhere"><?=$esc((string)$post['detail'])?></p><?php if($valid): ?><img src="<?=$esc($origin.'/times/media/'.$id)?>" alt="" style="max-width:100%"><?php endif; ?><p><a href="<?=$esc($target)?>">Explore SWAAN Jobs</a></p></main></body></html>
