<?php
declare(strict_types=1);
if(!defined('SWAAN_API')){http_response_code(404);exit;}
function publicDirectory(string $method):never{
 if($method!=='GET')respond(405,['error'=>'Read only']);
 $db=db();
 try{
 $rows=$db->query("SELECT e.id,e.title,e.city,e.detail,i.pay,i.experience,i.skills,m.name,c.info,c.logo,EXISTS(SELECT 1 FROM individual_jobs j WHERE j.job=e.id) individual FROM entries e JOIN members m ON m.id=e.owner JOIN accounts a ON a.id=e.owner LEFT JOIN job_info i ON i.job=e.id LEFT JOIN companies c ON c.owner=e.owner WHERE e.kind='job' AND e.removed=0 AND e.owner<>'demo' ORDER BY e.id DESC LIMIT 500")->fetchAll(PDO::FETCH_ASSOC);
 foreach($rows as &$j){$info=json_decode($j['info']??'',true)?:[];$j['name']=$j['individual']?$j['name']:($info['name']??$j['name']);$j['image']=$j['individual']?'':($j['logo']??'');unset($j['info'],$j['logo'],$j['individual']);}unset($j);
 $companies=[];
 foreach($db->query("SELECT c.owner id,c.info,c.logo,(SELECT COUNT(*) FROM entries e WHERE e.owner=c.owner AND e.kind='job' AND e.removed=0 AND NOT EXISTS(SELECT 1 FROM individual_jobs j WHERE j.job=e.id)) jobs FROM companies c JOIN accounts a ON a.id=c.owner WHERE c.owner<>'demo' ORDER BY jobs DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC) as $c){$info=json_decode($c['info'],true)?:[];if(empty($info['name']))continue;$companies[]=['id'=>$c['id'],'title'=>$info['name'],'city'=>$info['city']??'','subtitle'=>$info['industry']??'','image'=>$c['logo'],'jobs'=>(int)$c['jobs']];}
 respond(200,['jobs'=>$rows,'companies'=>$companies]);
 }catch(PDOException $e){error_log('Public directory unavailable');respond(503,['error'=>'Jobs temporarily unavailable']);}
}
