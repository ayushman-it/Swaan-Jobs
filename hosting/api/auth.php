<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

function authTables(): PDO {
    $db=db();
    $db->exec('CREATE TABLE IF NOT EXISTS logins (digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS login_owner ON logins(owner);
        CREATE TABLE IF NOT EXISTS revoked_legacy (owner TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS email_challenges (email TEXT, purpose TEXT, session TEXT, digest TEXT, issued INTEGER, attempts INTEGER, PRIMARY KEY(email,purpose));
        CREATE TABLE IF NOT EXISTS mail_limits (address TEXT, minute INTEGER, requests INTEGER, PRIMARY KEY(address,minute));
        CREATE TABLE IF NOT EXISTS google_accounts (subject TEXT PRIMARY KEY, owner TEXT UNIQUE)');
    return $db;
}
function deviceCookie(string $token,int $expires):void {
    global $local;
    setcookie('SWAANDEVICE',$token,['expires'=>$expires,'httponly'=>true,'secure'=>!$local,'path'=>'/api/','samesite'=>'Strict']);
}
function forgetDevice():void {
    $digest=$_SESSION['device']??hash('sha256',$_COOKIE['SWAANDEVICE']??'');
    authTables()->prepare('DELETE FROM logins WHERE digest=?')->execute([$digest]);
    unset($_SESSION['device'],$_SESSION['user']);
    deviceCookie('',1);
}
function rememberDevice(string $owner):void {
    $db=authTables();
    if(isset($_COOKIE['SWAANDEVICE']))$db->prepare('DELETE FROM logins WHERE digest=?')->execute([hash('sha256',$_COOKIE['SWAANDEVICE'])]);
    $token=bin2hex(random_bytes(32));
    $expires=time()+14*86400;
    $digest=hash('sha256',$token);
    $db->prepare('DELETE FROM logins WHERE expires<=?')->execute([time()]);
    $db->prepare('INSERT INTO logins VALUES(?,?,?)')->execute([$digest,$owner,$expires]);
    $_SESSION['device']=$digest;
    $_SESSION['user']=$owner;
    deviceCookie($token,$expires);
}
function resumeDevice():void {
    $cookie=$_COOKIE['SWAANDEVICE']??'';
    if(!$cookie&&!isset($_SESSION['user']))return;
    $db=authTables();
    if(!$cookie&&!isset($_SESSION['device'])&&isset($_SESSION['user'])){
        $q=$db->prepare('SELECT owner FROM revoked_legacy WHERE owner=?');
        $q->execute([$_SESSION['user']]);
        if(!$q->fetchColumn())rememberDevice($_SESSION['user']);
        else unset($_SESSION['user']);
        return;
    }
    $digest=$cookie?hash('sha256',$cookie):($_SESSION['device']??'');
    $q=$db->prepare('SELECT owner FROM logins WHERE digest=? AND expires>?');
    $q->execute([$digest,time()]);
    $owner=$q->fetchColumn();
    if(!$owner){
        unset($_SESSION['device'],$_SESSION['user']);
        if($cookie)deviceCookie('',1);
        return;
    }
    if(($_SESSION['user']??null)!==$owner){
        if(!session_regenerate_id(true))respond(503,['error'=>'Session unavailable']);
        $_SESSION=[];
    }
    $_SESSION['device']=$digest;
    $_SESSION['user']=$owner;
}
function testMailbox():bool {
    global $local;
    return $local && PHP_SAPI==='cli-server' && getenv('SWAAN_TEST_MAILBOX')==='1';
}
function otpEnabled():bool {
    return testMailbox() || mailConfig()!==null || (getenv('SWAAN_OTP_ENABLED')==='1' && function_exists('mail') &&
        filter_var(getenv('SWAAN_OTP_FROM'),FILTER_VALIDATE_EMAIL));
}
function issueCode(string $email,string $purpose):never {
    if(!otpEnabled())respond(503,['error'=>'Email verification is not connected yet.']);
    if(!in_array($purpose,['signup','reset','login'],true))respond(422,['error'=>'Invalid request']);
    $db=authTables();
    $now=time();
    $session=hash('sha256',session_id());
    $db->exec('BEGIN IMMEDIATE');
    $db->prepare('DELETE FROM email_challenges WHERE issued<?')->execute([$now-600]);
    $db->prepare('DELETE FROM mail_limits WHERE minute<?')->execute([$now-3600]);
    $ip=hash('sha256',$_SERVER['REMOTE_ADDR']);
    $q=$db->prepare('SELECT SUM(requests) FROM mail_limits WHERE address=?');
    $q->execute([$ip]);
    if((int)$q->fetchColumn()>=20)respond(429,['error'=>'Please try again later.']);
    $q=$db->prepare('SELECT issued FROM email_challenges WHERE email=? AND purpose=?');
    $q->execute([$email,$purpose]);
    if((int)$q->fetchColumn()>$now-60)respond(429,['error'=>'Wait a minute before sending another code.']);
    $db->prepare('INSERT INTO mail_limits VALUES(?,?,1) ON CONFLICT(address,minute) DO UPDATE SET requests=requests+1')->execute([$ip,$now]);
    $code=(string)random_int(100000,999999);
    $db->prepare('INSERT OR REPLACE INTO email_challenges VALUES(?,?,?,?,?,0)')->execute([$email,$purpose,$session,password_hash($code,PASSWORD_DEFAULT),$now]);
    $db->exec('COMMIT');
    $q=$db->prepare('SELECT id FROM accounts WHERE email=?');
    $q->execute([$email]);
    $owner=$q->fetchColumn();
    if(($purpose==='signup'&&!$owner)||(($purpose==='reset'||$purpose==='login')&&$owner&&$owner!=='demo')){
        if(testMailbox())file_put_contents(storage().'/test-mail.txt',$code,LOCK_EX);
        else {
            $action=$purpose==='reset'?'reset your password':($purpose==='login'?'sign in to your account':'verify your email');
            $subject='Swaan Jobs verification code';
            $message="Use $code to $action on Swaan Jobs. It expires in 10 minutes. Do not share this code. If you did not request it, ignore this email.";
            $smtp=mailConfig();
            if($smtp!==null){
                $sent=sendSmtpMail($smtp,$email,$subject,$message);
            } else {
                $sent=mail($email,$subject,$message,'From: '.getenv('SWAAN_OTP_FROM'));
            }
            if(!$sent)error_log('Swaan Jobs mail transport failed');
        }
    }
    respond(200,['requested'=>true]);
}
function verifyCode(PDO $db,string $email,string $purpose,string $code):void {
    $q=$db->prepare('SELECT digest FROM email_challenges WHERE email=? AND purpose=? AND session=? AND issued>? AND attempts<5');
    $q->execute([$email,$purpose,hash('sha256',session_id()),time()-600]);
    $digest=$q->fetchColumn();
    if(!$digest||!password_verify($code,$digest)){
        if($digest)$db->prepare('UPDATE email_challenges SET attempts=attempts+1 WHERE email=? AND purpose=?')->execute([$email,$purpose]);
        $db->exec('COMMIT');
        respond(422,['error'=>'Invalid or expired code. Request a new code if needed.']);
    }
    $db->prepare('DELETE FROM email_challenges WHERE email=?')->execute([$email]);
}
function verifyLoginCode(PDO $db,string $email,string $code):string {
    verifyCode($db,$email,'login',$code);
    $q=$db->prepare("SELECT id FROM accounts WHERE email=? AND id<>'demo'");
    $q->execute([$email]);
    $id=$q->fetchColumn();
    if(!$id){
        $db->exec('COMMIT');
        respond(422,['error'=>'Invalid or expired code. Request a new code if needed.']);
    }
    return (string)$id;
}
function resetPassword(string $email,string $password,string $code):never {
    if(!otpEnabled())respond(503,['error'=>'Email recovery is not connected yet.']);
    if(strlen($password)<10)respond(422,['error'=>'Use at least 10 characters.']);
    $db=authTables();
    $db->exec('BEGIN IMMEDIATE');
    verifyCode($db,$email,'reset',$code);
    $q=$db->prepare("SELECT id FROM accounts WHERE email=? AND id<>'demo'");
    $q->execute([$email]);
    $id=$q->fetchColumn();
    if(!$id)respond(422,['error'=>'Invalid or expired code.']);
    $db->prepare('UPDATE accounts SET password_hash=? WHERE id=?')->execute([password_hash($password,PASSWORD_DEFAULT),$id]);
    $db->prepare('DELETE FROM logins WHERE owner=?')->execute([$id]);
    $db->prepare('INSERT OR IGNORE INTO revoked_legacy VALUES(?)')->execute([$id]);
    $db->exec('COMMIT');
    respond(200,['reset'=>true]);
}
