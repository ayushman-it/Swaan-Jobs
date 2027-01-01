<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
$db=db();
$db->exec("CREATE TABLE IF NOT EXISTS entries (
 id INTEGER PRIMARY KEY, owner TEXT, kind TEXT, title TEXT, detail TEXT, city TEXT, removed INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS entry_publication(entry INTEGER PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TRIGGER IF NOT EXISTS entry_publication_insert AFTER INSERT ON entries WHEN NEW.kind='job' BEGIN INSERT OR REPLACE INTO entry_publication(entry,created) VALUES(NEW.id,CURRENT_TIMESTAMP); END;
 CREATE TRIGGER IF NOT EXISTS entry_publication_delete AFTER DELETE ON entries BEGIN DELETE FROM entry_publication WHERE entry=OLD.id; END;
 CREATE TABLE IF NOT EXISTS companies (owner TEXT PRIMARY KEY, info TEXT NOT NULL, logo TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS job_map (job INTEGER PRIMARY KEY, category TEXT, lat REAL, lon REAL);
 CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, recipient TEXT, actor TEXT, action TEXT, job INTEGER, seen INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS media (
 entry INTEGER, kind TEXT, mime TEXT, content BLOB, PRIMARY KEY(entry,kind));
 CREATE TABLE IF NOT EXISTS bookmarks (owner TEXT, job INTEGER, PRIMARY KEY(owner,job));
 CREATE TABLE IF NOT EXISTS job_info (job INTEGER PRIMARY KEY, pay TEXT, schedule TEXT, experience TEXT, skills TEXT);
 CREATE TABLE IF NOT EXISTS follows (owner TEXT, peer TEXT, PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS hiring_messages(message INTEGER PRIMARY KEY,job INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS match_event_lookup ON events(recipient,job,action);
 CREATE TABLE IF NOT EXISTS lifetime_premium(owner TEXT PRIMARY KEY, featured INTEGER UNIQUE);
 CREATE TABLE IF NOT EXISTS vacancy_boost(job INTEGER NOT NULL,owner TEXT NOT NULL,started INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS boost_job ON vacancy_boost(job,expires);
 CREATE INDEX IF NOT EXISTS boost_owner ON vacancy_boost(owner,started);
 CREATE TABLE IF NOT EXISTS profile_boost(owner TEXT PRIMARY KEY, profile INTEGER);
 CREATE TABLE IF NOT EXISTS listing_contact(entry INTEGER PRIMARY KEY,phone TEXT,whatsapp TEXT,note TEXT);
 CREATE TABLE IF NOT EXISTS messaging_access (owner TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS introductions (job INTEGER, applicant TEXT, message INTEGER UNIQUE, PRIMARY KEY(job,applicant));
 CREATE TABLE IF NOT EXISTS availability (owner TEXT PRIMARY KEY, active INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS avatars (owner TEXT PRIMARY KEY, image TEXT);
 CREATE TABLE IF NOT EXISTS individual_jobs (job INTEGER PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS showcase (owner TEXT PRIMARY KEY, profile INTEGER UNIQUE);
 CREATE TABLE IF NOT EXISTS profile_visibility (profile INTEGER PRIMARY KEY, visible INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS career_labels (profile INTEGER PRIMARY KEY, headline TEXT, certificates TEXT);
 CREATE TABLE IF NOT EXISTS profile_details (profile INTEGER PRIMARY KEY, achievements TEXT NOT NULL DEFAULT '', resume_public INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS portfolio (profile INTEGER PRIMARY KEY, availability TEXT, projects TEXT);
 CREATE TABLE IF NOT EXISTS saved_people (owner TEXT, peer TEXT, PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS chat_state (owner TEXT, peer TEXT, folder TEXT DEFAULT 'Inbox', cleared INTEGER DEFAULT 0, PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS spam_reports (owner TEXT, peer TEXT, message INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(owner,peer,message));
 CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, sender TEXT, recipient TEXT, body TEXT, sent TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS decisions (job INTEGER, applicant TEXT, status TEXT, PRIMARY KEY(job,applicant));
 CREATE TABLE IF NOT EXISTS candidates (job INTEGER, applicant TEXT, profile INTEGER, PRIMARY KEY(job,applicant));
 CREATE INDEX IF NOT EXISTS received ON messages(recipient,sender,id);
 CREATE INDEX IF NOT EXISTS authored ON entries(owner,kind);
 CREATE INDEX IF NOT EXISTS application_events ON events(job,recipient,actor,action,id);");
$db->exec('INSERT OR IGNORE INTO profile_visibility(profile,visible) SELECT profile,1 FROM showcase');
function queryWork(string $sql,...$args): PDOStatement {
    $q=db()->prepare($sql);
    $q->execute($args);
    return $q;
}
require_once __DIR__.'/premium.php';
premiumSchema($db);
require_once __DIR__.'/career.php';
careerSchema($db);
function mutualChat(string $a,string $b):bool{
    return !blockedPair($a,$b)&&queryWork("SELECT COUNT(*) FROM follows WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)",$a,$b,$b,$a)->fetchColumn()==2
        && !queryWork("SELECT 1 FROM messages m WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND (EXISTS(SELECT 1 FROM hiring_messages WHERE message=m.id) OR EXISTS(SELECT 1 FROM introductions WHERE message=m.id))",$a,$b,$b,$a)->fetchColumn();
}
// Only a trusted billing process can grant access. Never use editable preview state.
function storeProfileFile(int $id,string $kind,?array $file): void {
    if (!$file || $file['error']!==UPLOAD_ERR_OK || $file['size']>2097152 || !is_uploaded_file($file['tmp_name']))
        respond(413,['error'=>'Choose a file up to 2 MB']);
    $path=$file['tmp_name'];
    $mime=(new finfo(FILEINFO_MIME_TYPE))->file($path);
    $bytes=file_get_contents($path);
    if ($kind==='resume') {
        $mime=resumeFormat($path,$bytes,$mime);
    } else {
        $size=@getimagesize($path);
        if (!in_array($mime,['image/png','image/jpeg'],true) || !$size || $size[0]*$size[1]>16000000)
            respond(415,['error'=>'Choose a PNG or JPEG up to 16 megapixels']);
    }
    $q=db()->prepare('INSERT OR REPLACE INTO media VALUES(?,?,?,?)');
    $q->bindValue(1,$id); $q->bindValue(2,$kind); $q->bindValue(3,$mime);
    $q->bindValue(4,$bytes,PDO::PARAM_LOB); $q->execute();
}
function thumbnail(array $file): string {
    if ($file['error']!==UPLOAD_ERR_OK || $file['size']>2097152 || !is_uploaded_file($file['tmp_name']))
        respond(413,['error'=>'Choose an image up to 2 MB']);
    $size=@getimagesize($file['tmp_name']);
    if (!$size || !in_array($size[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG],true) || $size[0]*$size[1]>8000000)
        respond(415,['error'=>'Upload a JPG or PNG up to 8 megapixels']);
    if (!function_exists('imagecreatefromstring')) respond(503,['error'=>'Image processing requires PHP GD']);
    $src=@imagecreatefromstring(file_get_contents($file['tmp_name']));
    if (!$src) respond(415,['error'=>'Unable to decode image']);
    $thumb=imagecreatetruecolor(128,128);
    imagefill($thumb,0,0,0xffffff);
    $scale=128/max($size[0],$size[1]);
    $w=max(1,(int)round($size[0]*$scale));$h=max(1,(int)round($size[1]*$scale));
    imagecopyresampled($thumb,$src,intdiv(128-$w,2),intdiv(128-$h,2),0,0,$w,$h,$size[0],$size[1]);
    ob_start(); imagejpeg($thumb,null,90);
    return 'data:image/jpeg;base64,'.base64_encode(ob_get_clean());
}
function canMessage(string $uid): bool {
    return (bool)queryWork('SELECT 1 FROM active_memberships WHERE owner=?',$uid)->fetchColumn();
}
function introduceCompany(array $job,string $applicant): void {
    $owner=$job['owner'];
    $jobId=$job['id'];
    if (queryWork('SELECT 1 FROM individual_jobs WHERE job=?',$jobId)->fetchColumn()) return;
    if (!queryWork('SELECT 1 FROM companies WHERE owner=?',$owner)->fetchColumn()) return;
    if (queryWork('SELECT 1 FROM introductions WHERE job=? AND applicant=?',$jobId,$applicant)->fetchColumn()) return;
    // The enclosing immediate transaction serializes repeated profile opens.
    queryWork('INSERT INTO messages(sender,recipient,body) VALUES(?,?,?)',$owner,$applicant,
        'Your application for '.$job['title'].' was viewed by the hiring team.');
    queryWork('INSERT INTO introductions(job,applicant,message) VALUES(?,?,?)',$jobId,$applicant,db()->lastInsertId());
    queryWork("INSERT INTO events(recipient,actor,action,job) VALUES(?,?,'message',?)",$applicant,$owner,$jobId);
}
function fieldOrEmptyContact(string $key,int $max):string {
    return !isset($_POST[$key]) || $_POST[$key]===''?'':field($key,$max);
}
function skillSet($s):array {
    return array_unique(array_filter(array_map('trim',preg_split('/[,;\n]/',strtolower((string)$s)))));
}
function matchAlerts(string $uid,string $op,int $id):void {
    $newJob=$op==='boost-job'||$op==='entry' || $op==='restore';
    $where=$newJob?'(j.id=? OR p.id=?)':'p.owner=?';
    $params=$newJob?[$id,$id]:[$uid];
    $rows=queryWork("SELECT j.id,j.owner,p.id profile,p.owner candidate,j.city jobCity,p.city profileCity,cs.extra,ji.skills required,pi.skills provided,EXISTS(SELECT 1 FROM current_boosts b WHERE b.entry=j.id AND b.expires>CAST(strftime('%s','now') AS INTEGER)) promoted
      FROM entries p JOIN eligible_profiles v ON v.profile=p.id AND v.visible=1
      JOIN job_info pi ON pi.job=p.id LEFT JOIN career_settings cs ON cs.profile=p.id
      JOIN entries j ON j.kind='job' AND j.removed=0 AND j.owner<>p.owner
      JOIN job_info ji ON ji.job=j.id
      WHERE $where AND COALESCE(cs.radar,1)=1 AND p.kind='profile' AND p.removed=0
      AND NOT EXISTS(SELECT 1 FROM availability WHERE owner=p.owner AND active=0)
      AND (EXISTS(SELECT 1 FROM current_boosts b WHERE b.entry=j.id AND b.expires>CAST(strftime('%s','now') AS INTEGER)) OR EXISTS(SELECT 1 FROM lifetime_premium WHERE owner=p.owner AND featured=p.id)
       OR EXISTS(SELECT 1 FROM current_boosts WHERE owner=p.owner AND entry=p.id))
      AND NOT EXISTS(SELECT 1 FROM events WHERE recipient=p.owner AND job=j.id AND action='job-match')
      AND NOT EXISTS(SELECT 1 FROM candidates WHERE applicant=p.owner AND job=j.id)",...$params);
    $best=[];
    foreach($rows as $row){
        $prefs=json_decode($row['extra']??'{}',true);
        if(($prefs['availability']??'')==='Not available'||blockedPair($row['candidate'],$row['owner']))continue;
        $required=candidateSkills((string)$row['required']);
        $hits=count(array_intersect($required,candidateSkills((string)$row['provided'])));
        if(!$hits||($row['promoted']&&2*$hits<count($required)))continue;
        $key=$row['candidate'].':'.$row['id'];
        $row['rank']=$hits*10+(int)(strcasecmp($row['jobCity'],$row['profileCity'])===0);
        if(!isset($best[$key])||$best[$key]['rank']<$row['rank'])$best[$key]=$row;
    }
    foreach($best as $row){
        queryWork("INSERT INTO events(recipient,actor,action,job) SELECT ?,?,'job-match',? WHERE NOT EXISTS(SELECT 1 FROM events WHERE recipient=? AND job=? AND action='job-match')",
          $row['candidate'],$row['owner'],$row['id'],$row['candidate'],$row['id']);
        if(queryWork('SELECT changes()')->fetchColumn())queryWork('INSERT INTO match_profile VALUES(?,?)',db()->lastInsertId(),$row['profile']);
    }
}
function outreach(string $sender,string $peer):bool {
    if (!$peer || $peer===$sender) return false;
    return (bool)queryWork("SELECT 1 FROM companies WHERE owner=?
        AND EXISTS(SELECT 1 FROM entries WHERE owner=? AND kind='job' AND removed=0)
        AND (EXISTS(SELECT 1 FROM entries e JOIN eligible_profiles v ON v.profile=e.id WHERE e.owner=? AND e.kind='profile' AND e.removed=0 AND v.visible=1)
        OR EXISTS(SELECT 1 FROM candidates c JOIN entries j ON j.id=c.job WHERE c.applicant=? AND j.owner=? AND j.removed=0))
        AND NOT EXISTS(SELECT 1 FROM messages m WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND NOT EXISTS(SELECT 1 FROM introductions i WHERE i.message=m.id))
        AND NOT EXISTS(SELECT 1 FROM chat_state WHERE owner=? AND peer=? AND folder='Spam')
        AND (SELECT count(*) FROM messages WHERE sender=? AND sent>=datetime('now','-1 day'))<50",
        $sender,$sender,$peer,$peer,$sender,$sender,$peer,$peer,$sender,$peer,$sender,$sender)->fetchColumn();
}
function field(string $key,int $max): string {
    $v=$_POST[$key]??null;
    if (!is_string($v) || trim($v)==='' || strlen($v)>$max || !preg_match('//u',$v))
        respond(422,['error'=>"Check $key (required, maximum $max bytes)"]);
    return trim($v);
}
function owned(int $id,string $uid): array {
    $row=queryWork('SELECT * FROM entries WHERE id=? AND owner=?',$id,$uid)->fetch();
    if (!$row) respond(404,['error'=>'Item not found']);
    return $row;
}
$id=(int)($_GET['id']??0);
$op=$_GET['work'];
require_once __DIR__.'/push.php';
pushSchema($db);
require_once __DIR__.'/radar.php';
radarSchema($db);
if(str_starts_with($op,'push-'))pushRequest($op,$method,$uid);
if(str_starts_with($op,'radar-')||in_array($op,['block-user','unblock-user'],true))radarRequest($op,$method,$uid);
if ($method==='GET' && $op==='unread-count') {
    $summary=queryWork("SELECT COUNT(*) total, MAX(id) latest FROM events
        WHERE recipient=? AND seen=0 AND (action<>'message' OR actor NOT IN
        (SELECT peer FROM chat_state WHERE owner=? AND folder='Spam'))",$uid,$uid)->fetch();
    $latestRow=queryWork("SELECT n.action,e.title FROM events n LEFT JOIN entries e ON n.job=e.id AND e.removed=0 WHERE n.id=? AND n.recipient=?",$summary['latest'],$uid)->fetch();
    $match=($latestRow&&$latestRow['action']==='job-match')?($latestRow['title']?:null):null;
    $candidateMatch=($latestRow&&$latestRow['action']==='candidate-match');
    respond(200,navigationIdentity($uid)+['matchTitle'=>$match,'candidateMatch'=>$candidateMatch,'total'=>(int)$summary['total'],'latest'=>(int)$summary['latest']]);
}
if ($method==='GET' && in_array($op,['resume','photo','public-resume'],true)) {
    if ($op==='public-resume') {
        if (blockedPair($uid,(string)queryWork("SELECT owner FROM entries WHERE id=?",$id)->fetchColumn()) || !queryWork("SELECT e.id FROM entries e JOIN eligible_profiles v ON v.profile=e.id JOIN profile_details d ON d.profile=e.id WHERE e.id=? AND e.kind='profile' AND e.removed=0 AND v.visible=1 AND d.resume_public=1",$id)->fetchColumn()) respond(404,['error'=>'Résumé unavailable']);
        $op='resume';
    } else owned($id,$uid);
    $file=queryWork('SELECT * FROM media WHERE entry=? AND kind=?',$id,$op)->fetch();
    if (!$file) respond(404,['error'=>'File not found']);
    header('Content-Type: '.$file['mime']);
    if ($op==='resume') header('Content-Disposition: attachment; filename="resume.'.($file['mime']==='application/pdf'?'pdf':'docx').'"');
    echo $file['content'];
    exit;
}
if ($method==='POST' && $op==='quote') {
    try {respond(200,quotePlan(field('tier',8),field('period',8),fieldOrEmptyContact('coupon',40),field('currency',3)));}
    catch(InvalidArgumentException $e){respond(422,['error'=>$e->getMessage()]);}
}
if ($method==='POST') {
    $db->exec('BEGIN IMMEDIATE');
    switch ($op) {
        case 'contact-settings':case 'default-profile':case 'duplicate-profile':case 'profile-archive':case 'profile-active':case 'profile-radar':case 'remove-resume':case 'add-category':case 'remove-category':
            if($op==='duplicate-profile'&&!canMessage($uid))respond(403,['error'=>'Premium required for multiple job profiles']);
            careerAction($op,$id,$uid);
            break;
        case 'read':
            if ($id>0) queryWork('UPDATE events SET seen=1 WHERE recipient=? AND id=?',$uid,$id);
            elseif (isset($_POST['peer'])) queryWork("UPDATE events SET seen=1 WHERE recipient=? AND actor=? AND action='message'",$uid,field('peer',32));
            else queryWork('UPDATE events SET seen=1 WHERE recipient=?',$uid);
            break;
        case 'thread':
            $peer=field('peer',32);
            $folder=field('folder',12);
            if (!in_array($folder,['Archived','Inbox','Spam','Delete'],true)) respond(422,['error'=>'Invalid action']);
            $latest=queryWork('SELECT MAX(id) FROM messages WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',$uid,$peer,$peer,$uid)->fetchColumn();
            if (!$latest || (int)$latest!==$id) respond(409,['error'=>'Conversation changed. Reopen the menu.']);
            if ($folder==='Spam') {
                $received=queryWork('SELECT MAX(id) FROM messages WHERE recipient=? AND sender=?',$uid,$peer)->fetchColumn();
                if (!$received) respond(422,['error'=>'No incoming messages to report']);
                queryWork('INSERT OR IGNORE INTO spam_reports(owner,peer,message) VALUES(?,?,?)',$uid,$peer,$received);
            }
            queryWork('INSERT OR IGNORE INTO chat_state(owner,peer) VALUES(?,?)',$uid,$peer);
            if ($folder==='Delete') {
                queryWork("UPDATE chat_state SET cleared=?,folder='Inbox' WHERE owner=? AND peer=?",$latest,$uid,$peer);
                queryWork("DELETE FROM events WHERE recipient=? AND actor=? AND action='message'",$uid,$peer);
            } else queryWork('UPDATE chat_state SET folder=? WHERE owner=? AND peer=?',$folder,$uid,$peer);
            break;
        case 'profile-visibility':
            $entry=owned($id,$uid);
            $visible=field('visible',1);
            if ($entry['kind']!=='profile' || $entry['removed'] || !in_array($visible,['0','1'],true))
                respond(422,['error'=>'Choose an active profile']);
            if($visible==='1'&&!canMessage($uid)&&queryWork("SELECT 1 FROM eligible_profiles v JOIN entries e ON v.profile=e.id WHERE e.owner=? AND e.id<>?",$uid,$id)->fetchColumn())respond(403,['error'=>'Hide your other profile first']);
            queryWork('INSERT OR REPLACE INTO profile_visibility VALUES(?,?)',$id,(int)$visible);
            if ($visible==='1') queryWork('INSERT OR IGNORE INTO portfolio VALUES(?,?,?)',$id,'','');
            else queryWork('DELETE FROM showcase WHERE profile=? AND owner=?',$id,$uid);
            break;
        case 'availability':
            $active=field('active',1);
            if (!in_array($active,['0','1'],true)) respond(422,['error'=>'Invalid availability']);
            queryWork('INSERT OR REPLACE INTO availability VALUES(?,?)',$uid,(int)$active);
            break;
        case 'avatar':
            if (isset($_FILES['image'])) $image=thumbnail($_FILES['image']);
            else {
                $image=field('style',12);
                if (!in_array($image,['default','initials','inverse'],true)) respond(422,['error'=>'Choose an avatar']);
            }
            queryWork('INSERT OR REPLACE INTO avatars VALUES(?,?)',$uid,$image);
            break;
        case 'save-person':
        case 'unsave-person':
            $peer=field('peer',32);
            if ($peer===$uid || !queryWork('SELECT 1 FROM members WHERE id=?',$peer)->fetchColumn()) respond(422,['error'=>'Choose another member']);
            if ($op==='save-person') queryWork('INSERT OR IGNORE INTO saved_people VALUES(?,?)',$uid,$peer);
            else queryWork('DELETE FROM saved_people WHERE owner=? AND peer=?',$uid,$peer);
            break;
        case 'company':
            $previous=queryWork('SELECT info FROM companies WHERE owner=?',$uid)->fetchColumn();
            $info=$previous?array_intersect_key(json_decode($previous,true),['udyam'=>1]):[];
            foreach (['name','industry','size','address','city','state','postcode','email','phone','representative','about'] as $key)
                $info[$key]=field($key,$key==='about'?1200:180);
            $info['headline']=empty($_POST['headline'])?'':field('headline',180);
            $info['website']=empty($_POST['website'])?'':field('website',250);
            if (!filter_var($info['email'],FILTER_VALIDATE_EMAIL) || !preg_match('/^\+?[0-9]{8,15}$/D',$info['phone'])
                || !preg_match('/^[0-9]{6}$/D',$info['postcode'])
                || ($info['website'] && (!filter_var($info['website'],FILTER_VALIDATE_URL) || !str_starts_with($info['website'],'https://'))))
                respond(422,['error'=>'Check email, phone, six-digit PIN code and HTTPS website']);
            $logo=queryWork('SELECT logo FROM companies WHERE owner=?',$uid)->fetchColumn();
            if (isset($_FILES['logo'])) {
                $logo=thumbnail($_FILES['logo']);
            }
            if (!$logo) respond(422,['error'=>'Company logo required']);
            queryWork('INSERT OR REPLACE INTO companies VALUES(?,?,?)',$uid,json_encode($info,JSON_THROW_ON_ERROR),$logo);
            break;
        case 'boost-job':
            $vacancy=owned($id,$uid);
            if($vacancy['kind']!=='job'||$vacancy['removed']||!queryWork('SELECT 1 FROM companies WHERE owner=?',$uid)->fetchColumn()||queryWork('SELECT 1 FROM individual_jobs WHERE job=?',$id)->fetchColumn())
                respond(422,['error'=>'Choose an active company vacancy']);
            if(!canMessage($uid))respond(403,['error'=>'Premium required for vacancy boosts']);
            if(!skillSet(queryWork('SELECT skills FROM job_info WHERE job=?',$id)->fetchColumn()))respond(422,['error'=>'Add required skills before boosting']);
            consumeBenefit($uid,'job',(string)$id);
            break;
        case 'boost-skill':
            $skill=owned($id,$uid);
            if($skill['kind']!=='skill'||$skill['removed'])respond(422,['error'=>'Choose a listed skill']);
            consumeBenefit($uid,'skill',(string)$id);
            break;
        case 'cancel-renewal':
            $q=queryWork("UPDATE paid_terms SET cancelled=COALESCE(cancelled,?) WHERE owner=? AND starts<=? AND ends>? AND revoked IS NULL",time(),$uid,time(),time());
            if(!$q->rowCount())respond(409,['error'=>'No renewable subscription']);
            break;
        case 'unlock':
            $peer=field('peer',32);
            if($uid===$peer||!queryWork('SELECT 1 FROM members WHERE id=?',$peer)->fetchColumn())respond(422,['error'=>'Choose a different member']);
            consumeBenefit($uid,'contact',$peer);
            break;
        case 'visit':
        case 'interest':
        case 'offer':
            $item=queryWork("SELECT * FROM entries WHERE id=? AND removed=0 AND owner<>?",$id,$uid)->fetch();
            if(!$item||($op==='visit'?($item['kind']!=='profile'||!queryWork('SELECT visible FROM eligible_profiles WHERE profile=?',$id)->fetchColumn()):$item['kind']!=='skill'))respond(404,['error'=>'Listing unavailable']);
            if($op==='offer'){
                if(!canMessage($uid))respond(403,['error'=>'Premium required for offers']);
                $amount=field('amount',7);
                if(!preg_match('/^[1-9][0-9]{0,6}$/D',$amount))respond(422,['error'=>'Enter a positive whole rupee amount']);
                queryWork("INSERT INTO skill_offers VALUES(?,?,?,?,'Pending') ON CONFLICT(entry,buyer) DO UPDATE SET amount=excluded.amount,stamp=excluded.stamp WHERE status='Pending'",$id,$uid,$amount,time());
                if(!queryWork('SELECT changes()')->fetchColumn())respond(409,['error'=>'Offer already reviewed']);
            }
            queryWork('INSERT OR REPLACE INTO interactions VALUES(?,?,?,?,?)',$item['owner'],$uid,$id,$op==='visit'?'visit':'interest',time());
            break;
        case 'review-offer':
            $skill=owned($id,$uid);
            $decision=field('decision',10);
            if($skill['removed']||$skill['kind']!=='skill'||!in_array($decision,['Accepted','Declined'],true))respond(422,['error'=>'Invalid offer']);
            if(!queryWork("UPDATE skill_offers SET status=? WHERE entry=? AND buyer=? AND status='Pending'",$decision,$id,field('peer',32))->rowCount())respond(409,['error'=>'Offer unavailable']);
            break;
        case 'boost':
            if (!canMessage($uid)) respond(403,['error'=>'Premium required for profile boost']);
            $profile=owned($id,$uid);
            if($profile['kind']!=='profile'||$profile['removed']||!queryWork('SELECT visible FROM eligible_profiles WHERE profile=?',$id)->fetchColumn())respond(422,['error'=>'Publish this job profile first']);
            consumeBenefit($uid,'profile',(string)$id);
            break;
        case 'entry':
            $kind=field('kind',10);
            if (!in_array($kind,['profile','skill','job','product'],true)) respond(422,['error'=>'Invalid type']);
            if($id && $kind==='profile' && ($_POST['visible']??'')==='1'&&!canMessage($uid)&&queryWork("SELECT 1 FROM eligible_profiles v JOIN entries e ON v.profile=e.id WHERE e.owner=? AND e.id<>?",$uid,$id)->fetchColumn())respond(403,['error'=>'Hide your other profile first']);
            if(!$id && $kind==='profile' && !canMessage($uid) && queryWork("SELECT 1 FROM entries WHERE owner=? AND kind='profile' AND removed=0",$uid)->fetchColumn())
                respond(403,['error'=>'Premium required for multiple job profiles','code'=>'premium_required']);
            $individual=$kind==='job' && (($_POST['individual']??'0')==='1');
            if ($individual && (!$id || !queryWork('SELECT 1 FROM individual_jobs WHERE job=?',$id)->fetchColumn()))
                respond(409,['error'=>'Create a company before posting a vacancy']);
            if ($kind==='job' && !$individual && !queryWork('SELECT owner FROM companies WHERE owner=?',$uid)->fetchColumn())
                respond(409,['error'=>'Create a company with a logo first']);
            $values=[field('title',120),$kind==='profile'?fieldOrEmptyContact('detail',2000):field('detail',2000),field('city',80)];
            if ($id) {
                if (owned($id,$uid)['kind']!==$kind) respond(422,['error'=>'Type mismatch']);
                queryWork('UPDATE entries SET title=?,detail=?,city=? WHERE id=?',...array_merge($values,[$id]));
            } else {
                if (queryWork('SELECT count(*) FROM entries WHERE owner=? AND kind=? AND removed=0',$uid,$kind)->fetchColumn()>=50)
                    respond(409,['error'=>'Listing limit reached']);
                queryWork('INSERT INTO entries(title,detail,city,owner,kind) VALUES(?,?,?,?,?)',...array_merge($values,[$uid,$kind]));
            }
            if (in_array($kind,['job','profile','product','skill'],true)) {
                $job=$id?:$db->lastInsertId();
                if (in_array($kind,['job','profile'],true) && isset($_POST['contactPhone'])) {
                    $phone=trim(fieldOrEmptyContact('contactPhone',16));
                    if($kind==='profile'&&$phone!==''&&!canMessage($uid))respond(403,['error'=>'Premium required to list a personal number']);
                    $wa=$kind==='job'?trim(fieldOrEmptyContact('whatsapp',16)):'';
                    $note=$kind==='job'?fieldOrEmptyContact('hrNote',1400):'';
                    if(preg_match('~(?:[0-9][ .()+-]*){8}|wa\.me|whatsapp\.com~i',$note))respond(422,['error'=>'Check hrNote (use the separate contact fields)']);
                    foreach([$phone,$wa] as $number) if($number!==''&&!preg_match('/^\+[1-9][0-9]{7,14}$/D',$number))respond(422,['error'=>'Use country code and phone number']);
                    if($wa!==''&&membership($uid)['tier']!=='pro')respond(403,['error'=>'Pro required to connect WhatsApp']);
                    queryWork('INSERT OR REPLACE INTO listing_contact VALUES(?,?,?,?)',$job,$phone,$wa,$note);
                }
                if ($kind==='job') {
                    if ($individual) queryWork('INSERT OR IGNORE INTO individual_jobs VALUES(?)',$job);
                    else queryWork('DELETE FROM individual_jobs WHERE job=?',$job);
                    $category=field('category',48);
                    $lat=filter_var($_POST['lat']??'',FILTER_VALIDATE_FLOAT);
                    $lon=filter_var($_POST['lon']??'',FILTER_VALIDATE_FLOAT);
                    if ($lat===false || $lon===false || abs($lat)>85 || abs($lon)>180)
                        respond(422,['error'=>'Choose a location on the map']);
                    queryWork('INSERT OR REPLACE INTO job_map VALUES(?,?,?,?)',$job,$category,$lat,$lon);
                }
                if ($kind==='profile') {
                    if(isset($_POST['extra'])){
                        $safeExtra=profileExtra($_POST['extra']);
                        queryWork('INSERT INTO career_settings(profile,extra) VALUES(?,?) ON CONFLICT(profile) DO UPDATE SET extra=excluded.extra',$job,$safeExtra);
                        $decodedExtra=json_decode($safeExtra,true);
                        if(is_array($decodedExtra)&&!empty($decodedExtra['category'])&&is_string($decodedExtra['category']))saveCustomCategory($uid,$decodedExtra['category']);
                    }
                    if (isset($_FILES['resume'])) storeProfileFile((int)$job,'resume',$_FILES['resume']);
                    if (isset($_POST['achievements']) || isset($_POST['resume_public'])) {
                        $old=queryWork('SELECT * FROM profile_details WHERE profile=?',$job)->fetch();
                        $achievements=isset($_POST['achievements'])?(empty($_POST['achievements'])?'':field('achievements',1600)):($old['achievements']??'');
                        $public=isset($_POST['resume_public'])?(int)($_POST['resume_public']==='1'):(int)($old['resume_public']??0);
                        queryWork('INSERT OR REPLACE INTO profile_details VALUES(?,?,?)',$job,$achievements,$public);
                    }
                    if (isset($_POST['headline'],$_POST['certificates'])) {
                        queryWork('INSERT OR REPLACE INTO career_labels VALUES(?,?,?)',$job,
                            empty($_POST['headline'])?'':field('headline',180),
                            empty($_POST['certificates'])?'':field('certificates',2000));
                    }
                    $availability=empty($_POST['availability'])?'':field('availability',100);
                    $projects=empty($_POST['projects'])?'':field('projects',1600);
                    queryWork('INSERT OR REPLACE INTO portfolio VALUES(?,?,?)',$job,$availability,$projects);
                    if (isset($_POST['visible'])) queryWork('INSERT OR REPLACE INTO profile_visibility VALUES(?,?)',$job,(int)($_POST['visible']==='1'));
                    if (($_POST['visible']??'')==='1') queryWork('INSERT OR REPLACE INTO showcase VALUES(?,?)',$uid,$job);
                    else queryWork('DELETE FROM showcase WHERE owner=? AND profile=?',$uid,$job);
                }
                $info=[];
                foreach (['pay','schedule','experience','skills'] as $k)
                    $info[]=empty($_POST[$k])?'':field($k,250);
                queryWork('INSERT OR REPLACE INTO job_info VALUES(?,?,?,?,?)',$job,...$info);
            }
            break;
        case 'save':
        case 'unsave':
            if ($op==='save') {
                if (!queryWork("SELECT id FROM entries WHERE id=? AND kind='job' AND removed=0",$id)->fetchColumn()) respond(404,['error'=>'Job unavailable']);
                queryWork('INSERT OR IGNORE INTO bookmarks VALUES(?,?)',$uid,$id);
            } else queryWork('DELETE FROM bookmarks WHERE owner=? AND job=?',$uid,$id);
            break;
        case 'remove':
        case 'restore':
            $entry=owned($id,$uid);
            if ($op==='restore' && $entry['kind']==='profile' && !canMessage($uid) && queryWork("SELECT 1 FROM entries WHERE owner=? AND kind='profile' AND removed=0 AND id<>?",$uid,$id)->fetchColumn()) respond(403,['error'=>'Premium required for multiple job profiles']);
            if ($op==='remove') queryWork('DELETE FROM showcase WHERE owner=? AND profile=?',$uid,$id);
            if ($op==='remove' && $entry['kind']==='profile')queryWork('UPDATE career_account SET preferred=NULL WHERE owner=? AND preferred=?',$uid,$id);
            queryWork('UPDATE entries SET removed=? WHERE id=?',(int)($op==='remove'),$id);
            break;
        case 'photo':
        case 'resume':
            if (owned($id,$uid)['kind']!=='profile') respond(422,['error'=>'Select a profile']);
            storeProfileFile($id,$op,$_FILES['file']??null);
            break;
        case 'follow':
        case 'unfollow':
        case 'message':
            $peer=field('peer',32);
            if ($peer===$uid || !queryWork('SELECT id FROM members WHERE id=?',$peer)->fetchColumn())
                respond(422,['error'=>'Choose another member']);
            if ($op==='message' && $id>0) {
                $vacancy=owned($id,$uid);
                if($vacancy['kind']!=='job'||$vacancy['removed']||!queryWork('SELECT 1 FROM companies WHERE owner=?',$uid)->fetchColumn()||queryWork('SELECT 1 FROM individual_jobs WHERE job=?',$id)->fetchColumn())respond(422,['error'=>'Choose an active company vacancy']);
                if(!queryWork("SELECT 1 FROM entries p JOIN eligible_profiles v ON p.id=v.profile WHERE p.owner=? AND p.kind='profile' AND v.visible=1 AND p.removed=0 UNION SELECT 1 FROM candidates WHERE job=? AND applicant=?",$peer,$id,$peer)->fetchColumn())respond(422,['error'=>'Candidate unavailable']);
                if(queryWork("SELECT 1 FROM chat_state WHERE owner=? AND peer=? AND folder='Spam'",$peer,$uid)->fetchColumn())respond(403,['error'=>'Conversation unavailable']);
            }
            if($op==='message'&&blockedPair($peer,$uid))respond(403,['error'=>'Conversation unavailable']);
            $mutual=$op==='message'&&$id===0&&mutualChat($uid,$peer);
            if ($op==='message' && !$mutual && !canMessage($uid) && ($id<=0 || !outreach($uid,$peer))) respond(403,['error'=>'Premium required to send messages','code'=>'premium_required']);
            if ($op==='message' && !$mutual && !($id>0&&outreach($uid,$peer))) consumeBenefit($uid,'contact',$peer);
            if ($op==='message') queryWork('INSERT INTO messages(sender,recipient,body) VALUES(?,?,?)',$uid,$peer,field('body',2000));
            elseif ($op==='follow') queryWork('INSERT OR IGNORE INTO follows VALUES(?,?)',$uid,$peer);
            else queryWork('DELETE FROM follows WHERE owner=? AND peer=?',$uid,$peer);
            if($op==='message' && $id>0)queryWork('INSERT INTO hiring_messages VALUES(?,?)',$db->lastInsertId(),$id);
            if ($op==='message' || ($op==='follow' && $db->query('SELECT changes()')->fetchColumn()))
                queryWork('INSERT INTO events(recipient,actor,action,job) VALUES(?,?,?,?)',$peer,$uid,$op,$op==='message'&&$id>0?$id:null);
            break;
        case 'apply':
            $profile=(int)field('profile',16);
            $p=owned($profile,$uid);
            if(queryWork('SELECT 1 FROM career_settings WHERE profile=? AND (archived=1 OR active=0 OR json_extract(extra,\'$.availability\')=\'Not available\')',$profile)->fetchColumn()||blockedPair($uid,(string)queryWork('SELECT owner FROM entries WHERE id=?',$id)->fetchColumn()))respond(422,['error'=>'Profile or vacancy unavailable']);
            if ($p['removed'] || $p['kind']!=='profile' ||
                !queryWork("SELECT id FROM entries WHERE id=? AND kind='job' AND owner<>? AND removed=0",$id,$uid)->fetchColumn())
                respond(422,['error'=>'Choose an active profile and open job']);
            if (!queryWork('INSERT OR IGNORE INTO candidates VALUES(?,?,?)',$id,$uid,$profile)->rowCount())
                respond(409,['error'=>'Already applied']);
            queryWork('INSERT OR REPLACE INTO submissions '.submissionSelect().' WHERE c.job=? AND c.applicant=?',$id,$uid);
            queryWork("INSERT INTO events(recipient,actor,action,job) SELECT owner,?,'applied',id FROM entries WHERE id=?",$uid,$id);
            break;
        case 'call-plan':
        case 'view-applicant':
        case 'review':
            $job=owned($id,$uid);
            $applicant=field('applicant',32);
            $status=$op==='review'?field('status',24):null;
            if ($job['kind']!=='job' || $job['removed'] || ($status!==null && !in_array($status,['Shortlisted','Interview','Hired','Declined'],true)) ||
                !queryWork('SELECT profile FROM candidates WHERE job=? AND applicant=?',$id,$applicant)->fetchColumn())
                respond(422,['error'=>'Check the applicant and status']);
            if ($op==='call-plan') {
                $plan=field('plan',24);
                if (!in_array($plan,['Call planned','No call planned'],true)) respond(422,['error'=>'Choose a call plan']);
                $previous=queryWork("SELECT action FROM events WHERE job=? AND recipient=? AND actor=? AND action IN ('Call planned','No call planned')
                 AND id>COALESCE((SELECT MAX(id) FROM events WHERE job=? AND recipient=? AND actor=? AND action='applied'),0) ORDER BY id DESC LIMIT 1",
                 $id,$applicant,$uid,$id,$uid,$applicant)->fetchColumn();
                if ($previous!==$plan) queryWork('INSERT INTO events(recipient,actor,action,job) VALUES(?,?,?,?)',$applicant,$uid,$plan,$id);
                break;
            }
            introduceCompany($job,$applicant);
            if ($op==='view-applicant') {
                queryWork("INSERT OR IGNORE INTO decisions VALUES(?,?,'Viewed')",$id,$applicant);
                if (!queryWork("SELECT id FROM events WHERE job=? AND recipient=? AND actor=? AND action='Viewed'
                    AND id>COALESCE((SELECT MAX(id) FROM events WHERE job=? AND recipient=? AND actor=? AND action='applied'),0)",
                    $id,$applicant,$uid,$id,$uid,$applicant)->fetchColumn())
                    queryWork("INSERT INTO events(recipient,actor,action,job) VALUES(?,?,'Viewed',?)",$applicant,$uid,$id);
                break;
            }
            queryWork('INSERT OR REPLACE INTO decisions VALUES(?,?,?)',$id,$applicant,$status);
            queryWork('INSERT INTO events(recipient,actor,action,job) VALUES(?,?,?,?)',$applicant,$uid,$status,$id);
            break;
        case 'withdraw':
            queryWork('DELETE FROM decisions WHERE job=? AND applicant=?',$id,$uid);
            queryWork('DELETE FROM candidates WHERE job=? AND applicant=?',$id,$uid);
            break;
        default: respond(400,['error'=>'Unknown action']);
    }
    if(in_array($op,['boost-job','boost','availability','profile-visibility','profile-radar','profile-active','profile-archive','restore'],true)||($op==='entry'&&in_array($kind,['job','profile'],true))){
        matchAlerts($uid,$op,(int)($op==='entry'?$job:$id));
        $focusJob=($op==='entry'&&$kind==='job')?(int)$job:(($op==='boost-job'||$op==='restore')?(int)$id:null);
        runRadarMatching($db,$uid,$focusJob);
    }
    $db->exec('COMMIT');
    pushFlushIfDue($db);
    respond(200,['ok'=>true]);
}
if ($method!=='GET' || $op!=='list') respond(405,['error'=>'Invalid request']);
$all=static fn($sql,...$args)=>queryWork($sql,...$args)->fetchAll(PDO::FETCH_ASSOC);
$db->exec("CREATE TABLE IF NOT EXISTS public_entity_ids (kind TEXT NOT NULL, entity TEXT NOT NULL, public_id TEXT NOT NULL UNIQUE, PRIMARY KEY(kind,entity))");
function publicEntityId(PDO $db,string $kind,string $entity):string{
 $prefix=['user'=>'SWU','company'=>'SWE','job'=>'SWJ','profile'=>'SWC','skill'=>'SWF','product'=>'SWP'][$kind]??'SWX';
 $q=$db->prepare('SELECT public_id FROM public_entity_ids WHERE kind=? AND entity=?');$q->execute([$kind,$entity]);$id=$q->fetchColumn();
 if(!$id){$db->prepare('INSERT OR IGNORE INTO public_entity_ids VALUES(?,?,?)')->execute([$kind,$entity,$prefix.'-'.strtoupper(bin2hex(random_bytes(10)))]);$q->execute([$kind,$entity]);$id=$q->fetchColumn();}
 return (string)$id;
}
$companies=[];
foreach ($all('SELECT * FROM companies') as $row) {
    $info=json_decode($row['info'],true);
    if ($row['owner']!==$uid) $info=array_intersect_key($info,array_flip(['name','industry','size','about','city','website','headline']));
    if(blockedPair($uid,$row['owner']))continue;
    $companies[$row['owner']]=$info+['logo'=>$row['logo'],'publicId'=>publicEntityId($db,'company',$row['owner'])];
}
$result=[
 'companies'=>(object)$companies,
 'customCategories'=>queryWork('SELECT name FROM custom_categories WHERE owner=? ORDER BY rowid ASC',$uid)->fetchAll(PDO::FETCH_COLUMN),
 'account'=>queryWork('SELECT * FROM career_account WHERE owner=?',$uid)->fetch(PDO::FETCH_ASSOC)?:null,
 'mutual'=>!empty($_GET['peer'])&&mutualChat($uid,(string)$_GET['peer']),
 'premium'=>premiumInfo($uid),
 'offers'=>$all("SELECT o.*,e.title,e.owner FROM skill_offers o JOIN entries e ON e.id=o.entry WHERE (e.owner=? OR o.buyer=?) AND e.removed=0 ORDER BY stamp DESC",$uid,$uid),
 'canMessage'=>canMessage($uid),
 'outreach'=>outreach($uid,(string)($_GET['peer']??'')),
 'lifetime'=>(bool)queryWork('SELECT 1 FROM lifetime_premium WHERE owner=?',$uid)->fetchColumn(),
 'contacts'=>$all("SELECT e.id,e.owner,e.title,e.kind,c.note AS hrNote,c.phone<>'' hasPhone,(c.whatsapp<>'' AND EXISTS(SELECT 1 FROM active_memberships a WHERE a.owner=e.owner AND a.tier='pro')) hasWhatsapp,
 CASE WHEN e.owner=? OR EXISTS(SELECT 1 FROM benefit_use u JOIN active_memberships a ON a.owner=u.owner WHERE u.owner=? AND u.kind='contact' AND u.target=e.owner AND u.expires>?) THEN c.phone ELSE '' END AS contactPhone,
 CASE WHEN e.owner=? OR (EXISTS(SELECT 1 FROM active_memberships WHERE owner=e.owner AND tier='pro') AND EXISTS(SELECT 1 FROM benefit_use u JOIN active_memberships a ON a.owner=u.owner WHERE u.owner=? AND u.kind='contact' AND u.target=e.owner AND u.expires>?)) THEN c.whatsapp ELSE '' END AS whatsapp
 FROM entries e JOIN listing_contact c ON c.entry=e.id WHERE e.removed=0 AND (e.owner=? OR (e.kind='job' AND (e.owner=? OR EXISTS(SELECT 1 FROM candidates ca WHERE ca.job=e.id AND ca.applicant=?)))) ORDER BY e.id DESC",
 $uid,$uid,time(),$uid,$uid,time(),$uid,$_GET['peer']??'',$uid),
 'available'=>(int)queryWork('SELECT COALESCE((SELECT active FROM availability WHERE owner=?),1)',$uid)->fetchColumn(),
 'appliedJobs'=>$all("SELECT j.id,j.title,j.owner,j.city,j.removed, EXISTS(SELECT 1 FROM individual_jobs WHERE job=j.id) individual,
 COALESCE(d.status,'Submitted') status, snap.title profile,
 (SELECT MAX(created) FROM events WHERE recipient=j.owner AND actor=c.applicant AND action='applied' AND job=j.id) appliedAt,
 (SELECT MAX(created) FROM events WHERE recipient=c.applicant AND actor=j.owner AND job=j.id AND action IN ('Viewed','Shortlisted','Interview','Hired','Declined')) updatedAt
 FROM candidates c JOIN entries j ON j.id=c.job JOIN submissions snap ON snap.job=c.job AND snap.applicant=c.applicant LEFT JOIN decisions d ON d.job=c.job AND d.applicant=c.applicant
 WHERE c.applicant=? ORDER BY appliedAt DESC,j.id DESC",$uid),
 'applicationHistory'=>$all("SELECT ev.job,ev.action,ev.created,ev.id FROM candidates c JOIN entries j ON j.id=c.job
 JOIN events ev ON ev.job=j.id AND ev.recipient=c.applicant AND ev.actor=j.owner
 WHERE c.applicant=? AND ev.action IN ('Viewed','Shortlisted','Interview','Hired','Declined','Call planned','No call planned')
 AND ev.id>COALESCE((SELECT MAX(id) FROM events WHERE job=j.id AND recipient=j.owner AND actor=c.applicant AND action='applied'),0)
 ORDER BY ev.id ASC",$uid),
 'folders'=>(object)queryWork('SELECT peer,folder FROM chat_state WHERE owner=?',$uid)->fetchAll(PDO::FETCH_KEY_PAIR),
 'unread'=>$all("SELECT DISTINCT actor FROM events WHERE recipient=? AND action='message' AND seen=0",$uid),
 'events'=>$all("SELECT *, (SELECT profile FROM match_profile WHERE event=events.id) profileId, (SELECT route FROM radar_event_meta WHERE event=events.id) route FROM events WHERE recipient=? AND (action<>'message' OR actor NOT IN (SELECT peer FROM chat_state WHERE owner=? AND folder='Spam')) ORDER BY id DESC LIMIT 100",$uid,$uid),
 'me'=>$uid,
 'courses'=>queryWork('SELECT count(*) FROM courses WHERE owner=? AND archived=0',$uid)->fetchColumn(),
 'talent'=>$all("SELECT e.id profileId,CASE WHEN EXISTS(SELECT 1 FROM career_settings WHERE profile=e.id AND json_extract(extra,'$.availability')='Not available') THEN 0 ELSE 1 END looking, labels.headline,labels.certificates,e.owner,e.title,e.detail,e.city,i.experience,i.skills,i.schedule,p.availability,p.projects, COALESCE((SELECT achievements FROM profile_details WHERE profile=e.id),'') achievements, EXISTS(SELECT 1 FROM profile_details d JOIN media m ON m.entry=d.profile AND m.kind='resume' WHERE d.profile=e.id AND d.resume_public=1) resumePublic, COALESCE((SELECT active FROM availability WHERE owner=e.owner),1) available,
 EXISTS(SELECT 1 FROM lifetime_premium l WHERE l.owner=e.owner AND l.featured=e.id) featured,
 EXISTS(SELECT 1 FROM active_memberships a WHERE a.owner=e.owner) premium,
 EXISTS(SELECT 1 FROM active_memberships a WHERE a.owner=e.owner AND a.tier='pro') pro,
 EXISTS(SELECT 1 FROM current_boosts b WHERE b.owner=e.owner AND b.entry=e.id) boosted
 FROM eligible_profiles v JOIN entries e ON v.profile=e.id LEFT JOIN career_labels labels ON labels.profile=e.id JOIN portfolio p ON p.profile=e.id
 LEFT JOIN job_info i ON i.job=e.id WHERE e.removed=0 AND e.kind='profile' AND v.visible=1 AND NOT EXISTS(SELECT 1 FROM chat_state WHERE folder='Spam' AND ((owner=? AND peer=e.owner) OR (peer=? AND owner=e.owner))) ORDER BY featured DESC,boosted DESC,pro DESC,e.id DESC",$uid,$uid),
 'people'=>$all('SELECT m.*, (SELECT public_email FROM career_account WHERE owner=m.id) publicEmail,(SELECT business_email FROM career_account WHERE owner=m.id) businessEmail, (SELECT COUNT(*) FROM follows WHERE peer=m.id) followerCount, (SELECT COUNT(*) FROM follows WHERE owner=m.id) followingCount, (SELECT image FROM avatars WHERE owner=m.id) avatar, EXISTS(SELECT 1 FROM saved_people WHERE owner=? AND peer=m.id) saved, EXISTS(SELECT 1 FROM follows WHERE owner=? AND peer=m.id) following, EXISTS(SELECT 1 FROM follows WHERE peer=? AND owner=m.id) follower FROM members m ORDER BY name',$uid,$uid,$uid),
 'entries'=>$all("SELECT e.*,(SELECT created FROM entry_publication WHERE entry=e.id) created,cs.active,cs.archived,cs.radar,cs.extra, (SELECT MAX(b.expires) FROM current_boosts b WHERE b.entry=e.id AND b.expires>CAST(strftime('%s','now') AS INTEGER)) boostUntil, (SELECT headline FROM career_labels WHERE profile=e.id) headline,(SELECT certificates FROM career_labels WHERE profile=e.id) certificates, EXISTS(SELECT 1 FROM individual_jobs WHERE job=e.id) individual,
 COALESCE((SELECT visible FROM eligible_profiles WHERE profile=e.id),0) visible,
 (SELECT achievements FROM profile_details WHERE profile=e.id) achievements, COALESCE((SELECT resume_public FROM profile_details WHERE profile=e.id),0) resumePublic, (SELECT availability FROM portfolio WHERE profile=e.id) availability,(SELECT projects FROM portfolio WHERE profile=e.id) projects, loc.lat,loc.lon,loc.category, (SELECT status FROM decisions WHERE job=e.id AND applicant=?) status, i.pay,i.schedule,i.experience,i.skills, EXISTS(SELECT 1 FROM bookmarks WHERE job=e.id AND owner=?) saved, EXISTS(SELECT 1 FROM media WHERE entry=e.id AND kind='photo') photo,
 EXISTS(SELECT 1 FROM media WHERE entry=e.id AND kind='resume') resume,
 EXISTS(SELECT 1 FROM candidates WHERE job=e.id AND applicant=?) applied
 FROM entries e LEFT JOIN career_settings cs ON cs.profile=e.id LEFT JOIN job_map loc ON loc.job=e.id LEFT JOIN job_info i ON i.job=e.id WHERE removed=0 AND (owner=? OR kind<>'profile') ORDER BY boostUntil DESC,id DESC",$uid,$uid,$uid,$uid),
 'archived'=>$all("SELECT j.id,j.title FROM candidates c JOIN entries j ON c.job=j.id WHERE c.applicant=? AND j.removed=1",$uid),
 'applications'=>$all("SELECT c.job,c.applicant,d.status,
 (SELECT action FROM events WHERE job=c.job AND recipient=c.applicant AND actor=j.owner AND action IN ('Call planned','No call planned')
 AND id>COALESCE((SELECT MAX(id) FROM events WHERE job=c.job AND recipient=j.owner AND actor=c.applicant AND action='applied'),0)
 ORDER BY id DESC LIMIT 1) callPlan,EXISTS(SELECT 1 FROM listing_contact WHERE entry=p.profile AND phone<>'') hasPhone,(SELECT phone FROM listing_contact WHERE entry=p.profile AND EXISTS(SELECT 1 FROM benefit_use u JOIN active_memberships a ON a.owner=u.owner WHERE u.owner=j.owner AND u.kind='contact' AND u.target=c.applicant AND u.expires>CAST(strftime('%s','now') AS INTEGER))) AS applicantPhone,p.title,p.detail,p.city,p.skills,p.experience,p.schedule,p.availability,p.projects FROM candidates c LEFT JOIN decisions d ON d.job=c.job AND d.applicant=c.applicant JOIN entries j ON j.id=c.job
 JOIN submissions p ON p.job=c.job AND p.applicant=c.applicant WHERE j.owner=? AND j.removed=0",$uid),
 'messages'=>$all('SELECT messages.*, COALESCE(h.job,introductions.job) AS intro, (SELECT title FROM entries WHERE id=h.job) AS vacancy FROM messages LEFT JOIN hiring_messages h ON h.message=messages.id LEFT JOIN introductions ON introductions.message=messages.id WHERE messages.id IN (
     SELECT MAX(id) FROM messages WHERE sender=? OR recipient=? GROUP BY CASE WHEN sender=? THEN recipient ELSE sender END
     UNION SELECT id FROM (SELECT id FROM messages WHERE (sender=? AND recipient=?) OR (recipient=? AND sender=?) ORDER BY id DESC LIMIT 200)
 ) AND NOT EXISTS (SELECT 1 FROM chat_state c WHERE c.owner=? AND c.peer=CASE WHEN messages.sender=? THEN messages.recipient ELSE messages.sender END AND messages.id<=c.cleared)
 ORDER BY messages.id DESC',$uid,$uid,$uid,$uid,$_GET['peer']??'',$uid,$_GET['peer']??'',$uid,$uid)
];
foreach(['entries','talent','people'] as $group){
 $visible=[];
 foreach($result[$group] as $row){
  $owner=(string)($row['owner']??$row['id']);
  if(blockedPair($uid,$owner))continue;
  $kind=$group==='people'?'user':($group==='talent'?'profile':$row['kind']);
  $entity=(string)($group==='talent'?$row['profileId']:$row['id']);
  $row['publicId']=publicEntityId($db,$kind,$entity);
  $visible[]=$row;
 }
 $result[$group]=$visible;
}
respond(200,$result);
