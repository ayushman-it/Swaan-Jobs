<?php
declare(strict_types=1);
define('SWAAN_API',true);
require __DIR__.'/../hosting/api/premium.php';
$db=new PDO('sqlite::memory:');
$db->exec("CREATE TABLE members(id TEXT PRIMARY KEY);
INSERT INTO members VALUES('buyer'),('other');
CREATE TABLE lifetime_premium(owner TEXT);
CREATE TABLE messaging_access(owner TEXT,expires_at INTEGER);
CREATE TABLE vacancy_boost(job INTEGER, owner TEXT,started INTEGER, expires INTEGER);");
premiumSchema($db);
function queryWork($sql,...$args){global $db;$q=$db->prepare($sql);$q->execute($args);return $q;}
function check($value){if(!$value)throw new Exception('Premium check failed at '.debug_backtrace()[0]['line']);}
function respond($status,$data){throw new Exception($data['error'],$status);}
function rejects(callable $action){try{$action();}catch(Throwable $e){if($e instanceof PDOException||$e instanceof Error)throw $e;return;}throw new Exception('Unexpected acceptance');}
check(gmdate('Y-m-d H:i',billingMonth(strtotime('2024-01-31 10:00 UTC'),1))==='2024-02-29 10:00');
check(gmdate('Y-m-d',billingMonth(strtotime('2024-01-31 UTC'),2))==='2024-03-31');
putenv('SWAAN_PRICING_JSON='.json_encode(['coupons'=>['LAUNCH'=>['percent'=>10,'expires'=>time()+300]]]));
check(quotePlan('plus','monthly','launch')['due']===13410);
rejects(fn()=>quotePlan('free','monthly'));
rejects(fn()=>quotePlan('pro','annual','fake'));
$start=time()-40*86400;
rejects(fn()=>recordSettlement($db,'x','buyer','pro','annual',$start,1));
check(recordSettlement($db,'x','buyer','pro','annual',$start,299900));
check(!recordSettlement($db,'x','buyer','pro','annual',$start,299900));
rejects(fn()=>recordSettlement($db,'x','other','pro','annual',$start,299900));
rejects(fn()=>recordSettlement($db,'y','buyer','plus','annual',$start,149900));
check(membership('buyer')['from']===billingMonth($start,1));
check(membership('buyer')['limits']===['profile'=>15,'job'=>15,'skill'=>10,'contact'=>50]);
queryWork("INSERT INTO benefit_use VALUES('buyer','job','100',?,?)",$start,$start+86400);
check(membership('buyer')['used']['job']===0);
consumeBenefit('buyer','job','1');
check((int)queryWork("SELECT expires-used FROM benefit_use WHERE target='1'")->fetchColumn()===172800);
for($i=1;$i<=50;$i++)consumeBenefit('buyer','contact','peer'.$i);
consumeBenefit('buyer','contact','peer1');
rejects(fn()=>consumeBenefit('buyer','contact','extra'));
check(recordSettlement($db,'z','other','plus','monthly',time()-60,14900));
check(membership('other')['limits']===['profile'=>5,'job'=>5,'skill'=>2,'contact'=>10]);
consumeBenefit('other','skill','2');
consumeBenefit('other','skill','3');
rejects(fn()=>consumeBenefit('other','skill','4'));
queryWork("UPDATE paid_terms SET ends=? WHERE owner='other'",time()-1);
check(membership('other')['tier']==='free');
rejects(fn()=>consumeBenefit('other','job','9'));
echo "Premium billing checks passed\n";
