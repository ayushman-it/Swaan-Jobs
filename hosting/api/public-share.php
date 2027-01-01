<?php
declare(strict_types=1);
if(!defined('SWAAN_API')){http_response_code(404);exit;}
// Only explicitly public content, never the authenticated work board.
function publicShareRow(PDO $db,string $kind,string $id):?array{
 $one=static function(string $sql,array $args)use($db){$q=$db->prepare($sql);$q->execute($args);return $q->fetch(PDO::FETCH_ASSOC)?:null;};
 if(!in_array($kind,['job','profile','times','company'],true)||strlen($id)>160)return null;
 if($kind==='times'){
  if(!preg_match('/^[1-9][0-9]{0,14}$/D',$id))return null;
  $p=$one("SELECT p.id,p.title,p.body AS detail,p.image,p.video,p.created,m.name,p.topics,(SELECT COUNT(*) FROM times_reactions r WHERE r.post=p.id AND r.value=1) likes,(SELECT COUNT(*) FROM times_comments c WHERE c.post=p.id AND c.hidden=0) comments FROM times_posts p JOIN members m ON m.id=p.owner JOIN accounts a ON a.id=p.owner WHERE p.id=? AND p.hidden=0 AND p.owner<>'demo'",[$id]);
  if($p){$p['title']=$p['title']?:'Career update';$p['topics']=json_decode($p['topics'],true)?:[];}return $p;
 }
 if($kind==='company'){
  $p=$one("SELECT c.info,c.logo AS image,m.name FROM companies c JOIN members m ON m.id=c.owner JOIN accounts a ON a.id=c.owner WHERE c.owner=? AND c.owner<>'demo'",[$id]);
  if(!$p)return null;$info=json_decode($p['info'],true)?:[];
  return ['id'=>$id,'title'=>$info['name']??$p['name'],'name'=>$p['name'],'detail'=>$info['about']??'','city'=>$info['city']??'','subtitle'=>$info['industry']??'','image'=>$p['image']];
 }
 if($kind==='job'){
  if(!preg_match('/^[1-9][0-9]{0,14}$/D',$id))return null;
  $p=$one("SELECT e.id,e.title,e.detail,e.city,i.pay,i.schedule,i.experience,i.skills,m.name,c.info,c.logo,EXISTS(SELECT 1 FROM individual_jobs j WHERE j.job=e.id) individual FROM entries e JOIN members m ON m.id=e.owner JOIN accounts a ON a.id=e.owner LEFT JOIN job_info i ON i.job=e.id LEFT JOIN companies c ON c.owner=e.owner WHERE e.id=? AND e.kind='job' AND e.removed=0 AND e.owner<>'demo'",[$id]);
  if(!$p)return null;$info=json_decode($p['info']??'',true)?:[];$p['name']=$p['individual']?$p['name']:($info['name']??$p['name']);$p['image']=$p['individual']?'':($p['logo']??'');unset($p['info'],$p['logo'],$p['individual']);return $p;
 }
 $parts=explode(':',$id);$owner=$parts[0];$profile=$parts[1]??'';
 if($owner===''||$owner==='demo'||count($parts)>2||($profile!==''&&!preg_match('/^[1-9][0-9]{0,14}$/D',$profile)))return null;
 $p=$one("SELECT e.id,e.title,e.detail,e.city,i.skills,i.experience,i.schedule,m.name,(SELECT image FROM avatars WHERE owner=e.owner) image,p.projects,p.availability,l.headline,l.certificates FROM entries e JOIN eligible_profiles v ON v.profile=e.id AND v.visible=1 JOIN members m ON m.id=e.owner JOIN accounts a ON a.id=e.owner LEFT JOIN job_info i ON i.job=e.id LEFT JOIN portfolio p ON p.profile=e.id LEFT JOIN career_labels l ON l.profile=e.id WHERE e.owner=? AND e.kind='profile' AND e.removed=0 AND (?='' OR e.id=?) ORDER BY e.id LIMIT 1",[$owner,$profile,$profile]);
 if($p)$p['id']=$owner.':'.$p['id'];return $p;
}
function publicShareGet(string $method):never{
 if($method!=='GET')respond(405,['error'=>'Read only']);
 $kind=is_string($_GET['kind']??null)?$_GET['kind']:'';$id=is_string($_GET['id']??null)?$_GET['id']:'';
 if($kind==='times'&&$id===''){
  try{$q=db()->query("SELECT p.id FROM times_posts p JOIN members m ON m.id=p.owner JOIN accounts a ON a.id=p.owner WHERE p.hidden=0 AND p.owner<>'demo' ORDER BY p.id DESC LIMIT 50");$posts=[];foreach($q->fetchAll(PDO::FETCH_COLUMN) as $pid){$p=publicShareRow(db(),'times',(string)$pid);if($p)$posts[]=$p;}respond(200,['posts'=>$posts]);}catch(PDOException $e){respond(503,['error'=>'Content temporarily unavailable']);}
 }
 try{$row=publicShareRow(db(),$kind,$id);}catch(PDOException $e){error_log('Public share storage unavailable');respond(503,['error'=>'Content temporarily unavailable']);}
 if(!$row)respond(404,['error'=>'This content is no longer public or available']);
 respond(200,['content'=>$row]);
}
