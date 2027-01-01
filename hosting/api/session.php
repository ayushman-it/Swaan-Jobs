<?php
declare(strict_types=1);

define('SWAAN_API',true);
require __DIR__.'/storage.php';
set_exception_handler(static function(Throwable $e):void{
    error_log('Swaan API: '.get_class($e).' code '.$e->getCode());
    respond(503,['error'=>'Storage unavailable']);
});
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
ini_set('display_errors', '0');

function respond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    header('Allow: GET, POST, PUT, DELETE');
    respond(405, ['error'=>'Method not allowed']);
}
if (($_SERVER['HTTP_X_SWAAN_PREVIEW'] ?? '') !== '1' ||
    ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    respond(403, ['error'=>'Same-origin preview only']);
}
$local = in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true);
if (!$local && empty($_SERVER['HTTPS'])) respond(403, ['error'=>'HTTPS required']);
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('SWAANPREVIEW');
session_set_cookie_params(['httponly'=>true,'secure'=>!$local,'samesite'=>'Strict','path'=>'/api/']);
if (!session_start()) respond(503, ['error'=>'Session unavailable']);

require __DIR__.'/mail.php';
require __DIR__.'/auth.php';
require __DIR__.'/google.php';
resumeDevice();
if(isset($_GET['public-directory'])){
 require __DIR__.'/public-directory.php';
 publicDirectory($method);
}
if(isset($_GET['public-share'])){
 require __DIR__.'/public-share.php';
 publicShareGet($method);
}
if(isset($_GET['assistant'])){
 $uid=$_SESSION['user']??'';
 if(!$uid||$uid==='demo') respond(401,['error'=>'Sign in first']);
 require __DIR__.'/assistant.php';
}
if (isset($_GET['times'])) {
    $uid=$_SESSION['user']??'';
    if (!$uid || $uid==='demo') respond(401,['error'=>'Sign in with a personal account']);
    require __DIR__.'/times.php';
    timesHandle($uid,$method);
}
if (isset($_GET['property'])) {
    respond(410,['error'=>'Property marketplace is no longer available']);
}
if (isset($_GET['gigs'])) {
    $uid=$_SESSION['user']??'';
    if (!$uid || $uid==='demo') respond(401,['error'=>'Sign in with a personal account']);
    require __DIR__.'/local-gigs.php';
    gigHandle($uid,$method);
}


