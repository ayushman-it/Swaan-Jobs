<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
if ($method!=='POST') respond(405,['error'=>'Method not allowed']);
if (explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json') respond(415,['error'=>'JSON required']);
$key=getenv('GROQ_API_KEY');
if (!$key) {
    $secret=storage().'/groq-key.txt';
    if (is_file($secret) && !is_link($secret) && is_readable($secret)) {
        $key=trim((string)file_get_contents($secret,false,null,0,1024));
    }
}
if (!is_string($key) || !preg_match('/^gsk_[A-Za-z0-9_-]+$/D',$key)) $key=false;
if (!$key || !function_exists('curl_init')) respond(503,['error'=>'Vayu is not configured yet.']);
$raw=file_get_contents('php://input',false,null,0,8193);
$p=json_decode($raw,true);
if(strlen($raw)>8192||!is_array($p)||!is_string($p['message']??null)||!trim($p['message'])||strlen($p['message'])>2000) respond(422,['error'=>'Enter a message up to 2000 bytes']);
$db=db();
$db->exec('CREATE TABLE IF NOT EXISTS assistant_quota (owner TEXT PRIMARY KEY, bucket INTEGER NOT NULL, used INTEGER NOT NULL)');
$bucket=intdiv(time(),3600);
$db->exec('BEGIN IMMEDIATE');
$q=$db->prepare('INSERT INTO assistant_quota VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET used=CASE WHEN bucket=excluded.bucket THEN used+1 ELSE 1 END,bucket=excluded.bucket');
$q->execute([$uid,$bucket]);
$q=$db->prepare('SELECT used FROM assistant_quota WHERE owner=?');$q->execute([$uid]);$used=(int)$q->fetchColumn();
$db->exec('COMMIT');
if($used>20) respond(429,['error'=>'Hourly AI limit reached. Try again later.']);
session_write_close();
$system='You are Vayu, the Swaan Jobs help assistant. Reply in the user language (Hindi, Hinglish or English). Explain Home, Explore, Job Map, Inbox, Profile, job profiles, vacancy posting and Swaan Local. Local professionals need ID approval before going online. Explain that platform features are free but providers may charge. You have no live search or write tools in this version. Never invent listings, ratings, verification status or claim to perform actions. Never request passwords, OTP, identity documents or API keys. Give concise navigation instructions.';
$ch=curl_init('https://api.groq.com/openai/v1/chat/completions');
curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>25,CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$key,'Content-Type: application/json'],CURLOPT_POSTFIELDS=>json_encode(['model'=>getenv('GROQ_MODEL')?:'llama-3.3-70b-versatile','messages'=>[['role'=>'system','content'=>$system],['role'=>'user','content'=>$p['message']]],'max_tokens'=>600,'temperature'=>0.3],JSON_THROW_ON_ERROR)]);
$out=curl_exec($ch);$status=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
$d=is_string($out)?json_decode($out,true):null;
$reply=$d['choices'][0]['message']['content']??null;
if($status!==200||!is_string($reply)) respond(503,['error'=>'AI temporarily unavailable. Please retry.']);
respond(200,['reply'=>$reply]);
