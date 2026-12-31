<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
function propertySchema(PDO $db): void {
 $db->exec("CREATE TABLE IF NOT EXISTS property_listings (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, city TEXT NOT NULL COLLATE NOCASE,
 kind TEXT NOT NULL, offer TEXT NOT NULL, price INTEGER NOT NULL, details TEXT NOT NULL,
 published INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS property_search ON property_listings(city,offer,kind,published,price);
 DELETE FROM property_listings WHERE owner NOT IN (SELECT id FROM accounts)");
}
function propertyText(mixed $v,int $max): string {
 if(!is_string($v)||strlen($v)>$max)respond(422,['error'=>'Invalid text field']);
 return trim($v);
}
function propertyNumber(mixed $v,float $min,float $max): float {
 if(!is_int($v)&&!is_float($v)||!is_finite((float)$v)||$v<$min||$v>$max)respond(422,['error'=>'Invalid numeric field']);
 return (float)$v;
}
function propertyHandle(string $uid,string $method): never {
 $db=db(); propertySchema($db);
 $q=$db->prepare('SELECT 1 FROM accounts WHERE id=?');$q->execute([$uid]);
 if(!$q->fetchColumn())respond(401,['error'=>'Sign in again']);
 $id=$_GET['id']??'';
 if(!is_string($id)||($id!==''&&!preg_match('/^SWP-[A-F0-9]{24}$/D',$id)))respond(422,['error'=>'Invalid property ID']);
 if(isset($_GET['route'])){
  if($method!=='POST')respond(405,['error'=>'Method not allowed']);
  $base=rtrim((string)getenv('SWAAN_OSRM_URL'),'/');
  if(!$base||parse_url($base,PHP_URL_SCHEME)!=='https'||!function_exists('curl_init'))respond(503,['error'=>'Road routing provider not configured']);
  $q=$db->prepare('SELECT details FROM property_listings WHERE id=? AND published=1');$q->execute([$id]);$d=$q->fetchColumn();
  if(!$d)respond(404,['error'=>'Property unavailable']);
  $dest=json_decode($d,true)['location'];
  $p=json_decode(file_get_contents('php://input',false,null,0,2048),true);
  $lat=propertyNumber($p['lat']??null,-85,85);$lon=propertyNumber($p['lon']??null,-180,180);
  $last=(int)($_SESSION['property_route_at']??0);if(time()-$last<5)respond(429,['error'=>'Please retry in a few seconds']);$_SESSION['property_route_at']=time();session_write_close();
  $url=$base.'/route/v1/driving/'.sprintf('%.6F,%.6F;%.6F,%.6F',$lon,$lat,$dest['lon'],$dest['lat']).'?overview=simplified&geometries=geojson&steps=false';
  $ch=curl_init($url);curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>12,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_FOLLOWLOCATION=>false]);$raw=curl_exec($ch);$status=curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
  $result=is_string($raw)&&strlen($raw)<2000000?json_decode($raw,true):null;
  $r=$result['routes'][0]??null;if($status!==200||($result['code']??'')!=='Ok'||!is_array($r))respond(503,['error'=>'Road route unavailable']);
  $coords=$r['geometry']['coordinates']??[];if(count($coords)<2||count($coords)>5000)respond(503,['error'=>'Route geometry unavailable']);
  $points=[];foreach($coords as $v){if(!is_array($v)||count($v)<2||!is_numeric($v[0])||!is_numeric($v[1])||abs($v[0])>180||abs($v[1])>85)respond(503,['error'=>'Invalid route']);$points[]=['lon'=>(float)$v[0],'lat'=>(float)$v[1]];}
  respond(200,['points'=>$points,'distanceKm'=>round($r['distance']/1000,1),'minutes'=>(int)ceil($r['duration']/60)]);
 }
 if($method==='GET'){
  $mine=isset($_GET['mine']);
  $sql='SELECT id,owner,city,kind,offer,price,details,published,updated FROM property_listings WHERE '.($mine?'owner=?':'published=1');
  $args=$mine?[$uid]:[];
  if($id!==''){$sql.=' AND id=?';$args[]=$id;}
  if(!$mine&&$id===''){
   $city=propertyText($_GET['city']??'',100);if($city==='')respond(422,['error'=>'Choose a city']);
   $sql.=' AND city=?';$args[]=$city;
   foreach(['kind','offer'] as $key){if(isset($_GET[$key])&&$_GET[$key]!==''){$sql.=" AND $key=?";$args[]=propertyText($_GET[$key],24);}}
   foreach(['min'=>' >= ','max'=>' <= '] as $key=>$op){if(isset($_GET[$key])){if(!is_string($_GET[$key])||!ctype_digit($_GET[$key]))respond(422,['error'=>'Invalid budget']);$sql.=' AND price'.$op.'?';$args[]=(int)$_GET[$key];}}
  }
  $q=$db->prepare($sql.' ORDER BY updated DESC LIMIT 100');$q->execute($args);
  $rows=[];foreach($q->fetchAll(PDO::FETCH_ASSOC) as $row){
   $d=json_decode($row['details'],true,32,JSON_THROW_ON_ERROR);
   $rows[]=array_merge($d,['id'=>$row['id'],'city'=>$row['city'],'kind'=>$row['kind'],'offer'=>$row['offer'],'price'=>(int)$row['price'],'published'=>(bool)$row['published'],'mine'=>$row['owner']===$uid,'sellerId'=>$row['published']?$row['owner']:null]);
  }
  respond(200,['listings'=>$rows]);
 }
 if($method==='DELETE'){
  if($id==='')respond(422,['error'=>'Choose a listing']);
  $q=$db->prepare('DELETE FROM property_listings WHERE id=? AND owner=?');$q->execute([$id,$uid]);
  if(!$q->rowCount())respond(404,['error'=>'Listing not found']);respond(200,['ok'=>true]);
 }
 if(!in_array($method,['POST','PUT'],true))respond(405,['error'=>'Method not allowed']);
 if(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json')respond(415,['error'=>'JSON required']);
 $raw=file_get_contents('php://input',false,null,0,2000001);
 if(strlen($raw)>2000000)respond(413,['error'=>'Listing too large']);
 $p=json_decode($raw,true,32);if(!is_array($p))respond(422,['error'=>'Invalid listing']);
 $city=propertyText($p['city']??'',100);$title=propertyText($p['title']??'',150);
 $kind=$p['kind']??'';$offer=$p['offer']??'';
 if(!$city||!$title||!in_array($kind,['office','home','flat','plot','commercial'],true)||!in_array($offer,['rent','sale'],true))respond(422,['error'=>'Complete title, city, type and offer']);
 $price=propertyNumber($p['price']??null,1,100000000000);
 $area=propertyNumber($p['areaSqFt']??null,1,1000000000);
 $lat=propertyNumber($p['location']['lat']??null,-85,85);$lon=propertyNumber($p['location']['lon']??null,-180,180);
 $published=($p['published']??false)===true;
 if($published&&($p['locationConsent']??false)!==true)respond(422,['error'=>'Consent to publish property location is required']);
 $photos=$p['photos']??[];if(!is_array($photos)||count($photos)>8)respond(422,['error'=>'Maximum eight photos']);
 foreach($photos as $photo){
  if(!is_string($photo))respond(422,['error'=>'Invalid photo']);
  if(str_starts_with($photo,'data:image/jpeg;base64,')){
   if(strlen($photo)>220000)respond(422,['error'=>'Photo too large']);
   $bytes=base64_decode(substr($photo,23),true);$info=$bytes!==false?@getimagesizefromstring($bytes):false;
   if(!$info||$info[2]!==IMAGETYPE_JPEG||$info[0]>1000||$info[1]>1000)respond(422,['error'=>'Invalid JPEG photo']);
  }elseif(strlen($photo)>1500||!filter_var($photo,FILTER_VALIDATE_URL)||parse_url($photo,PHP_URL_SCHEME)!=='https'||parse_url($photo,PHP_URL_USER)!==null)respond(422,['error'=>'Use HTTPS photo URLs']);
 }
 $phone=propertyText($p['phone']??'',20);
 if($phone!==''&&!preg_match('/^[6-9][0-9]{9}$/D',$phone))respond(422,['error'=>'Invalid contact number']);
 if(($p['contactConsent']??false)!==true)$phone='';
 $layout=$p['layout']??null;
 if($layout!==null){
  if($kind!=='plot'||!is_array($layout))respond(422,['error'=>'Plot layouts require a plot listing']);
  $w=propertyNumber($layout['width']??null,1,100000);$h=propertyNumber($layout['depth']??null,1,100000);
  $pw=propertyNumber($layout['plotWidth']??null,1,$w);$ph=propertyNumber($layout['plotDepth']??null,1,$h);
  $cols=(int)floor($w/$pw);$rows=(int)floor($h/$ph);$n=$cols*$rows;
  if($n<1||$n>500)respond(422,['error'=>'Layout must contain 1–500 plots']);
  $statuses=$layout['statuses']??[];
  if(!is_array($statuses)||count($statuses)!==$n)respond(422,['error'=>'Invalid inventory']);
  foreach($statuses as $status)if(!in_array($status,['available','booked','sold'],true))respond(422,['error'=>'Invalid plot status']);
  $geo=null;
  if(isset($layout['geo'])){
   $g=$layout['geo'];if(!is_array($g)||$w>2000||$h>2000||($g['confirmed']??false)!==true)respond(422,['error'=>'Confirm surveyed origin for sites up to 2 km']);
   $geo=['lat'=>propertyNumber($g['lat']??null,-80,80),'lon'=>propertyNumber($g['lon']??null,-179,179),'bearing'=>propertyNumber($g['bearing']??null,0,360),'confirmed'=>true];
  }
  $layout=['width'=>$w,'depth'=>$h,'plotWidth'=>$pw,'plotDepth'=>$ph,'statuses'=>array_values($statuses),'geo'=>$geo];
 }
 $boundary=$p['surveyBoundary']??[];
 if(!is_array($boundary)||count($boundary)>40||(count($boundary)>0&&count($boundary)<3))respond(422,['error'=>'Invalid surveyed boundary']);
 if($boundary&&($kind!=='plot'||$layout!==null))respond(422,['error'=>'Irregular boundary is separate from rectangular inventory']);
 $cleanBoundary=[];foreach($boundary as $point){if(!is_array($point))respond(422,['error'=>'Invalid vertex']);$cleanBoundary[]=['lat'=>propertyNumber($point['lat']??null,-80,80),'lon'=>propertyNumber($point['lon']??null,-179,179)];}
 if($cleanBoundary){$a=$cleanBoundary[0];foreach($cleanBoundary as $b){if(hypot(($b['lat']-$a['lat'])*111320,($b['lon']-$a['lon'])*111320*cos(deg2rad($a['lat'])))>2000)respond(422,['error'=>'Boundary exceeds site limit']);}
 $n=count($cleanBoundary);$area=0;for($i=0;$i<$n;$i++){$a=$cleanBoundary[$i];$b=$cleanBoundary[($i+1)%$n];if($a===$b)respond(422,['error'=>'Duplicate boundary vertex']);$area+=$a['lon']*$b['lat']-$b['lon']*$a['lat'];}if(abs($area)<1e-12)respond(422,['error'=>'Boundary area too small']);}
 $d=['surveyBoundary'=>$cleanBoundary,'layout'=>$layout,'title'=>$title,'areaSqFt'=>$area,'location'=>['lat'=>$lat,'lon'=>$lon],'photos'=>array_values($photos),'description'=>propertyText($p['description']??'',5000),'locality'=>propertyText($p['locality']??'',150),'facilities'=>propertyText($p['facilities']??'',500),'seller'=>propertyText($p['seller']??'',100),'phone'=>$phone];
 if($method==='POST'){
  if($id!=='')respond(422,['error'=>'Unexpected ID']);
  $id='SWP-'.strtoupper(bin2hex(random_bytes(12)));
  $q=$db->prepare('INSERT INTO property_listings VALUES(?,?,?,?,?,?,?,?,?)');
  $q->execute([$id,$uid,$city,$kind,$offer,(int)$price,json_encode($d,JSON_THROW_ON_ERROR),(int)$published,time()]);
 }else{
  if($id==='')respond(422,['error'=>'Choose a listing']);
  $q=$db->prepare('SELECT 1 FROM property_listings WHERE id=? AND owner=?');$q->execute([$id,$uid]);if(!$q->fetchColumn())respond(404,['error'=>'Listing not found']);
  $q=$db->prepare('UPDATE property_listings SET city=?,kind=?,offer=?,price=?,details=?,published=?,updated=? WHERE id=? AND owner=?');
  $q->execute([$city,$kind,$offer,(int)$price,json_encode($d,JSON_THROW_ON_ERROR),(int)$published,time(),$id,$uid]);
 }
 respond(200,['id'=>$id]);
}
