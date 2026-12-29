<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

// Local gigs foundation. Not exposed until authenticated routing is integrated.
const GIG_CATEGORIES = ['electrician','plumber','driver','carpenter','ac service','appliance repair','painter','engineer','it support','part-time'];
const GIG_RADII = [1,3,5,10,25];
const GIG_AVAILABILITY_TTL = 180;

function gigSchema(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS local_gig_profiles (
        owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        city TEXT NOT NULL,
        area TEXT NOT NULL,
        phone TEXT NOT NULL,
        contact_consent INTEGER NOT NULL DEFAULT 0,
        available INTEGER NOT NULL DEFAULT 0,
        lat REAL, lon REAL,
        updated_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(owner, category)
    );
    CREATE INDEX IF NOT EXISTS local_gig_search
        ON local_gig_profiles(category, available, updated_at);");
}

function gigCoordinates(mixed $lat, mixed $lon): bool {
    return (is_int($lat)||is_float($lat)) && (is_int($lon)||is_float($lon))
        && is_finite((float)$lat) && is_finite((float)$lon)
        && abs($lat)<=90 && abs($lon)<=180;
}

function gigDistance(float $lat, float $lon, float $otherLat, float $otherLon): float {
    $a=sin(deg2rad($otherLat-$lat)/2)**2
        + cos(deg2rad($lat))*cos(deg2rad($otherLat))*sin(deg2rad($otherLon-$lon)/2)**2;
    return 6371*2*asin(sqrt(max(0,min(1,$a))));
}

