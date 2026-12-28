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
    $now=time();
    $db->prepare('DELETE FROM local_gig_profiles WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id=owner)')->execute();
    $db->exec("CREATE TABLE IF NOT EXISTS local_gig_setup (owner TEXT PRIMARY KEY, details TEXT NOT NULL, verification TEXT NOT NULL DEFAULT 'required')");
    $db->exec('DELETE FROM local_gig_setup WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id=owner)');
    if (isset($_GET['profile'])) {
        $q=$db->prepare('SELECT details,verification FROM local_gig_setup WHERE owner=?');
        $q->execute([$uid]); $row=$q->fetch(PDO::FETCH_ASSOC);
        if ($method==='GET') respond(200,['profile'=>$row?json_decode($row['details'],true):null,'verification'=>$row['verification']??'required']);
        if ($method!=='POST') respond(405,['error'=>'Method not allowed']);
        if (explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json') respond(415,['error'=>'JSON required']);
        $raw=file_get_contents('php://input',false,null,0,8193); $p=json_decode($raw,true);
        if(strlen($raw)>8192||!is_array($p)) respond(422,['error'=>'Invalid profile']);
        $clean=[];
        foreach(['name'=>100,'city'=>100,'area'=>100,'phone'=>10,'category'=>40,'skills'=>300,'qualification'=>200,'experience'=>100,'about'=>1000,'workType'=>30] as $key=>$limit){
            $v=$p[$key]??''; if(!is_string($v)||strlen($v)>$limit||!preg_match('//u',$v)) respond(422,['error'=>'Invalid '.$key]); $clean[$key]=trim($v);
        }
        if(!$clean['name']||!$clean['city']||!$clean['area']||!preg_match('/^[6-9][0-9]{9}$/D',$clean['phone'])||!in_array($clean['category'],GIG_CATEGORIES,true)||!in_array($clean['workType'],['Full-time','Part-time','Freelance','On-demand'],true)) respond(422,['error'=>'Complete required profile details']);
        $db->beginTransaction();
        $db->prepare("INSERT INTO local_gig_setup(owner,details) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET details=excluded.details,verification=CASE WHEN local_gig_setup.details=excluded.details THEN local_gig_setup.verification ELSE 'required' END")->execute([$uid,json_encode($clean,JSON_THROW_ON_ERROR)]);
        $db->prepare('UPDATE local_gig_profiles SET available=0,lat=NULL,lon=NULL WHERE owner=?')->execute([$uid]);
        $db->commit();
        respond(200,['ok'=>true,'verification'=>'required']);
    }
    $category=$_GET['category']??'';
    if (!in_array($category,GIG_CATEGORIES,true)) respond(422,['error'=>'Invalid category']);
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
    $q=$db->prepare('SELECT g.*,m.name FROM local_gig_profiles g JOIN members m ON m.id=g.owner JOIN local_gig_setup v ON v.owner=g.owner AND v.verification=\'approved\' WHERE g.category=? AND g.owner<>? AND g.available=1 AND g.contact_consent=1 AND g.updated_at>=? AND (?=\'\' OR lower(g.city)=lower(?)) AND (?=\'\' OR lower(g.area)=lower(?))');
    $q->execute([$category,$uid,$now-GIG_AVAILABILITY_TTL,$city,$city,$area,$area]);
    $out=[];
    foreach($q as $row){
        $d=gigDistance($lat,$lon,(float)$row['lat'],(float)$row['lon']);
        if($d>$radius) continue;
        $out[]=['name'=>$row['name'],'area'=>$row['area'],'phone'=>$row['phone'],'distance'=>round($d,1),'lat'=>round((float)$row['lat'],3),'lon'=>round((float)$row['lon'],3)];
    }
    usort($out,static fn($a,$b)=>$a['distance']<=>$b['distance']);
    respond(200,['workers'=>array_slice($out,0,50)]);
}
