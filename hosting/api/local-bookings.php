<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
function localNotice(PDO $db,string $recipient,string $actor,string $action):void{
 if($recipient===$actor)return;
 $db->prepare('INSERT INTO events(recipient,actor,action,job) VALUES(?,?,?,NULL)')->execute([$recipient,$actor,$action]);
 $event=(int)$db->lastInsertId();
 $page=str_starts_with($action,'local-id-')||$action==='local-review'?'dashboard':'bookings';
 $db->prepare('INSERT INTO radar_event_meta(event,route) VALUES(?,?)')->execute([$event,'/local-gigs?page='.$page]);
}
function localBookingSchema(PDO $db):void{
 $db->exec("CREATE TABLE IF NOT EXISTS local_public_ids (owner TEXT PRIMARY KEY, public_id TEXT NOT NULL UNIQUE);
 CREATE TABLE IF NOT EXISTS local_bookings (id TEXT PRIMARY KEY, customer TEXT NOT NULL, worker TEXT NOT NULL, category TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested', created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS local_booking_customer ON local_bookings(customer,worker,status);
 CREATE INDEX IF NOT EXISTS local_booking_worker ON local_bookings(worker,status);
 CREATE TABLE IF NOT EXISTS local_review_reports (review TEXT NOT NULL, reporter TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(review,reporter)); CREATE TABLE IF NOT EXISTS local_review_hidden (review TEXT PRIMARY KEY, moderator TEXT NOT NULL, created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS local_reviews (id TEXT PRIMARY KEY, booking TEXT NOT NULL UNIQUE, customer TEXT NOT NULL, worker TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT NOT NULL, created INTEGER NOT NULL)");
}
function localPublicId(PDO $db,string $owner):string{
 $q=$db->prepare('SELECT public_id FROM local_public_ids WHERE owner=?');$q->execute([$owner]);$id=$q->fetchColumn();
 if(!$id){$db->prepare('INSERT OR IGNORE INTO local_public_ids VALUES(?,?)')->execute([$owner,'SWL-'.strtoupper(bin2hex(random_bytes(8)))]);$q->execute([$owner]);$id=$q->fetchColumn();}
 return (string)$id;
}
function localBlocked(PDO $db,string $a,string $b):bool{
 if(!tableExists($db,'user_blocks'))return false;
 $q=$db->prepare('SELECT 1 FROM user_blocks WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)');$q->execute([$a,$b,$b,$a]);return (bool)$q->fetchColumn();
}
function localReviewSummary(PDO $db,string $worker):array{
 $q=$db->prepare('SELECT COUNT(*) AS total,AVG(rating) AS average FROM local_reviews WHERE worker=? AND NOT EXISTS(SELECT 1 FROM local_review_hidden h WHERE h.review=local_reviews.id)');$q->execute([$worker]);$v=$q->fetch(PDO::FETCH_ASSOC);
 $q=$db->prepare('SELECT r.id,r.rating,r.comment,r.created,m.name FROM local_reviews r JOIN members m ON m.id=r.customer WHERE worker=? AND NOT EXISTS(SELECT 1 FROM local_review_hidden h WHERE h.review=r.id) ORDER BY r.created DESC LIMIT 20');$q->execute([$worker]);
 return ['total'=>(int)$v['total'],'average'=>$v['average']===null?null:round((float)$v['average'],1),'reviews'=>$q->fetchAll(PDO::FETCH_ASSOC)];
}
function localBookingHandle(PDO $db,string $uid,string $method):never{
 $moderators=array_filter(array_map('trim',explode(',',(string)getenv('SWAAN_GIG_REVIEWERS'))));
 if(isset($_GET['moderation'])){
  if(!in_array($uid,$moderators,true))respond(403,['error'=>'Moderator access required']);
  if($method==='GET'){respond(200,['reports'=>$db->query("SELECT p.review,p.reason,p.created,r.comment,r.rating,EXISTS(SELECT 1 FROM local_review_hidden h WHERE h.review=r.id) hidden FROM local_review_reports p JOIN local_reviews r ON r.id=p.review ORDER BY p.created DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC)]);}
 }
 if($method==='GET'){
  $target=$_GET['worker']??'';
  if($target!==''){
   if(!is_string($target)||!preg_match('/^SWL-[A-F0-9]{16}$/D',$target))respond(422,['error'=>'Invalid professional ID']);
   $q=$db->prepare("SELECT i.owner FROM local_public_ids i JOIN local_gig_setup s ON s.owner=i.owner JOIN accounts a ON a.id=i.owner WHERE i.public_id=? AND s.verification='approved'");$q->execute([$target]);$worker=$q->fetchColumn();
   if(!$worker||localBlocked($db,$uid,$worker))respond(404,['error'=>'Professional unavailable']);
   $q=$db->prepare('SELECT b.id,b.status,b.category,b.created,EXISTS(SELECT 1 FROM local_reviews r WHERE r.booking=b.id) AS reviewed FROM local_bookings b WHERE b.customer=? AND b.worker=? ORDER BY b.created DESC LIMIT 30');$q->execute([$uid,$worker]);
   respond(200,localReviewSummary($db,$worker)+['bookings'=>$q->fetchAll(PDO::FETCH_ASSOC)]);
  }
  $q=$db->prepare("SELECT b.id,b.status,b.category,b.note,b.created,CASE WHEN b.customer=? THEN 'customer' ELSE 'worker' END AS role, m.name AS peerName FROM local_bookings b JOIN members m ON m.id=CASE WHEN b.customer=? THEN b.worker ELSE b.customer END WHERE b.customer=? OR b.worker=? ORDER BY b.created DESC LIMIT 100");$q->execute([$uid,$uid,$uid,$uid]);respond(200,['bookings'=>$q->fetchAll(PDO::FETCH_ASSOC)]);
 }
 if($method!=='POST')respond(405,['error'=>'Method not allowed']);
 if(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json')respond(415,['error'=>'JSON required']);
 $raw=file_get_contents('php://input',false,null,0,4097);$p=json_decode($raw,true);if(strlen($raw)>4096||!is_array($p))respond(422,['error'=>'Invalid request']);
 $op=$p['action']??'';
 if($op==='report-review'){
  $id=$p['review']??null;$reason=$p['reason']??null;
  if(!is_string($id)||!is_string($reason)||!in_array($reason,['Spam','Abuse','False information','Other'],true))respond(422,['error'=>'Choose a report reason']);
  $q=$db->prepare('SELECT worker,customer FROM local_reviews WHERE id=?');$q->execute([$id]);$row=$q->fetch(PDO::FETCH_ASSOC);
  if(!$row||$row['customer']===$uid||localBlocked($db,$uid,$row['worker']))respond(404,['error'=>'Review unavailable']);
  $db->prepare('INSERT OR IGNORE INTO local_review_reports VALUES(?,?,?,?)')->execute([$id,$uid,$reason,time()]);
  respond(200,['ok'=>true]);
 }
 if(isset($_GET['moderation'])){
  $id=$p['review']??null;
  if(!is_string($id)||!in_array($op,['hide','restore'],true))respond(422,['error'=>'Invalid moderation action']);
  $q=$db->prepare('SELECT 1 FROM local_reviews WHERE id=? AND EXISTS(SELECT 1 FROM local_review_reports WHERE review=?)');$q->execute([$id,$id]);if(!$q->fetchColumn())respond(404,['error'=>'Review unavailable']);
  if($op==='hide')$db->prepare('INSERT OR REPLACE INTO local_review_hidden VALUES(?,?,?)')->execute([$id,$uid,time()]);
  else $db->prepare('DELETE FROM local_review_hidden WHERE review=?')->execute([$id]);
  respond(200,['ok'=>true]);
 }
 $db->exec('BEGIN IMMEDIATE');
 if($op==='request'){
  $target=$p['worker']??'';$category=$p['category']??'';$note=$p['note']??'';
  if(!is_string($target)||!is_string($note)||strlen($note)>500||!trim($note)||!in_array($category,GIG_CATEGORIES,true))respond(422,['error'=>'Describe your service request']);
  $q=$db->prepare("SELECT i.owner FROM local_public_ids i JOIN local_gig_setup s ON s.owner=i.owner JOIN local_gig_profiles g ON g.owner=i.owner JOIN accounts a ON a.id=i.owner WHERE i.public_id=? AND s.verification='approved' AND g.category=? AND g.available=1 AND g.contact_consent=1 AND g.updated_at>=?");$q->execute([$target,$category,time()-GIG_AVAILABILITY_TTL]);$worker=$q->fetchColumn();
  if(!$worker||$worker===$uid||localBlocked($db,$uid,$worker))respond(404,['error'=>'Professional unavailable']);
  $q=$db->prepare("SELECT COUNT(*) FROM local_bookings WHERE customer=? AND status IN ('requested','accepted','work_done')");$q->execute([$uid]);if((int)$q->fetchColumn()>=10)respond(429,['error'=>'Complete or cancel existing requests first']);
  $q=$db->prepare("SELECT 1 FROM local_bookings WHERE customer=? AND worker=? AND status IN ('requested','accepted','work_done')");$q->execute([$uid,$worker]);if($q->fetchColumn())respond(409,['error'=>'You already have an active request']);
  $id='SWB-'.strtoupper(bin2hex(random_bytes(12)));$db->prepare('INSERT INTO local_bookings VALUES(?,?,?,?,?,?,?)')->execute([$id,$uid,$worker,$category,trim($note),'requested',time()]);
  localNotice($db,$worker,$uid,'local-booking-requested');
  $db->exec('COMMIT');pushFlushIfDue($db);respond(200,['id'=>$id]);
 }
 $id=$p['booking']??'';if(!is_string($id))respond(422,['error'=>'Invalid booking']);
 $q=$db->prepare('SELECT * FROM local_bookings WHERE id=? AND (customer=? OR worker=?)');$q->execute([$id,$uid,$uid]);$b=$q->fetch(PDO::FETCH_ASSOC);
 if(!$b)respond(404,['error'=>'Booking unavailable']);
 if($op==='review'){
  $rating=$p['rating']??null;$comment=$p['comment']??'';
  if($b['customer']!==$uid||$b['status']!=='completed')respond(403,['error'=>'Only the customer of a completed booking can review']);
  if(!is_int($rating)||$rating<1||$rating>5||!is_string($comment)||strlen($comment)>1500||!trim($comment))respond(422,['error'=>'Choose a rating and write a review']);
  $q=$db->prepare('INSERT OR IGNORE INTO local_reviews VALUES(?,?,?,?,?,?,?)');$q->execute(['SWR-'.strtoupper(bin2hex(random_bytes(12))),$id,$uid,$b['worker'],$rating,trim($comment),time()]);
  if(!$q->rowCount())respond(409,['error'=>'This booking already has a review']);
  localNotice($db,$b['worker'],$uid,'local-review');
 }else{
  $next=null;$worker=$b['worker']===$uid;
  if($worker&&$b['status']==='requested'&&in_array($op,['accept','reject'],true))$next=$op==='accept'?'accepted':'rejected';
  if($worker&&$b['status']==='accepted'&&$op==='done')$next='work_done';
  if(!$worker&&$b['status']==='work_done'&&$op==='complete')$next='completed';
  if($op==='cancel'&&in_array($b['status'],['requested','accepted'],true))$next='cancelled';
  if(!$next)respond(409,['error'=>'This booking action is unavailable']);
  if(in_array($next,['accepted','work_done'],true)&&localBlocked($db,$b['customer'],$b['worker']))respond(403,['error'=>'Professional unavailable']);
  $db->prepare('UPDATE local_bookings SET status=? WHERE id=?')->execute([$next,$id]);
  localNotice($db,$worker?$b['customer']:$b['worker'],$uid,'local-booking-'.$next);
 }
 $db->exec('COMMIT');pushFlushIfDue($db);respond(200,['ok'=>true]);
}
