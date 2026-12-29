<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

const PLANS = [
 'plus'=>['monthly'=>14900,'annual'=>149900,'hours'=>24,'limits'=>['profile'=>5,'job'=>5,'skill'=>2,'contact'=>10]],
 'pro'=>['monthly'=>29900,'annual'=>299900,'hours'=>48,'limits'=>['profile'=>15,'job'=>15,'skill'=>10,'contact'=>50]]
];

// Anchor to the original UTC day, including 29–31 in short months.
function billingMonth(int $start,int $offset):int {
    $date=(new DateTimeImmutable('@'.$start));
    $month=$date->modify('first day of this month')->modify("+$offset months");
    return $month->setDate((int)$month->format('Y'),(int)$month->format('n'),min((int)$date->format('j'),(int)$month->format('t')))->getTimestamp();
}
function premiumSchema(PDO $db):void {
    $db->exec("CREATE TABLE IF NOT EXISTS paid_terms (
      receipt TEXT PRIMARY KEY,owner TEXT NOT NULL,tier TEXT NOT NULL,period TEXT NOT NULL,
      starts INTEGER NOT NULL,ends INTEGER NOT NULL,amount INTEGER NOT NULL,currency TEXT NOT NULL,
      cancelled INTEGER,revoked INTEGER);
    CREATE INDEX IF NOT EXISTS term_owner ON paid_terms(owner,starts,ends);
    CREATE TABLE IF NOT EXISTS benefit_use(owner TEXT,kind TEXT,target TEXT,used INTEGER,expires INTEGER,
      PRIMARY KEY(owner,kind,target,used));
    CREATE INDEX IF NOT EXISTS usage_window ON benefit_use(owner,kind,used);
    CREATE TABLE IF NOT EXISTS interactions(owner TEXT,actor TEXT,entry INTEGER,kind TEXT,stamp INTEGER,
      PRIMARY KEY(owner,actor,entry,kind));
    CREATE TABLE IF NOT EXISTS skill_offers(entry INTEGER,buyer TEXT,amount INTEGER,stamp INTEGER,status TEXT,
      PRIMARY KEY(entry,buyer));
    DROP VIEW IF EXISTS active_memberships;
    CREATE VIEW active_memberships AS
      SELECT owner,'pro' tier,0 starts,253402300799 ends,'lifetime' period,NULL cancelled FROM lifetime_premium
      UNION ALL SELECT owner,tier,starts,ends,period,cancelled FROM paid_terms WHERE revoked IS NULL
        AND starts<=CAST(strftime('%s','now') AS INTEGER) AND ends>CAST(strftime('%s','now') AS INTEGER)
        AND owner NOT IN (SELECT owner FROM lifetime_premium)
      UNION ALL SELECT owner,'plus',0,expires_at,'legacy',NULL FROM messaging_access WHERE expires_at>CAST(strftime('%s','now') AS INTEGER)
        AND owner NOT IN (SELECT owner FROM lifetime_premium) AND owner NOT IN (SELECT owner FROM paid_terms)
      UNION ALL SELECT id,'pro',0,253402300799,'free-access',NULL FROM members WHERE id NOT IN (SELECT owner FROM lifetime_premium) AND id NOT IN (SELECT owner FROM paid_terms WHERE revoked IS NULL AND starts<=CAST(strftime('%s','now') AS INTEGER) AND ends>CAST(strftime('%s','now') AS INTEGER)) AND id NOT IN (SELECT owner FROM messaging_access WHERE expires_at>CAST(strftime('%s','now') AS INTEGER) AND owner NOT IN (SELECT owner FROM paid_terms));
    CREATE VIEW IF NOT EXISTS discoverable_profiles AS
      SELECT e.id profile,1 visible FROM entries e JOIN profile_visibility v ON e.id=v.profile WHERE e.kind='profile' AND e.removed=0 AND v.visible=1
      AND (EXISTS(SELECT 1 FROM active_memberships a WHERE a.owner=e.owner) OR e.id=(SELECT MIN(p.id) FROM entries p JOIN profile_visibility vis ON p.id=vis.profile AND vis.visible=1 WHERE p.kind='profile' AND p.owner=e.owner AND p.removed=0));
    CREATE VIEW IF NOT EXISTS current_boosts AS
      SELECT u.owner,u.target+0 entry,u.expires FROM benefit_use u JOIN active_memberships a ON a.owner=u.owner
      WHERE u.kind IN ('profile','job','skill') AND u.expires>CAST(strftime('%s','now') AS INTEGER)
      UNION ALL SELECT b.owner,b.job,b.expires FROM vacancy_boost b JOIN active_memberships a ON a.owner=b.owner
      WHERE b.expires>CAST(strftime('%s','now') AS INTEGER);");
}
// Prices are in minor currency units. Only server operators can configure promotions.
function quotePlan(string $tier,string $period,string $coupon='',string $currency='INR'):array {
    if(!isset(PLANS[$tier])||!in_array($period,['monthly','annual'],true))throw new InvalidArgumentException('Invalid plan');
    $config=json_decode(getenv('SWAAN_PRICING_JSON')?:'{}',true,12,JSON_THROW_ON_ERROR);
    $price=$config['prices'][$currency][$tier][$period]??($currency==='INR'?PLANS[$tier][$period]:null);
    if(!is_int($price)||$price<1)throw new InvalidArgumentException('Unsupported currency');
    $discount=0;
    if($coupon!==''){
        $offer=$config['coupons'][strtoupper(trim($coupon))]??[];
        $pct=$offer['percent']??0;
        if(!is_int($pct)||$pct<1||$pct>99||($offer['expires']??0)<=time()||($offer['tier']??$tier)!==$tier||($offer['period']??$period)!==$period)
            throw new InvalidArgumentException('Coupon unavailable');
        $discount=intdiv($price*$pct,100);
    }
    return ['tier'=>$tier,'period'=>$period,'currency'=>$currency,'price'=>0,'discount'=>0,'due'=>0,'checkout'=>false];
}
// Called only after a trusted gateway verifies settlement. Never dispatch from user requests.
function recordSettlement(PDO $db,string $receipt,string $owner,string $tier,string $period,int $start,int $paise,string $coupon='',string $currency='INR'):bool {
    if($paise!==0 || !isset(PLANS[$tier])||!in_array($period,['monthly','annual'],true)||$receipt===''||$start<=0)throw new InvalidArgumentException('Invalid payment');
    $end=billingMonth($start,$period==='annual'?12:1);
    $db->exec('BEGIN IMMEDIATE');
    try {
        $q=$db->prepare('SELECT * FROM paid_terms WHERE receipt=?');
        $q->execute([$receipt]);
        if($old=$q->fetch()){
            if([$old['owner'],$old['tier'],$old['period'],(int)$old['starts'],(int)$old['amount'],$old['currency']]!==[$owner,$tier,$period,$start,$paise,$currency])throw new RuntimeException('Receipt conflict');
            $db->exec('ROLLBACK');return false;
        }
        if(quotePlan($tier,$period,$coupon,$currency)['due']!==$paise)throw new InvalidArgumentException('Amount mismatch');
        $q=$db->prepare('SELECT 1 FROM members WHERE id=? AND id NOT IN (SELECT owner FROM lifetime_premium) AND NOT EXISTS (SELECT 1 FROM paid_terms WHERE owner=? AND revoked IS NULL AND starts<? AND ends>?)');
        $q->execute([$owner,$owner,$end,$start]);
        if(!$q->fetchColumn())throw new RuntimeException('Unknown member or overlapping term');
        $db->prepare("INSERT INTO paid_terms(receipt,owner,tier,period,starts,ends,amount,currency) VALUES(?,?,?,?,?,?,?,?)")->execute([$receipt,$owner,$tier,$period,$start,$end,$paise,$currency]);
        $db->exec('COMMIT');return true;
    }catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
function membership(string $uid):array {
    $row=queryWork('SELECT * FROM active_memberships WHERE owner=?',$uid)->fetch();
    if(!$row)return ['tier'=>'free','limits'=>[],'used'=>[],'hours'=>0];
    $now=time();
    $start=(int)$row['starts']?:gmmktime(0,0,0,(int)gmdate('n'),1,(int)gmdate('Y'));
    $n=0;
    while(billingMonth($start,$n+1)<=$now)$n++;
    $from=billingMonth($start,$n);
    $until=min((int)$row['ends'],billingMonth($start,$n+1));
    $plan=PLANS['pro'];
    $plan['limits']=array_fill_keys(array_keys($plan['limits']),1000000);
    $used=array_fill_keys(array_keys($plan['limits']),0);
    foreach(queryWork('SELECT kind,count(*) total FROM benefit_use WHERE owner=? AND used>=? AND used<? GROUP BY kind',$uid,$from,$until) as $r)$used[$r['kind']]=(int)$r['total'];
    $used['job']+=(int)queryWork('SELECT COUNT(*) FROM vacancy_boost WHERE owner=? AND started>=? AND started<?',$uid,$from,$until)->fetchColumn();
    return ['tier'=>'pro','period'=>$row['period'],'ends'=>$row['period']==='lifetime'?null:$row['ends'],'cancelled'=>!!$row['cancelled'],'from'=>$from,'reset'=>$until,'used'=>$used]+$plan;
}
function hasContact(string $uid,string $peer):bool {
    return $uid===$peer || (bool)queryWork("SELECT 1 FROM benefit_use WHERE owner=? AND kind='contact' AND target=? AND expires>?", $uid,$peer,time())->fetchColumn();
}
// All mutations run under work.php's BEGIN IMMEDIATE lock.
function consumeBenefit(string $uid,string $kind,string $target):void {
    $plan=membership($uid);
    if(!$plan['hours'])respond(403,['error'=>'Premium required','code'=>'premium_required']);
    $now=time();
    if($kind==='contact'){
        if(hasContact($uid,$target))return;
        $expires=$plan['reset'];
    }else{
        if(queryWork('SELECT 1 FROM current_boosts WHERE entry=CAST(? AS INTEGER)',(int)$target)->fetchColumn())respond(409,['error'=>'Boost already active']);
        $expires=min($plan['ends']??PHP_INT_MAX,$now+$plan['hours']*3600);
    }
    if(!isset($plan['limits'][$kind]))respond(409,['error'=>'Monthly '.$kind.' allowance used. Resets '.gmdate('d M Y',$plan['reset']),'code'=>'quota_exhausted']);
    queryWork('INSERT INTO benefit_use VALUES(?,?,?,?,?)',$uid,$kind,$target,$now,$expires);
}
function premiumInfo(string $uid):array {
    $info=membership($uid);
    if(!$info['hours'])return $info;
    $info['contacts']=queryWork("SELECT target FROM benefit_use WHERE owner=? AND kind='contact' AND expires>?", $uid,time())->fetchAll(PDO::FETCH_COLUMN);
    $info['activity']=queryWork('SELECT actor,entry,kind,stamp FROM interactions WHERE owner=? AND stamp>=? ORDER BY stamp DESC LIMIT 100',$uid,$info['from'])->fetchAll(PDO::FETCH_ASSOC);
    $info['stats']=queryWork("SELECT (SELECT COUNT(DISTINCT actor) FROM interactions WHERE owner=? AND kind='visit' AND stamp>=?) visitors,(SELECT count(*) FROM follows WHERE peer=?) followers,(SELECT count(*) FROM candidates c JOIN entries e ON e.id=c.job WHERE e.owner=?) applications",$uid,$info['from'],$uid,$uid)->fetch(PDO::FETCH_ASSOC);
    if($info['tier']==='pro')$info['performance']=queryWork("SELECT e.title,COUNT(DISTINCT c.applicant) applications,COUNT(DISTINCT b.owner) saves FROM entries e LEFT JOIN candidates c ON c.job=e.id LEFT JOIN bookmarks b ON b.job=e.id WHERE e.owner=? AND e.kind='job' AND e.removed=0 GROUP BY e.id",$uid)->fetchAll(PDO::FETCH_ASSOC);
    return $info;
}

