<?php
declare(strict_types=1);
if(!defined('SWAAN_API')){http_response_code(404);exit;}
function careerSchema(PDO $db):void{
    $db->exec("CREATE TABLE IF NOT EXISTS career_settings(profile INTEGER PRIMARY KEY,active INTEGER DEFAULT 1,archived INTEGER DEFAULT 0,radar INTEGER DEFAULT 1,extra TEXT DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS custom_categories(owner TEXT NOT NULL,name TEXT NOT NULL,PRIMARY KEY(owner,name));
    CREATE TABLE IF NOT EXISTS career_account(owner TEXT PRIMARY KEY,preferred INTEGER,public_email TEXT DEFAULT '',business_email TEXT DEFAULT '',details TEXT DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS match_profile(event INTEGER PRIMARY KEY,profile INTEGER);
    CREATE TABLE IF NOT EXISTS submissions(job INTEGER,applicant TEXT,profile INTEGER,title TEXT,detail TEXT,city TEXT,skills TEXT,experience TEXT,schedule TEXT,availability TEXT,projects TEXT,extra TEXT,mime TEXT,resume BLOB,PRIMARY KEY(job,applicant));
    CREATE INDEX IF NOT EXISTS submitted_by ON submissions(applicant,job);
    CREATE VIEW IF NOT EXISTS eligible_profiles AS SELECT x.profile,x.visible FROM public_careers x JOIN entries e ON e.id=x.profile WHERE EXISTS(SELECT 1 FROM active_memberships a WHERE a.owner=e.owner) OR e.id=(SELECT MIN(p.id) FROM public_careers y JOIN entries p ON p.id=y.profile WHERE p.owner=e.owner);
    CREATE VIEW IF NOT EXISTS public_careers AS SELECT v.profile,v.visible FROM profile_visibility v JOIN entries e ON e.id=v.profile LEFT JOIN career_settings cs ON cs.profile=v.profile WHERE e.removed=0 AND e.kind='profile' AND v.visible=1 AND COALESCE(cs.active,1)=1 AND COALESCE(cs.archived,0)=0;");
    // Capture pre-migration applications once. Earlier versions cannot be reconstructed.
    $db->exec("INSERT OR IGNORE INTO submissions ".submissionSelect()." WHERE NOT EXISTS(SELECT 1 FROM submissions s WHERE s.job=c.job AND s.applicant=c.applicant)");
}
function submissionSelect():string{
    return "SELECT c.job,c.applicant,p.id,p.title,p.detail,p.city,i.skills,i.experience,i.schedule,t.availability,t.projects,x.extra,m.mime,m.content FROM candidates c JOIN entries p ON c.profile=p.id LEFT JOIN job_info i ON i.job=p.id LEFT JOIN portfolio t ON t.profile=p.id LEFT JOIN career_settings x ON x.profile=p.id LEFT JOIN media m ON m.entry=p.id AND m.kind='resume'";
}
function blockedPair(string $a,string $b):bool{
    if((bool)queryWork("SELECT 1 FROM chat_state WHERE folder='Spam' AND ((owner=? AND peer=?) OR (owner=? AND peer=?))",$a,$b,$b,$a)->fetchColumn())return true;
    if((bool)queryWork("SELECT 1 FROM sqlite_master WHERE type='table' AND name='user_blocks'")->fetchColumn()){
        return (bool)queryWork("SELECT 1 FROM user_blocks WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)",$a,$b,$b,$a)->fetchColumn();
    }
    return false;
}
function profileExtra(string $raw):string{
    $extra=json_decode($raw,true,5);
    if(!is_array($extra)||strlen($raw)>60000)respond(422,['error'=>'Check profile details']);
    foreach($extra as $key=>$v)if(!is_string($key)||!is_string($v)||strlen($v)>15000)respond(422,['error'=>'Check profile fields']);
    foreach(['minPay','maxPay','radius'] as $k)if(($extra[$k]??'')!==''&&(!is_numeric($extra[$k])||$extra[$k]<0))respond(422,['error'=>'Check salary or distance']);
    if(!empty($extra['maxPay'])&&($extra['minPay']??0)>$extra['maxPay'])respond(422,['error'=>'Maximum salary must be at least the minimum']);
    return json_encode((object)$extra,JSON_THROW_ON_ERROR);
}
function saveCustomCategory(string $uid,string $raw):void{
    $name=preg_replace('/\s+/',' ',trim($raw))??'';
    $builtIn=['driver','delivery','software','electrician','teacher','cook','other'];
    if($name===''||strlen($name)>40||in_array(strtolower($name),$builtIn,true)||!preg_match('//u',$name))return;
    if((int)queryWork('SELECT COUNT(*) FROM custom_categories WHERE owner=?',$uid)->fetchColumn()>=20)return;
    queryWork('INSERT OR IGNORE INTO custom_categories(owner,name) VALUES(?,?)',$uid,$name);
}
function careerAction(string $op,int $id,string $uid):void{
    if($op==='add-category'){
        $name=preg_replace('/\s+/',' ',field('name',40))??'';
        $builtIn=['driver','delivery','software','electrician','teacher','cook','other'];
        if(in_array(strtolower($name),$builtIn,true))return;
        if((int)queryWork('SELECT COUNT(*) FROM custom_categories WHERE owner=?',$uid)->fetchColumn()>=20)respond(409,['error'=>'Maximum 20 custom categories allowed']);
        queryWork('INSERT OR IGNORE INTO custom_categories(owner,name) VALUES(?,?)',$uid,$name);
        return;
    }
    if($op==='remove-category'){
        $name=trim(field('name',40));
        queryWork('DELETE FROM custom_categories WHERE owner=? AND name=?',$uid,$name);
        return;
    }
    if($op==='contact-settings'){
        $mail=trim(fieldOrEmptyContact('publicEmail',254));
        $business=trim(fieldOrEmptyContact('businessEmail',254));
        foreach([$mail,$business] as $address)if($address!==''&&!filter_var($address,FILTER_VALIDATE_EMAIL))respond(422,['error'=>'Enter a valid public email']);
        $details=profileExtra($_POST['details']??'{}');
        queryWork('INSERT INTO career_account(owner,public_email,business_email,details) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET public_email=excluded.public_email,business_email=excluded.business_email,details=excluded.details',$uid,$mail,$business,$details);
        return;
    }
    $p=owned($id,$uid);
    if($p['kind']!=='profile'||$p['removed'])respond(404,['error'=>'Profile unavailable']);
    queryWork('INSERT OR IGNORE INTO career_settings(profile) VALUES(?)',$id);
    switch($op){
        case 'default-profile':
            if(!queryWork('SELECT 1 FROM career_settings WHERE profile=? AND active=1 AND archived=0',$id)->fetchColumn())respond(422,['error'=>'Activate this profile first']);
            queryWork('INSERT INTO career_account(owner,preferred) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET preferred=excluded.preferred',$uid,$id);
            break;
        case 'duplicate-profile':
            queryWork('INSERT INTO entries(title,detail,city,owner,kind) SELECT substr(title,1,23)||?,detail,city,owner,kind FROM entries WHERE id=?',' (copy)',$id);
            $copy=(int)db()->lastInsertId();
            foreach(['job_info'=>'pay,schedule,experience,skills','portfolio'=>'availability,projects','career_labels'=>'headline,certificates','profile_details'=>'achievements,0','career_settings'=>'1,0,0,extra'] as $table=>$fields){
                $key=$table==='job_info'?'job':'profile';
                queryWork("INSERT INTO $table SELECT ?,$fields FROM $table WHERE $key=?",$copy,$id);
            }
            queryWork("INSERT INTO media SELECT ?,kind,mime,content FROM media WHERE entry=? AND kind='resume'",$copy,$id);
            queryWork('INSERT INTO profile_visibility VALUES(?,0)',$copy);
            break;
        case 'remove-resume':
            queryWork("DELETE FROM media WHERE kind='resume' AND entry=?",$id);
            queryWork('UPDATE profile_details SET resume_public=0 WHERE profile=?',$id);
            break;
        default:
            $column=['profile-active'=>'active','profile-archive'=>'archived','profile-radar'=>'radar'][$op];
            $value=field('value',1);
            if(!in_array($value,['0','1'],true))respond(422,['error'=>'Check profile status']);
            queryWork("UPDATE career_settings SET $column=? WHERE profile=?",$value,$id);
            if(($column==='active'&&$value==='0')||($column==='archived'&&$value==='1'))queryWork('UPDATE career_account SET preferred=NULL WHERE preferred=? AND owner=?',$id,$uid);
    }
}
function resumeFormat(string $path,string $bytes,string $mime):string {
    if($mime==='application/pdf'&&str_starts_with($bytes,'%PDF-')&&str_contains(substr($bytes,-2048),'%%EOF'))return $mime;
    if(class_exists('ZipArchive')&&str_starts_with($bytes,"PK\x03\x04")){
        $z=new ZipArchive();
        if($z->open($path)===true){
            $size=0;
            for($i=0;$i<$z->numFiles;$i++){
                $entry=$z->statIndex($i);$size+=$entry['size'];
                if($i>1000||$size>24000000||preg_match('~vbaProject|embeddings/|\.\./|\.exe$~i',$entry['name']))respond(415,['error'=>'Unsupported Word file']);
            }
            $types=$z->getFromName('[Content_Types].xml');
            $doc=$z->getFromName('word/document.xml');
            $z->close();
            if($types&&$doc&&str_contains($types,'wordprocessingml.document.main+xml')&&!str_contains($doc,'<!DOCTYPE')&&str_contains($doc,'<w:document')&&function_exists('simplexml_load_string')&&@simplexml_load_string($doc,'SimpleXMLElement',LIBXML_NONET)!==false)return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        }
    }
    respond(415,['error'=>'Choose a valid PDF or DOCX résumé up to 2 MB']);
}
function candidateSkills(string $s):array{
    $aliases=['js'=>'javascript','ts'=>'typescript','reactjs'=>'react','react.js'=>'react','nodejs'=>'node.js','ms excel'=>'excel','postgres'=>'postgresql','html5'=>'html','css3'=>'css'];
    return array_values(array_unique(array_filter(array_map(static fn($v)=>$aliases[trim($v)]??trim($v),preg_split('/[,;\n]/',strtolower($s))))));
}
