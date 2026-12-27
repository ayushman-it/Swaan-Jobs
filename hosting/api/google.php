<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
function googleClient():string {
    if(!function_exists('curl_init')||!getenv('SWAAN_GOOGLE_CLIENT_SECRET'))return '';
    $client=(string)getenv('SWAAN_GOOGLE_CLIENT_ID');
    return preg_match('/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/D',$client)?$client:'';
}
function googleResponse(string $url,array $options):array {
    $h=curl_init($url);
    curl_setopt_array($h,$options+[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>10,CURLOPT_CONNECTTIMEOUT=>4]);
    $body=curl_exec($h);
    if(!$body||curl_getinfo($h,CURLINFO_HTTP_CODE)!==200)respond(401,['error'=>'Google sign-in failed. Please try again.']);
    return json_decode($body,true,16,JSON_THROW_ON_ERROR);
}
function googleLogin(string $code):string {
    $origin='https://swaanjobs.cuboidsoft.in';
    $client=googleClient();
    if(!$client||!$code||($_SERVER['HTTP_ORIGIN']??'')!==$origin)respond(403,['error'=>'Google sign-in is unavailable.']);
    $token=googleResponse('https://oauth2.googleapis.com/token',[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>http_build_query([
        'client_id'=>$client,'client_secret'=>getenv('SWAAN_GOOGLE_CLIENT_SECRET'),'code'=>$code,
        'grant_type'=>'authorization_code','redirect_uri'=>$origin
    ])]);
    if(empty($token['access_token']))respond(401,['error'=>'Google sign-in failed.']);
    $profile=googleResponse('https://openidconnect.googleapis.com/v1/userinfo',[CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$token['access_token']]]);
    $sub=$profile['sub']??'';
    $email=strtolower($profile['email']??'');
    if(!$sub||($profile['email_verified']??false)!==true||!filter_var($email,FILTER_VALIDATE_EMAIL))
        respond(403,['error'=>'Use a verified Google account.']);
    $db=authTables();
    $q=$db->prepare('SELECT owner FROM google_accounts WHERE subject=?');
    $q->execute([$sub]);
    if($id=$q->fetchColumn())return $id;
    $db->beginTransaction();
    $id=bin2hex(random_bytes(16));
    $add=$db->prepare('INSERT OR IGNORE INTO accounts(id,email,password_hash) VALUES(?,?,?)');
    $add->execute([$id,$email,password_hash(bin2hex(random_bytes(32)),PASSWORD_DEFAULT)]);
    if(!$add->rowCount()){
        $db->rollBack();
        respond(409,['error'=>'This email already has an account. Sign in with your password.']);
    }
    $name=trim($profile['name']??'');
    $db->prepare('INSERT INTO members(id,name) VALUES(?,?)')->execute([$id,$name&&strlen($name)<=100?$name:'Swaan member']);
    $db->prepare('INSERT INTO google_accounts VALUES(?,?)')->execute([$sub,$id]);
    $db->commit();
    return $id;
}
