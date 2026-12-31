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
    if(($_SESSION['user']??'')==='demo'&&!testMailbox()){forgetDevice();return;}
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
    if($owner==='demo'&&!testMailbox()){$db->prepare('DELETE FROM logins WHERE owner=?')->execute(['demo']);$owner=false;}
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
            $subject='Your Swaan Jobs verification code';
            $message="Use $code to $action on Swaan Jobs. It expires in 10 minutes. Do not share this code. If you did not request it, ignore this email.";
            $html=otpEmailHtml($code,$action);
            $smtp=mailConfig();
            if($smtp!==null){
                $sent=sendSmtpMail($smtp,$email,$subject,$message,$html);
            } else {
                [$headers,$mimeBody]=mailMime($message,$html);
                $sent=mail($email,$subject,$mimeBody,'From: '.getenv('SWAAN_OTP_FROM')."\r\nMIME-Version: 1.0\r\n".$headers);
            }
            if(!$sent){
                error_log('Swaan Jobs mail transport failed');
                $db->prepare('DELETE FROM email_challenges WHERE email=? AND purpose=? AND session=? AND issued=?')->execute([$email,$purpose,$session,$now]);
                respond(503,['error'=>'Verification email could not be sent. Please retry later.']);
            }
        }
    }
    respond(200,['requested'=>true]);
}
function verifyCode(PDO $db,string $email,string $purpose,string $code):void {
    $q=$db->prepare('SELECT digest,issued,attempts FROM email_challenges WHERE email=? AND purpose=? AND session=?');
    $q->execute([$email,$purpose,hash('sha256',session_id())]);
    $challenge=$q->fetch(PDO::FETCH_ASSOC);
    $error=null;
    if(!$challenge)$error='Verification session not found. Request a new code in this app or browser.';
    elseif((int)$challenge['issued']<=time()-600)$error='Verification code has expired. Request a new code.';
    elseif((int)$challenge['attempts']>=5)$error='Too many code attempts. Request a new code.';
    elseif(!preg_match('/^[0-9]{6}$/D',$code)||!password_verify($code,$challenge['digest'])){
        $db->prepare('UPDATE email_challenges SET attempts=attempts+1 WHERE email=? AND purpose=? AND session=?')->execute([$email,$purpose,hash('sha256',session_id())]);
        $error='Verification code is incorrect. Enter the latest email code.';
    }
    if($error!==null){$db->exec('COMMIT');respond(422,['error'=>$error]);}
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
function tableExists(PDO $db,string $table):bool {
    $q=$db->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
    $q->execute([$table]);
    return (bool)$q->fetchColumn();
}
function changeAccountPassword(string $uid,string $current,string $next):never {
    if(!$uid||$uid==='demo')respond(401,['error'=>'Sign in with a personal account']);
    if(strlen($next)<10||strlen($next)>72||str_contains($next,"\0"))respond(422,['error'=>'New password must be 10 to 72 characters']);
    $db=authTables();
    $q=$db->prepare('SELECT password_hash FROM accounts WHERE id=?');
    $q->execute([$uid]);
    $hash=$q->fetchColumn();
    if(!$hash||!password_verify($current,(string)$hash))respond(401,['error'=>'Current password is incorrect']);
    $db->exec('BEGIN IMMEDIATE');
    $db->prepare('UPDATE accounts SET password_hash=? WHERE id=?')->execute([password_hash($next,PASSWORD_DEFAULT),$uid]);
    $currentDevice=$_SESSION['device']??'';
    $db->prepare('DELETE FROM logins WHERE owner=? AND digest<>?')->execute([$uid,$currentDevice]);
    $db->prepare('INSERT OR IGNORE INTO revoked_legacy VALUES(?)')->execute([$uid]);
    $db->exec('COMMIT');
    respond(200,['changed'=>true]);
}
function deleteAccountData(string $uid,string $password,string $confirm):never {
    if(!$uid||$uid==='demo')respond(401,['error'=>'Sign in with a personal account']);
    if(trim($confirm)!=='DELETE')respond(422,['error'=>'Type DELETE to confirm account deletion']);
    $db=authTables();
    $q=$db->prepare('SELECT email,password_hash FROM accounts WHERE id=?');
    $q->execute([$uid]);
    $acc=$q->fetch(PDO::FETCH_ASSOC);
    if(!$acc||!password_verify($password,(string)$acc['password_hash']))respond(401,['error'=>'Password is incorrect']);
    // Collect uploaded course files before removing rows.
    $courseIds=[];
    if(tableExists($db,'courses')){
        $cq=$db->prepare('SELECT id FROM courses WHERE owner=?');
        $cq->execute([$uid]);
        $courseIds=$cq->fetchAll(PDO::FETCH_COLUMN);
    }
    $db->exec('BEGIN IMMEDIATE');
    if(tableExists($db,'entries')){
        $eq=$db->prepare('SELECT id FROM entries WHERE owner=?');
        $eq->execute([$uid]);
        $entryIds=$eq->fetchAll(PDO::FETCH_COLUMN);
        if($entryIds){
            $in=implode(',',array_fill(0,count($entryIds),'?'));
            foreach(['media'=>'entry','job_info'=>'job','job_map'=>'job','listing_contact'=>'entry','portfolio'=>'profile','profile_visibility'=>'profile','career_settings'=>'profile','career_labels'=>'profile','profile_details'=>'profile','individual_jobs'=>'job','bookmarks'=>'job','candidates'=>'job','decisions'=>'job','submissions'=>'job'] as $tbl=>$col){
                if(tableExists($db,$tbl))$db->prepare("DELETE FROM $tbl WHERE $col IN ($in)")->execute($entryIds);
            }
        }
        $db->prepare('DELETE FROM entries WHERE owner=?')->execute([$uid]);
    }
    // Remove local-service personal data and dependent reviews/reports.
    if(tableExists($db,'local_reviews')){
        foreach(['local_review_reports','local_review_hidden'] as $table){
            if(tableExists($db,$table))$db->prepare("DELETE FROM $table WHERE review IN (SELECT id FROM local_reviews WHERE customer=? OR worker=?)")->execute([$uid,$uid]);
        }
        $db->prepare('DELETE FROM local_reviews WHERE customer=? OR worker=?')->execute([$uid,$uid]);
    }
    if(tableExists($db,'local_review_reports'))$db->prepare('DELETE FROM local_review_reports WHERE reporter=?')->execute([$uid]);
    if(tableExists($db,'local_review_hidden'))$db->prepare('UPDATE local_review_hidden SET moderator=? WHERE moderator=?')->execute(['deleted',$uid]);
    if(tableExists($db,'local_bookings'))$db->prepare('DELETE FROM local_bookings WHERE customer=? OR worker=?')->execute([$uid,$uid]);
    if(tableExists($db,'public_entity_ids')){
        $db->prepare("DELETE FROM public_entity_ids WHERE kind IN ('user','company') AND entity=?")->execute([$uid]);
        if(!empty($entryIds)){$in=implode(',',array_fill(0,count($entryIds),'?'));$db->prepare("DELETE FROM public_entity_ids WHERE kind IN ('job','profile','skill','product') AND entity IN ($in)")->execute($entryIds);}
    }
    if(tableExists($db,'times_posts')){
        if(tableExists($db,'times_comment_reports'))$db->prepare('DELETE FROM times_comment_reports WHERE owner=? OR comment IN (SELECT id FROM times_comments WHERE owner=? OR post IN (SELECT id FROM times_posts WHERE owner=?))')->execute([$uid,$uid,$uid]);
        foreach(['times_shares','times_reactions','times_saved','times_comments','times_reports'] as $table)if(tableExists($db,$table))$db->prepare("DELETE FROM $table WHERE owner=? OR post IN (SELECT id FROM times_posts WHERE owner=?)")->execute([$uid,$uid]);
        $db->prepare('DELETE FROM times_posts WHERE owner=?')->execute([$uid]);
    }
    if(tableExists($db,'times_subscriptions'))$db->prepare('DELETE FROM times_subscriptions WHERE owner=? OR peer=?')->execute([$uid,$uid]);
    $byOwner=[
        'google_photos'=>'owner','times_quota'=>'owner','property_listings'=>'owner','local_gig_profiles'=>'owner','local_gig_setup'=>'owner','local_gig_proofs'=>'owner','local_public_ids'=>'owner','assistant_quota'=>'owner',
        'companies'=>'owner','availability'=>'owner','avatars'=>'owner','showcase'=>'owner','career_account'=>'owner',
        'custom_categories'=>'owner','bookmarks'=>'owner','saved_people'=>'owner','courses'=>'owner',
        'push_devices'=>'owner','user_locations'=>'owner','logins'=>'owner','google_accounts'=>'owner',
        'revoked_legacy'=>'owner','messaging_access'=>'owner','lifetime_premium'=>'owner','profile_boost'=>'owner',
        'vacancy_boost'=>'owner','accounts'=>'id','members'=>'id',
    ];
    foreach($byOwner as $tbl=>$col){
        if(tableExists($db,$tbl))$db->prepare("DELETE FROM $tbl WHERE $col=?")->execute([$uid]);
    }
    if(tableExists($db,'follows'))$db->prepare('DELETE FROM follows WHERE owner=? OR peer=?')->execute([$uid,$uid]);
    if(tableExists($db,'saved_people'))$db->prepare('DELETE FROM saved_people WHERE peer=?')->execute([$uid]);
    if(tableExists($db,'chat_state'))$db->prepare('DELETE FROM chat_state WHERE owner=? OR peer=?')->execute([$uid,$uid]);
    if(tableExists($db,'spam_reports'))$db->prepare('DELETE FROM spam_reports WHERE owner=? OR peer=?')->execute([$uid,$uid]);
    if(tableExists($db,'messages'))$db->prepare('DELETE FROM messages WHERE sender=? OR recipient=?')->execute([$uid,$uid]);
    if(tableExists($db,'events'))$db->prepare('DELETE FROM events WHERE recipient=? OR actor=?')->execute([$uid,$uid]);
    if(tableExists($db,'candidates'))$db->prepare('DELETE FROM candidates WHERE applicant=?')->execute([$uid]);
    if(tableExists($db,'decisions'))$db->prepare('DELETE FROM decisions WHERE applicant=?')->execute([$uid]);
    if(tableExists($db,'submissions'))$db->prepare('DELETE FROM submissions WHERE applicant=?')->execute([$uid]);
    if(tableExists($db,'radar_matches'))$db->prepare('DELETE FROM radar_matches WHERE recruiter=? OR candidate=?')->execute([$uid,$uid]);
    if(tableExists($db,'user_blocks'))$db->prepare('DELETE FROM user_blocks WHERE owner=? OR peer=?')->execute([$uid,$uid]);
    if(tableExists($db,'email_challenges')&&!empty($acc['email']))$db->prepare('DELETE FROM email_challenges WHERE email=?')->execute([strtolower((string)$acc['email'])]);
    $db->exec('COMMIT');
    foreach($courseIds as $cid){
        if(is_string($cid)&&preg_match('/^[a-f0-9]{32}$/D',$cid))@unlink(storage().'/'.$cid.'.bin');
    }
    unset($_SESSION['device'],$_SESSION['user']);
    deviceCookie('',1);
    $_SESSION=[];
    session_destroy();
    global $local;
    setcookie(session_name(),'',['expires'=>1,'path'=>'/api/','httponly'=>true,'secure'=>!$local,'samesite'=>'Strict']);
    respond(200,['deleted'=>true]);
}

// Only the signed-in account's own photo and initials are returned.
function navigationIdentity(string $uid,bool $photo=true):array{
    if(!$uid||$uid==='demo')return ['navAvatar'=>'','navInitials'=>''];
    $db=db();
    $q=$db->prepare('SELECT a.email,m.name FROM accounts a LEFT JOIN members m ON m.id=a.id WHERE a.id=?');$q->execute([$uid]);$person=$q->fetch(PDO::FETCH_ASSOC);
    if(!$person)return ['navAvatar'=>'','navInitials'=>''];
    $source=trim((string)($person['name']??''));if($source==='')$source=explode('@',(string)$person['email'])[0];
    preg_match_all('/(?:^|[\s._-])([\p{L}\p{N}])/u',$source,$matches);$initials=implode('',array_slice($matches[1]??[],0,2));
    $result=['navInitials'=>strtoupper($initials?:'S')];
    if(!$photo)return $result;
    $image='';
    if(tableExists($db,'avatars')){$q=$db->prepare('SELECT image FROM avatars WHERE owner=?');$q->execute([$uid]);$value=(string)$q->fetchColumn();if(str_starts_with($value,'data:image/')&&strlen($value)<=200000)$image=$value;}
    if(!$image&&tableExists($db,'google_photos')){$q=$db->prepare('SELECT url FROM google_photos WHERE owner=?');$q->execute([$uid]);$value=(string)$q->fetchColumn();if(preg_match('~^https://lh[0-9]+\.googleusercontent\.com/[^\s]+$~D',$value))$image=$value;}
    return $result+['navAvatar'=>$image];
}
