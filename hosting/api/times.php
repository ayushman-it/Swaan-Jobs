<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }
const TIMES_TOPICS=['Jobs','AI','Technology','Interviews','Local updates','Career growth','Skilling','Hiring'];
function timesSchema(PDO $db):void {
 $db->exec("CREATE TABLE IF NOT EXISTS times_posts(id INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,topics TEXT NOT NULL,image TEXT NOT NULL DEFAULT '',video TEXT NOT NULL DEFAULT '',created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,hidden INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS times_reactions(post INTEGER NOT NULL,owner TEXT NOT NULL,value INTEGER NOT NULL,PRIMARY KEY(post,owner));
 CREATE TABLE IF NOT EXISTS times_saved(post INTEGER NOT NULL,owner TEXT NOT NULL,PRIMARY KEY(post,owner));
 CREATE TABLE IF NOT EXISTS times_comments(id INTEGER PRIMARY KEY AUTOINCREMENT,post INTEGER NOT NULL,owner TEXT NOT NULL,body TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,hidden INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS times_reports(post INTEGER NOT NULL,owner TEXT NOT NULL,reason TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(post,owner));
 CREATE TABLE IF NOT EXISTS times_comment_reports(comment INTEGER NOT NULL,owner TEXT NOT NULL,reason TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(comment,owner));
 CREATE TABLE IF NOT EXISTS times_subscriptions(owner TEXT NOT NULL,peer TEXT NOT NULL,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS times_shares(post INTEGER NOT NULL,owner TEXT NOT NULL,PRIMARY KEY(post,owner));
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,recipient TEXT,actor TEXT,action TEXT,job INTEGER,seen INTEGER DEFAULT 0,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS chat_state(owner TEXT,peer TEXT,folder TEXT DEFAULT 'Inbox',cleared INTEGER DEFAULT 0,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS times_quota(owner TEXT PRIMARY KEY,bucket INTEGER NOT NULL,used INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS follows(owner TEXT,peer TEXT,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS user_blocks(owner TEXT,peer TEXT,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS avatars(owner TEXT PRIMARY KEY,image TEXT);
 CREATE INDEX IF NOT EXISTS times_feed ON times_posts(hidden,id DESC);
 CREATE INDEX IF NOT EXISTS times_post_owner ON times_posts(owner,id DESC);
 CREATE INDEX IF NOT EXISTS times_comment_post ON times_comments(post,id DESC);
 CREATE INDEX IF NOT EXISTS times_saved_owner ON times_saved(owner,post);");
}
function timesQuery(PDO $db,string $sql,array $args=[]):PDOStatement{$q=$db->prepare($sql);$q->execute($args);return $q;}
function timesText(mixed $v,int $max,bool $required=false):string{
 if(!is_string($v)||strlen($v)>$max||!preg_match('//u',$v)||preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/',$v)||($required&&!trim($v)))respond(422,['error'=>'Check the text length']);
 return trim($v);
}
function timesBlocked(PDO $db,string $uid,string $peer):bool{return (bool)timesQuery($db,'SELECT 1 FROM user_blocks WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)',[$uid,$peer,$peer,$uid])->fetchColumn();}
function timesPost(PDO $db,string $uid,int $id):array{
 $p=timesQuery($db,'SELECT p.* FROM times_posts p JOIN accounts a ON a.id=p.owner WHERE p.id=? AND p.hidden=0',[$id])->fetch(PDO::FETCH_ASSOC);
 if(!$p||timesBlocked($db,$uid,$p['owner'])||timesQuery($db,'SELECT 1 FROM times_reports WHERE post=? AND owner=?',[$id,$uid])->fetchColumn())respond(404,['error'=>'Post unavailable']);
 return $p;
}
function timesImage(mixed $image):string{
 if($image==='')return '';
 if(!is_string($image)||strlen($image)>180000||!str_starts_with($image,'data:image/jpeg;base64,'))respond(422,['error'=>'Choose a compressed JPEG image']);
 $data=base64_decode(substr($image,23),true);$info=$data===false?false:@getimagesizefromstring($data);
 if(!$info||$info[2]!==IMAGETYPE_JPEG||$info[0]>1000||$info[1]>1000||$info[0]<1||$info[1]<1)respond(422,['error'=>'Invalid image']);
 return $image;
}
function timesVideo(mixed $v):string{
 $url=timesText($v,500);if($url==='')return '';
 $p=parse_url($url);
 if(!$p||($p['scheme']??'')!=='https'||isset($p['user'])||isset($p['pass'])||isset($p['port'])||!in_array(strtolower($p['host']??''),['youtube.com','www.youtube.com','youtu.be','vimeo.com','www.vimeo.com'],true))respond(422,['error'=>'Use a YouTube or Vimeo HTTPS video link']);
 return $url;
}
function timesNotice(PDO $db,string $recipient,string $actor,string $action,int $post=0):void{
 if($recipient===$actor||timesBlocked($db,$recipient,$actor))return;
 $q=timesQuery($db,"INSERT INTO events(recipient,actor,action,job) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM events WHERE recipient=? AND actor=? AND action=? AND job=? AND created>=datetime('now','-1 day'))",[$recipient,$actor,$action,$post,$recipient,$actor,$action,$post]);
 if($q->rowCount())timesQuery($db,'INSERT INTO radar_event_meta(event,route) VALUES(?,?)',[(int)$db->lastInsertId(),$post?'/times?post='.$post:'/times']);
}
function timesHandle(string $uid,string $method):never{
 $db=db();timesSchema($db);require_once __DIR__.'/push.php';pushSchema($db);pushFlushIfDue($db);
 if(!timesQuery($db,'SELECT 1 FROM accounts WHERE id=?',[$uid])->fetchColumn())respond(401,['error'=>'Sign in again']);
 $reviewers=array_filter(array_map('trim',explode(',',(string)getenv('SWAAN_TIMES_REVIEWERS'))));$reviewer=in_array($uid,$reviewers,true);
 $id=(int)($_GET['id']??0);$mode=$_GET['view']??'feed';
 if($method==='GET'){
  if($mode==='reports'){
   if(!$reviewer)respond(403,['error'=>'Reviewer access required']);
   respond(200,['reports'=>timesQuery($db,'SELECT p.id,p.title,p.body,p.owner,COUNT(r.owner) reports FROM times_posts p JOIN times_reports r ON r.post=p.id WHERE p.hidden=0 GROUP BY p.id ORDER BY reports DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC),'commentReports'=>timesQuery($db,'SELECT c.id,c.post,c.body,c.owner,COUNT(r.owner) reports FROM times_comments c JOIN times_comment_reports r ON r.comment=c.id WHERE c.hidden=0 GROUP BY c.id ORDER BY reports DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC)]);
  }
  if($mode==='comments'){
   timesPost($db,$uid,$id);
   $rows=timesQuery($db,'SELECT c.id,c.owner,c.body,c.created,m.name FROM times_comments c JOIN members m ON m.id=c.owner JOIN accounts a ON a.id=c.owner WHERE c.post=? AND c.hidden=0 AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.owner=? AND b.peer=c.owner) OR (b.peer=? AND b.owner=c.owner)) AND NOT EXISTS(SELECT 1 FROM times_comment_reports r WHERE r.comment=c.id AND r.owner=?) ORDER BY c.id DESC LIMIT 80',[$id,$uid,$uid,$uid])->fetchAll(PDO::FETCH_ASSOC);
   respond(200,['comments'=>array_reverse($rows)]);
  }
  $topic=is_string($_GET['topic']??null)?$_GET['topic']:'';
  if($topic!==''&&!in_array($topic,TIMES_TOPICS,true))respond(422,['error'=>'Unknown topic']);
  $search=timesText($_GET['q']??'',160);$before=max(0,(int)($_GET['before']??0));$author=timesText($_GET['author']??'',64);
  if(!in_array($mode,['feed','saved','following','mine'],true))respond(422,['error'=>'Unknown feed']);
  $sql="SELECT p.id,p.owner,p.title,p.body,p.topics,p.image,p.video,p.created,m.name,
   (SELECT COUNT(*) FROM times_shares s WHERE s.post=p.id) shares,
   EXISTS(SELECT 1 FROM times_subscriptions s WHERE s.owner=? AND s.peer=p.owner) subscribed,
   (SELECT COUNT(*) FROM times_reactions r WHERE r.post=p.id AND r.value=1) likes,
   (SELECT COUNT(*) FROM times_reactions r WHERE r.post=p.id AND r.value=-1) dislikes,
   (SELECT COUNT(*) FROM times_comments c WHERE c.post=p.id AND c.hidden=0) comments,
   COALESCE((SELECT value FROM times_reactions r WHERE r.post=p.id AND r.owner=?),0) reaction,
   EXISTS(SELECT 1 FROM times_saved s WHERE s.post=p.id AND s.owner=?) saved,
   EXISTS(SELECT 1 FROM follows f WHERE f.owner=? AND f.peer=p.owner) following
   FROM times_posts p JOIN members m ON m.id=p.owner JOIN accounts a ON a.id=p.owner
   WHERE p.hidden=0 AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.owner=? AND b.peer=p.owner) OR (b.peer=? AND b.owner=p.owner)) AND NOT EXISTS(SELECT 1 FROM times_reports r WHERE r.post=p.id AND r.owner=?)";
  $args=[$uid,$uid,$uid,$uid,$uid,$uid,$uid];
  if($mode==='mine'){$sql.=' AND p.owner=?';$args[]=$uid;}
  if($mode==='saved'){$sql.=' AND EXISTS(SELECT 1 FROM times_saved s WHERE s.post=p.id AND s.owner=?)';$args[]=$uid;}
  if($mode==='following'){$sql.=' AND EXISTS(SELECT 1 FROM follows f WHERE f.owner=? AND f.peer=p.owner)';$args[]=$uid;}
  if($topic!==''){$sql.=' AND EXISTS(SELECT 1 FROM json_each(p.topics) WHERE value=?)';$args[]=$topic;}
  if($before){$sql.=' AND p.id<?';$args[]=$before;}
  if($author!==''){$sql.=' AND p.owner=?';$args[]=$author;}
  if($id){$sql.=' AND p.id=?';$args[]=$id;}
  if($search!==''){$sql.=' AND (instr(lower(p.title),lower(?))>0 OR instr(lower(p.body),lower(?))>0 OR instr(lower(m.name),lower(?))>0)';array_push($args,$search,$search,$search);}
  $rows=timesQuery($db,$sql.' ORDER BY p.id DESC LIMIT 12',$args)->fetchAll(PDO::FETCH_ASSOC);
  foreach($rows as &$row){$row['topics']=json_decode($row['topics'],true)?:[];}unset($row);
  $creators=$before||$id?[]:timesQuery($db,"SELECT m.id,m.name,(SELECT COUNT(*) FROM times_posts p WHERE p.owner=m.id AND p.hidden=0) posts FROM members m JOIN accounts a ON a.id=m.id WHERE m.id<>? AND NOT EXISTS(SELECT 1 FROM follows f WHERE f.owner=? AND f.peer=m.id) AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.owner=? AND b.peer=m.id) OR (b.peer=? AND b.owner=m.id)) AND EXISTS(SELECT 1 FROM times_posts p WHERE p.owner=m.id AND p.hidden=0 AND NOT EXISTS(SELECT 1 FROM times_reports r WHERE r.post=p.id AND r.owner=?)) ORDER BY posts DESC,m.name LIMIT 8",[$uid,$uid,$uid,$uid,$uid])->fetchAll(PDO::FETCH_ASSOC);
  respond(200,['posts'=>$rows,'creators'=>$creators,'next'=>count($rows)===12?(int)$rows[11]['id']:null,'reviewer'=>$reviewer]);
 }
 if($method!=='POST')respond(405,['error'=>'Method not allowed']);
 if(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]!=='application/json')respond(415,['error'=>'JSON required']);
 $raw=file_get_contents('php://input',false,null,0,200001);if(strlen($raw)>200000)respond(413,['error'=>'Post too large']);
 $p=json_decode($raw,true,5);if(!is_array($p))respond(422,['error'=>'Invalid request']);
 $op=$p['action']??'';$post=(int)($p['id']??0);$bucket=intdiv(time(),60);
 timesQuery($db,'INSERT INTO times_quota VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET used=CASE WHEN bucket=excluded.bucket THEN used+1 ELSE 1 END,bucket=excluded.bucket',[$uid,$bucket]);
 if((int)timesQuery($db,'SELECT used FROM times_quota WHERE owner=?',[$uid])->fetchColumn()>40)respond(429,['error'=>'Try again in a minute']);
 if($op==='create'){
  $title=timesText($p['title']??'',360);$body=timesText($p['body']??'',8000,true);$topics=$p['topics']??[];
  if(!is_array($topics)||!array_is_list($topics)||count($topics)<1||count($topics)>3)respond(422,['error'=>'Choose one to three topics']);
  foreach($topics as $t)if(!is_string($t)||!in_array($t,TIMES_TOPICS,true))respond(422,['error'=>'Choose valid topics']);
  $image=timesImage($p['image']??'');$video=timesVideo($p['video']??'');if($image&&$video)respond(422,['error'=>'Choose one media type']);
  $db->exec('BEGIN IMMEDIATE');
  $n=(int)timesQuery($db,"SELECT COUNT(*) FROM times_posts WHERE owner=? AND created>=datetime('now','-1 day')",[$uid])->fetchColumn();
  if($n>=10){$db->exec('ROLLBACK');respond(429,['error'=>'Daily post limit reached']);}
  $total=(int)timesQuery($db,'SELECT COUNT(*) FROM times_posts WHERE owner=?',[$uid])->fetchColumn();
  if($total>=250){$db->exec('ROLLBACK');respond(429,['error'=>'Post storage limit reached']);}
  timesQuery($db,'INSERT INTO times_posts(owner,title,body,topics,image,video) VALUES(?,?,?,?,?,?)',[$uid,$title,$body,json_encode(array_values(array_unique($topics)),JSON_THROW_ON_ERROR),$image,$video]);$new=(int)$db->lastInsertId();
  $followers=timesQuery($db,'SELECT s.owner FROM times_subscriptions s JOIN accounts a ON a.id=s.owner WHERE s.peer=? LIMIT 1000',[$uid])->fetchAll(PDO::FETCH_COLUMN);
  foreach($followers as $recipient)timesNotice($db,$recipient,$uid,'times-post',$new);
  $db->exec('COMMIT');pushFlushIfDue($db);respond(201,['id'=>$new]);
 }
 if(in_array($op,['follow','unfollow','subscribe','unsubscribe'],true)){
  $peer=timesText($p['peer']??'',64,true);
  if($peer===$uid||timesBlocked($db,$uid,$peer)||!timesQuery($db,'SELECT 1 FROM accounts WHERE id=? AND id<>?',[$peer,'demo'])->fetchColumn())respond(404,['error'=>'Member unavailable']);
  if($op==='subscribe'||$op==='unsubscribe'){
   $q=timesQuery($db,$op==='subscribe'?'INSERT OR IGNORE INTO times_subscriptions VALUES(?,?)':'DELETE FROM times_subscriptions WHERE owner=? AND peer=?',[$uid,$peer]);
   if($op==='subscribe'&&$q->rowCount())timesNotice($db,$peer,$uid,'times-subscribe');
  }else{
   $q=timesQuery($db,$op==='follow'?'INSERT OR IGNORE INTO follows(owner,peer) VALUES(?,?)':'DELETE FROM follows WHERE owner=? AND peer=?',[$uid,$peer]);
   if($op==='follow'&&$q->rowCount())timesNotice($db,$peer,$uid,'times-follow');
  }
  pushFlushIfDue($db);respond(200,['ok'=>true]);
 }
 if($op==='delete'){
  if(!timesQuery($db,"UPDATE times_posts SET hidden=1,title='',body='',image='',video='' WHERE id=? AND owner=?",[$post,$uid])->rowCount())respond(404,['error'=>'Post unavailable']);
  foreach(['times_shares','times_reactions','times_saved','times_comments','times_reports'] as $table)timesQuery($db,"DELETE FROM $table WHERE post=?",[$post]);
  respond(200,['ok'=>true]);
 }
 if($op==='moderate-post'||$op==='moderate-comment'){
  if(!$reviewer)respond(403,['error'=>'Reviewer access required']);
  $table=$op==='moderate-post'?'times_posts':'times_comments';
  timesQuery($db,"UPDATE $table SET hidden=1 WHERE id=?",[$post]);respond(200,['ok'=>true]);
 }
 $target=timesPost($db,$uid,$post);$recipient=$target['owner'];
 switch($op){
  case 'react':$value=$p['value']??null;if(!in_array($value,[-1,0,1],true))respond(422,['error'=>'Invalid reaction']);
   if($value===0)timesQuery($db,'DELETE FROM times_reactions WHERE post=? AND owner=?',[$post,$uid]);else timesQuery($db,'INSERT INTO times_reactions VALUES(?,?,?) ON CONFLICT(post,owner) DO UPDATE SET value=excluded.value',[$post,$uid,$value]);if($value===1)timesNotice($db,$recipient,$uid,'times-like',$post);break;
  case 'share':if(timesQuery($db,'INSERT OR IGNORE INTO times_shares VALUES(?,?)',[$post,$uid])->rowCount())timesNotice($db,$recipient,$uid,'times-share',$post);break;
  case 'save':case 'unsave':timesQuery($db,$op==='save'?'INSERT OR IGNORE INTO times_saved VALUES(?,?)':'DELETE FROM times_saved WHERE post=? AND owner=?',[$post,$uid]);break;
  case 'comment':
   $body=timesText($p['body']??'',2000,true);timesQuery($db,'INSERT INTO times_comments(post,owner,body) VALUES(?,?,?)',[$post,$uid,$body]);timesNotice($db,$recipient,$uid,'times-comment',$post);break;
  case 'delete-comment':
   timesQuery($db,"UPDATE times_comments SET hidden=1,body='' WHERE id=? AND post=? AND owner=?",[(int)($p['comment']??0),$post,$uid]);break;
  case 'report':
   timesQuery($db,'INSERT OR IGNORE INTO times_reports(post,owner,reason) VALUES(?,?,?)',[$post,$uid,timesText($p['reason']??'Inappropriate content',400,true)]);break;
  case 'report-comment':
   $comment=(int)($p['comment']??0);if(!timesQuery($db,'SELECT 1 FROM times_comments WHERE id=? AND post=? AND hidden=0',[$comment,$post])->fetchColumn())respond(404,['error'=>'Comment unavailable']);
   timesQuery($db,'INSERT OR IGNORE INTO times_comment_reports(comment,owner,reason) VALUES(?,?,?)',[$comment,$uid,timesText($p['reason']??'Inappropriate content',400,true)]);break;
  default:respond(422,['error'=>'Unknown action']);
 }
 pushFlushIfDue($db);respond(200,['ok'=>true]);
}