function gigHandle(string $uid,string $method): never {
    $db=db(); gigSchema($db);
    require_once __DIR__.'/push.php';
    $db->exec("CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, recipient TEXT, actor TEXT, action TEXT, job INTEGER, seen INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS chat_state (owner TEXT, peer TEXT, folder TEXT DEFAULT 'Inbox', cleared INTEGER DEFAULT 0, PRIMARY KEY(owner,peer));");
    pushSchema($db);
    $now=time();
    $db->prepare('DELETE FROM local_gig_profiles WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id=owner)')->execute();
    $db->exec("CREATE TABLE IF NOT EXISTS local_gig_setup (owner TEXT PRIMARY KEY, details TEXT NOT NULL, verification TEXT NOT NULL DEFAULT 'required')");
    $db->exec('DELETE FROM local_gig_setup WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id=owner)');
    $db->exec("CREATE TABLE IF NOT EXISTS local_gig_proofs (owner TEXT PRIMARY KEY, revision TEXT NOT NULL, mime TEXT NOT NULL, sealed BLOB NOT NULL, submitted INTEGER NOT NULL)");
    $db->exec('DELETE FROM local_gig_proofs WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id=owner)');
    require_once __DIR__.'/local-bookings.php';
    localBookingSchema($db);
    if(isset($_GET['bookings'])) localBookingHandle($db,$uid,$method);
    if(isset($_GET['lookup'])){
        if($method!=='GET')respond(405,['error'=>'Method not allowed']);
        $id=$_GET['lookup'];
        if(!is_string($id)||!preg_match('/^SWL-[A-F0-9]{16}$/D',$id))respond(422,['error'=>'Invalid professional ID']);
        $q=$db->prepare("SELECT i.owner,s.details,m.name FROM local_public_ids i JOIN local_gig_setup s ON s.owner=i.owner JOIN members m ON m.id=i.owner JOIN accounts a ON a.id=i.owner WHERE i.public_id=? AND s.verification='approved' AND EXISTS(SELECT 1 FROM local_gig_profiles g WHERE g.owner=i.owner AND g.contact_consent=1 AND g.category=json_extract(s.details,'$.category'))");
        $q->execute([$id]);$row=$q->fetch(PDO::FETCH_ASSOC);
        if(!$row||localBlocked($db,$uid,$row['owner']))respond(404,['error'=>'Professional unavailable']);
        $d=json_decode($row['details'],true)?:[];
        $q=$db->prepare('SELECT phone,lat,lon FROM local_gig_profiles WHERE owner=? AND category=? AND available=1 AND contact_consent=1 AND updated_at>=?');$q->execute([$row['owner'],$d['category']??'',time()-GIG_AVAILABILITY_TTL]);$online=$q->fetch(PDO::FETCH_ASSOC);
        respond(200,['worker'=>['publicId'=>$id,'name'=>$d['name']??$row['name'],'category'=>$d['category']??'','city'=>$d['city']??'','area'=>$d['area']??'','qualification'=>$d['qualification']??'','workType'=>$d['workType']??'','price'=>$d['price']??'','priceUnit'=>$d['priceUnit']??'','about'=>$d['about']??'','skills'=>$d['skills']??'','experience'=>$d['experience']??'','phone'=>$online['phone']??'','distance'=>null,'lat'=>$online?round((float)$online['lat'],3):0,'lon'=>$online?round((float)$online['lon'],3):0,'online'=>(bool)$online]]);
    }
    if (isset($_GET['proof']) || isset($_GET['review'])) {
        $key=base64_decode((string)getenv('SWAAN_GIG_PROOF_KEY'),true);
        $reviewers=array_filter(array_map('trim',explode(',',(string)getenv('SWAAN_GIG_REVIEWERS'))));
        if (!function_exists('sodium_crypto_secretbox') || !is_string($key) || strlen($key)!==32 || !$reviewers) respond(503,['error'=>'Secure verification is not configured yet']);
        if (isset($_GET['review'])) {
            if(!in_array($uid,$reviewers,true)) respond(403,['error'=>'Reviewer access required']);
            $target=$_GET['owner']??'';
            if($method==='GET' && $target===''){
                $rows=$db->query("SELECT p.owner,p.revision,p.submitted,s.details FROM local_gig_proofs p JOIN local_gig_setup s ON s.owner=p.owner WHERE s.verification='pending' ORDER BY p.submitted LIMIT 100")->fetchAll(PDO::FETCH_ASSOC);
                respond(200,['pending'=>$rows]);
            }
            if(!is_string($target)||$target===$uid) respond(403,['error'=>'Invalid review target']);
            $q=$db->prepare("SELECT p.* FROM local_gig_proofs p JOIN local_gig_setup s ON s.owner=p.owner WHERE p.owner=? AND s.verification='pending'");
            $q->execute([$target]);$proof=$q->fetch(PDO::FETCH_ASSOC);
            if(!$proof) respond(404,['error'=>'Pending proof not found']);
            if($method==='GET'){
                $blob=$proof['sealed'];$nonce=substr($blob,0,24);
                $plain=sodium_crypto_secretbox_open(substr($blob,24),$nonce,$key);
                if($plain===false) respond(503,['error'=>'Proof unavailable']);
                header('Content-Type: application/octet-stream');header('Content-Disposition: attachment; filename="identity-proof"');echo $plain;exit;
            }
            if($method!=='POST') respond(405,['error'=>'Method not allowed']);
            $p=json_decode(file_get_contents('php://input',false,null,0,2048),true);
            if(!is_array($p)||!in_array($p['decision']??null,['approved','rejected'],true)||($p['revision']??null)!==$proof['revision']) respond(422,['error'=>'Invalid review decision']);
            $db->exec('BEGIN IMMEDIATE');
            $q=$db->prepare("UPDATE local_gig_setup SET verification=? WHERE owner=? AND verification='pending' AND EXISTS(SELECT 1 FROM local_gig_proofs WHERE owner=? AND revision=?)");
            $q->execute([$p['decision'],$target,$target,$proof['revision']]);
            if(!$q->rowCount()){$db->exec('ROLLBACK');respond(409,['error'=>'Proof changed; reload']);}
            $db->prepare('DELETE FROM local_gig_proofs WHERE owner=?')->execute([$target]);
            localNotice($db,$target,$uid,'local-id-'.$p['decision']);
            $db->exec('COMMIT');pushFlushIfDue($db);respond(200,['ok'=>true]);
        }
        if($method!=='POST') respond(405,['error'=>'Method not allowed']);
        $file=$_FILES['proof']??null;
        if(!$file||$file['error']!==UPLOAD_ERR_OK||$file['size']<1||$file['size']>5*1024*1024||!is_uploaded_file($file['tmp_name'])) respond(422,['error'=>'Choose a JPG, PNG or PDF up to 5 MB']);
        $mime=(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        if(!in_array($mime,['image/jpeg','image/png','application/pdf'],true)) respond(415,['error'=>'Unsupported document']);
        $plain=file_get_contents($file['tmp_name']);if($plain===false) respond(422,['error'=>'Unreadable document']);
        $nonce=random_bytes(24);$sealed=$nonce.sodium_crypto_secretbox($plain,$nonce,$key);
        $db->exec('BEGIN IMMEDIATE');
        $q=$db->prepare("UPDATE local_gig_setup SET verification='pending' WHERE owner=? AND verification IN ('required','rejected','pending')");
        $q->execute([$uid]);if(!$q->rowCount()){$db->exec('ROLLBACK');respond(409,['error'=>'Save your profile first']);}
        $q=$db->prepare('INSERT OR REPLACE INTO local_gig_proofs VALUES(?,?,?,?,?)');
        $q->bindValue(1,$uid);$q->bindValue(2,bin2hex(random_bytes(16)));$q->bindValue(3,$mime);$q->bindValue(4,$sealed,PDO::PARAM_LOB);$q->bindValue(5,time(),PDO::PARAM_INT);$q->execute();
        $db->exec('COMMIT');respond(200,['verification'=>'pending']);
    }
    if (isset($_GET['profile'])) {
        $q=$db->prepare('SELECT details,verification FROM local_gig_setup WHERE owner=?');
        $q->execute([$uid]); $row=$q->fetch(PDO::FETCH_ASSOC);
        if ($method==='GET') respond(200,['profile'=>$row?json_decode($row['details'],true):null,'verification'=>$row['verification']??'required']);
        if ($method!=='POST') respond(405,['error'=>'Method not allowed']);
        if (explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json') respond(415,['error'=>'JSON required']);
        $raw=file_get_contents('php://input',false,null,0,8193); $p=json_decode($raw,true);
        if(strlen($raw)>8192||!is_array($p)) respond(422,['error'=>'Invalid profile']);
        $clean=[];
        foreach(['name'=>100,'city'=>100,'area'=>100,'phone'=>10,'category'=>40,'skills'=>300,'qualification'=>200,'experience'=>100,'about'=>1000,'workType'=>30,'price'=>12,'priceUnit'=>20] as $key=>$limit){
            $v=$p[$key]??''; if(!is_string($v)||strlen($v)>$limit||!preg_match('//u',$v)) respond(422,['error'=>'Invalid '.$key]); $clean[$key]=trim($v);
        }
        if(!$clean['name']||!$clean['city']||!$clean['area']||!preg_match('/^[6-9][0-9]{9}$/D',$clean['phone'])||!in_array($clean['category'],GIG_CATEGORIES,true)||!in_array($clean['workType'],['Full-time','Part-time','Freelance','On-demand'],true)) respond(422,['error'=>'Complete required profile details']);
        if($clean['price']!=='' && (!preg_match('/^[0-9]{1,6}$/D',$clean['price']) || (int)$clean['price']<1 || !in_array($clean['priceUnit'],['visit','hour','day','job'],true))) respond(422,['error'=>'Enter a valid starting price and unit']);
        $db->beginTransaction();
        $db->prepare("INSERT INTO local_gig_setup(owner,details) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET details=excluded.details,verification=CASE WHEN local_gig_setup.details=excluded.details THEN local_gig_setup.verification ELSE 'required' END")->execute([$uid,json_encode($clean,JSON_THROW_ON_ERROR)]);
        $db->prepare('UPDATE local_gig_profiles SET available=0,lat=NULL,lon=NULL WHERE owner=?')->execute([$uid]);
        $db->prepare("DELETE FROM local_gig_proofs WHERE owner=? AND EXISTS(SELECT 1 FROM local_gig_setup WHERE owner=? AND verification='required')")->execute([$uid,$uid]);
        $q=$db->prepare('SELECT verification FROM local_gig_setup WHERE owner=?');$q->execute([$uid]);$status=$q->fetchColumn();
        $db->commit();
        respond(200,['ok'=>true,'verification'=>$status]);
    }
    $category=$_GET['category']??'';
    if (!in_array($category,GIG_CATEGORIES,true) && !($method==='GET' && $category==='all')) respond(422,['error'=>'Invalid category']);
    if ($method==='POST') {
        if (explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json') respond(415,['error'=>'JSON required']);
        $raw=file_get_contents('php://input',false,null,0,4097);
        $p=json_decode($raw,true);
        if(strlen($raw)>4096 || !is_array($p)) respond(422,['error'=>'Invalid input']);
        if (($p['online']??null)===false) {
            $db->prepare('UPDATE local_gig_profiles SET available=0,lat=NULL,lon=NULL WHERE owner=? AND category=?')->execute([$uid,$category]);
            respond(200,['ok'=>true]);
        }
        $verify=$db->prepare("SELECT details FROM local_gig_setup WHERE owner=? AND verification='approved'");
        $verify->execute([$uid]); $approved=$verify->fetchColumn();
        if(!$approved) respond(403,['error'=>'ID verification is required before going online']);
        $saved=json_decode($approved,true);
        if(($saved['category']??null)!==$category||($saved['phone']??null)!==($p['phone']??null)||($saved['city']??null)!==($p['city']??null)||($saved['area']??null)!==($p['area']??null)) respond(403,['error'=>'Save and verify your updated profile first']);
        $city=$p['city']??null; $area=$p['area']??null; $phone=$p['phone']??null;
        if (($p['online']??null)!==true || ($p['consent']??null)!==true ||
            !is_string($city)||!is_string($area)||!is_string($phone)||
            !trim($city)||!trim($area)||strlen($city)>100||strlen($area)>100||
            !preg_match('/^[6-9][0-9]{9}$/D',$phone)||!gigCoordinates($p['lat']??null,$p['lon']??null))
            respond(422,['error'=>'Enter city, area, valid phone and allow location sharing']);
        $db->prepare('INSERT INTO local_gig_profiles(owner,category,city,area,phone,contact_consent,available,lat,lon,updated_at) VALUES(?,?,?,?,?,1,1,?,?,?) ON CONFLICT(owner,category) DO UPDATE SET city=excluded.city,area=excluded.area,phone=excluded.phone,contact_consent=1,available=1,lat=excluded.lat,lon=excluded.lon,updated_at=excluded.updated_at')->execute([$uid,$category,trim($city),trim($area),$phone,$p['lat'],$p['lon'],$now]);
        respond(200,['ok'=>true]);
    }
    if ($method!=='GET') respond(405,['error'=>'Method not allowed']);
    $lat=filter_var($_GET['lat']??null,FILTER_VALIDATE_FLOAT); $lon=filter_var($_GET['lon']??null,FILTER_VALIDATE_FLOAT);
    $radius=filter_var($_GET['radius']??null,FILTER_VALIDATE_INT);
    if(!gigCoordinates($lat,$lon)||!in_array($radius,GIG_RADII,true)) respond(422,['error'=>'Invalid search location']);
    $city=$_GET['city']??''; $area=$_GET['area']??'';
    if(!is_string($city)||!is_string($area)||strlen($city)>100||strlen($area)>100) respond(422,['error'=>'Invalid area']);
    $q=$db->prepare('SELECT g.*,m.name,v.details FROM local_gig_profiles g JOIN members m ON m.id=g.owner JOIN local_gig_setup v ON v.owner=g.owner AND v.verification=\'approved\' WHERE (?=\'all\' OR g.category=?) AND g.owner<>? AND g.available=1 AND g.contact_consent=1 AND g.updated_at>=? AND (?=\'\' OR lower(g.city)=lower(?)) AND (?=\'\' OR lower(g.area)=lower(?))');
    $q->execute([$category,$category,$uid,$now-GIG_AVAILABILITY_TTL,$city,$city,$area,$area]);
    $out=[];
    foreach($q as $row){
        if(localBlocked($db,$uid,$row['owner']))continue;
        $d=gigDistance($lat,$lon,(float)$row['lat'],(float)$row['lon']);
        if($d>$radius) continue;
        $details=json_decode($row['details'],true)?:[];
        $out[]=['publicId'=>localPublicId($db,$row['owner']),'city'=>$row['city'],'qualification'=>$details['qualification']??'','workType'=>$details['workType']??'','category'=>$row['category'],'price'=>$details['price']??'','priceUnit'=>$details['priceUnit']??'','about'=>$details['about']??'','skills'=>$details['skills']??'','experience'=>$details['experience']??'','name'=>$details['name']??$row['name'],'area'=>$row['area'],'phone'=>$row['phone'],'distance'=>round($d,1),'lat'=>round((float)$row['lat'],3),'lon'=>round((float)$row['lon'],3)];
    }
    usort($out,static fn($a,$b)=>$a['distance']<=>$b['distance']);
    respond(200,['workers'=>array_slice($out,0,50)]);
}
