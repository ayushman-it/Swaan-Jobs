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
   $rows[]=array_merge($d,['id'=>$row['id'],'city'=>$row['city'],'kind'=>$row['kind'],'offer'=>$row['offer'],'price'=>(int)$row['price'],'published'=>(bool)$row['published'],'mine'=>$row['owner']===$uid]);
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
 foreach($photos as $photo){if(!is_string($photo)||strlen($photo)>1500||!filter_var($photo,FILTER_VALIDATE_URL)||parse_url($photo,PHP_URL_SCHEME)!=='https'||parse_url($photo,PHP_URL_USER)!==null)respond(422,['error'=>'Use HTTPS photo URLs']);}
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
  $layout=['width'=>$w,'depth'=>$h,'plotWidth'=>$pw,'plotDepth'=>$ph,'statuses'=>array_values($statuses)];
 }
 $d=['layout'=>$layout,'title'=>$title,'areaSqFt'=>$area,'location'=>['lat'=>$lat,'lon'=>$lon],'photos'=>array_values($photos),'description'=>propertyText($p['description']??'',5000),'locality'=>propertyText($p['locality']??'',150),'facilities'=>propertyText($p['facilities']??'',500),'seller'=>propertyText($p['seller']??'',100),'phone'=>$phone];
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