if (isset($_GET['courses'])) {
    if (!isset($_SESSION['user'])) respond(401,['error'=>'Sign in first']);
    courses($_SESSION['user'],$method);
}
if (isset($_GET['work'])) {
    $uid=$_SESSION['user']??'';
    if (!$uid || $uid==='demo') respond(401,['error'=>'Sign in with a personal account']);
    require __DIR__.'/work.php';
}
if ($method === 'POST') {
    if (explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0] !== 'application/json') respond(415, ['error'=>'JSON required']);
    $input=json_decode(file_get_contents('php://input',false,null,0,8192),true,3);
    $attempts=array_filter($_SESSION['attempts'] ?? [], static fn($t)=>$t>time()-60);
    if (count($attempts)>=5) respond(429, ['error'=>'Try again in one minute']);
    $attempts[]=time();
    $_SESSION['attempts']=array_values($attempts);
    if(!is_array($input))respond(422,['error'=>'Invalid request']);
    $op=$input['action']??'';
    $code=is_string($input['code']??null)?$input['code']:'';
    if($op==='change-password'){
        $cur=is_string($input['currentPassword']??null)?$input['currentPassword']:'';
        $next=is_string($input['newPassword']??null)?$input['newPassword']:'';
        changeAccountPassword((string)($_SESSION['user']??''),$cur,$next);
    }
    if($op==='delete-account'){
        $pass=is_string($input['password']??null)?$input['password']:'';
        $confirm=is_string($input['confirm']??null)?$input['confirm']:'';
        deleteAccountData((string)($_SESSION['user']??''),$pass,$confirm);
    }
    if($op==='google'){
        db()->exec('CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL)');
        $id=googleLogin($code);
    } else {
    if(!in_array($op,['','request-code','reset','otp-login'],true))respond(422,['error'=>'Invalid request']);
    $email=is_string($input['email']??null)?strtolower(trim($input['email'])):'';
    if (!filter_var($email,FILTER_VALIDATE_EMAIL)) respond(422,['error'=>'Enter a valid email address']);
    if($op==='request-code')issueCode($email,(string)($input['purpose']??''));
    if($op==='otp-login'){
        if(!otpEnabled())respond(503,['error'=>'Email sign-in is not connected yet.']);
        if(!preg_match('/^[0-9]{6}$/D',$code))respond(422,['error'=>'Enter the six-digit code.']);
        $db=authTables();
        $db->exec('BEGIN IMMEDIATE');
        $id=verifyLoginCode($db,$email,$code);
        $db->exec('COMMIT');
    } else {
    $pass=$input['password']??'';
    if (!is_string($pass) || strlen($pass)>72 || str_contains($pass,"\0"))
        respond(422,['error'=>'Check email and password (maximum 72 bytes)']);
    if($op==='reset')resetPassword($email,$pass,$code);
    $db=authTables();
    $db->exec('CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL)');
    if (isset($input['name'])) {
        $name=is_string($input['name'])?trim($input['name']):'';
        if (!$name || strlen($name)>100 || strlen($pass)<10) respond(422,['error'=>'Enter a name and at least 10 password characters']);
        $id=bin2hex(random_bytes(16));
        $hash=password_hash($pass,PASSWORD_DEFAULT);
        $db->exec('BEGIN IMMEDIATE');
        if(!$local||otpEnabled())verifyCode($db,$email,'signup',$code);
        $add=$db->prepare('INSERT OR IGNORE INTO accounts(id,email,password_hash) VALUES(?,?,?)');
        $add->execute([$id,$email,$hash]);
        if (!$add->rowCount()) { $db->exec('ROLLBACK'); respond(409,['error'=>'Email already registered']); }
        $db->prepare('INSERT INTO members VALUES(?,?)')->execute([$id,$name]);
        $db->exec('COMMIT');
    } else {
        $login=$db->prepare('SELECT id,password_hash FROM accounts WHERE email=?');
        $login->execute([$email]);
        $row=$login->fetch();
        if (!$row || ($row['id']==='demo'&&!testMailbox()) || !password_verify($pass,$row['password_hash'])) respond(401,['error'=>'Incorrect email or password']);
        $id=$row['id'];
    }
    }
    }
    if (!session_regenerate_id(true)) respond(503,['error'=>'Session unavailable']);
    $_SESSION=[];
    rememberDevice($id);
}
if ($method === 'DELETE') {
    forgetDevice();
    $_SESSION = [];
    session_destroy();
    setcookie(session_name(), '', ['expires'=>1,'path'=>'/api/','httponly'=>true,'secure'=>!$local,'samesite'=>'Strict']);
    respond(200, ['state'=>null]);
}
if ($method === 'PUT') {
    if (!isset($_SESSION['user'])) respond(401, ['error'=>'Sign in first']);
    if (explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0] !== 'application/json') respond(415, ['error'=>'JSON required']);
    $body = file_get_contents('php://input', false, null, 0, 262145);
    if (strlen($body)>262144) respond(413, ['error'=>'Too large']);
    $data = json_decode($body, true, 6);
    $invalid = static fn()=>respond(422, ['error'=>'Invalid preview data']);
    if (!is_array($data) || array_diff(array_keys($data),['city','saved','vacancy','applications','forms','statuses','messages','coupon','plus','job']) ||
        !in_array($data['city'] ?? null, ['Hyderabad','Bilaspur','Bengaluru'], true) ||
        !in_array($data['vacancy'] ?? null, ['Open','Removed','Paused','Filled'], true) ||
        !is_array($data['saved'] ?? null) || !array_is_list($data['saved']) ||
        !is_array($data['applications'] ?? null)) $invalid();
    $validId = static fn($id)=>is_int($id) && $id>=0 && $id<19;
    foreach ($data['saved'] as $id) if (!$validId($id)) $invalid();
    foreach ($data['applications'] as $id=>$status) {
        if (!$validId($id) || !is_string($status) || strlen($status)>255 ||
            ($status!=='Withdrawn' && !preg_match('/^Applied · [^\x00-\x1f\x7f]+$/uD',$status))) $invalid();
    }
    $data['saved']=array_values(array_unique($data['saved']));
    $data['applications']=(object)$data['applications'];
    foreach (['statuses','messages','forms'] as $field) {
        if (!isset($data[$field])) continue;
        if (!is_array($data[$field]) || count($data[$field])>500) $invalid();
        foreach ($data[$field] as $key=>$value) {
            if ($field==='forms') {
                if (!is_array($value) || !preg_match('/^[a-z0-9-]+$/D',(string)$key)) $invalid();
                foreach ($value as $label=>$text) {
                    if (preg_match('/password|email|phone|mfa|registration|proof|representative|payment method/i',$label) ||
                        !is_string($text) || strlen($text)>8192) $invalid();
                }
                $data['forms'][$key]=(object)$value;
            } elseif (!is_string($value) || strlen($value)>8192) $invalid();
        }
        if ($field!=='messages') $data[$field]=(object)$data[$field];
        elseif (!array_is_list($data[$field])) $invalid();
    }
    if (!$validId($data['job']??0) || !is_bool($data['coupon']??false) || !is_bool($data['plus']??false)) $invalid();
    $save=db()->prepare('UPDATE accounts SET state=?, revision=revision+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?');
    $save->execute([json_encode($data,JSON_THROW_ON_ERROR),$_SESSION['user'],(int)($_SERVER['HTTP_X_SWAAN_REVISION']??0)]);
    if (!$save->rowCount()) respond(409,['error'=>'Reload to see changes from another session']);
}
$user=$_SESSION['user'] ?? null;
$result=null;
$revision=0;
if ($user) {
    $load=db()->prepare('SELECT state,revision FROM accounts WHERE id=?');
    $load->execute([$user]);
    $record=$load->fetch(PDO::FETCH_ASSOC);
    $result=json_decode($record['state']??'null');
    $revision=(int)$record['revision'];
}
if (!session_write_close()) respond(503, ['error'=>'Session unavailable']);
respond(200, navigationIdentity((string)$user)+['otp'=>otpEnabled(),'googleClient'=>googleClient(),'state'=>$result,'user'=>$user,'revision'=>$revision]);
