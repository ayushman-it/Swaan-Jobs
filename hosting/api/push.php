<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) {http_response_code(404);exit;}

function pushConfig(): ?array {
    $path=storage().'/firebase-web.json';
    $key=storage().'/firebase-sender.json';
    if(!is_readable($path)||!is_readable($key)||!function_exists('curl_init')||!function_exists('openssl_sign'))return null;
    $web=json_decode(file_get_contents($path),true);
    $sender=json_decode(file_get_contents($key),true);
    $public=[];
    foreach(['apiKey','appId','projectId','messagingSenderId','vapidKey'] as $k){
        if(empty($web[$k])||!is_string($web[$k]))return null;
        $public[$k]=$web[$k];
    }
    if(($sender['project_id']??'')!==$public['projectId']||empty($sender['client_email'])||empty($sender['private_key']))return null;
    return [$public,$sender];
}
function pushSchema(PDO $db):void{
    $db->exec("CREATE TABLE IF NOT EXISTS push_devices(device TEXT PRIMARY KEY,owner TEXT NOT NULL,token TEXT UNIQUE NOT NULL);
    CREATE INDEX IF NOT EXISTS push_owner ON push_devices(owner);
    CREATE TABLE IF NOT EXISTS push_queue(id INTEGER PRIMARY KEY,event INTEGER,device TEXT,due INTEGER,tries INTEGER DEFAULT 0,UNIQUE(event,device));
    CREATE INDEX IF NOT EXISTS push_due ON push_queue(due);
    CREATE TRIGGER IF NOT EXISTS push_forget AFTER DELETE ON logins BEGIN
      DELETE FROM push_devices WHERE device=OLD.digest;
      DELETE FROM push_queue WHERE device=OLD.digest;
    END;
    CREATE TRIGGER IF NOT EXISTS push_event AFTER INSERT ON events WHEN NEW.recipient<>NEW.actor BEGIN
      INSERT OR IGNORE INTO push_queue(event,device,due)
      SELECT NEW.id,d.device,CAST(strftime('%s','now') AS INTEGER) FROM push_devices d JOIN logins l ON d.device=l.digest AND d.owner=l.owner
      WHERE d.owner=NEW.recipient AND l.expires>CAST(strftime('%s','now') AS INTEGER);
    END;
    CREATE TABLE IF NOT EXISTS radar_event_meta (
        event INTEGER PRIMARY KEY,
        job_id INTEGER,
        profile_id INTEGER,
        route TEXT NOT NULL,
        distance_km REAL,
        score INTEGER
    );
    CREATE TRIGGER IF NOT EXISTS push_clear AFTER DELETE ON events BEGIN DELETE FROM push_queue WHERE event=OLD.id; END;");
}
function pushRequest(string $op,string $method,string $owner):void{
    $device=$_SESSION['device']??'';
    if(!$device||!queryWork('SELECT 1 FROM logins WHERE owner=? AND digest=? AND expires>?',$owner,$device,time())->fetchColumn())respond(401,['error'=>'Sign in again']);
    $config=pushConfig();
    if($op==='push-config'&&$method==='GET'){
        respond(200,['config'=>$config[0]??null,'enabled'=>(bool)queryWork('SELECT 1 FROM push_devices WHERE owner=? AND device=?',$owner,$device)->fetchColumn()]);
    }
    if($method!=='POST'||($_POST['account']??'')!==$owner)respond(403,['error'=>'Account changed']);
    if($op==='push-off'){
        queryWork('DELETE FROM push_devices WHERE device=? AND owner=?',$device,$owner);
        queryWork('DELETE FROM push_queue WHERE device=?',$device);
    }elseif($op==='push-on'){
        if(!$config)respond(503,['error'=>'Push is not configured']);
        $token=$_POST['token']??'';
        if(!is_string($token)||!preg_match('/^[a-zA-Z0-9_:\-]{30,4096}$/D',$token))respond(422,['error'=>'Invalid device token']);
        queryWork('INSERT OR REPLACE INTO push_devices VALUES(?,?,?)',$device,$owner,$token);
    }else respond(400,['error'=>'Invalid request']);
    respond(200,['ok'=>true]);
}

function pushHttp(string $url,string $body,array $headers):array{
    $ch=curl_init($url);
    curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$body,CURLOPT_HTTPHEADER=>$headers,CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>6]);
    $raw=curl_exec($ch);
    return [(int)curl_getinfo($ch,CURLINFO_HTTP_CODE),json_decode((string)$raw,true)?:[]];
}
function pushAccess(array $sender):string{
    $url='https://oauth2.googleapis.com/token';
    $encode=static fn(string $s)=>rtrim(strtr(base64_encode($s),'+/','-_'),'=');
    $claim=['iss'=>$sender['client_email'],'scope'=>'https://www.googleapis.com/auth/firebase.messaging','aud'=>$url,'iat'=>time(),'exp'=>time()+3600];
    $data=$encode('{"alg":"RS256","typ":"JWT"}').'.'.$encode(json_encode($claim,JSON_THROW_ON_ERROR));
    if(!openssl_sign($data,$sig,$sender['private_key'],OPENSSL_ALGO_SHA256))throw new RuntimeException('Invalid signer');
    [$code,$result]=pushHttp($url,http_build_query(['grant_type'=>'urn:ietf:params:oauth:grant-type:jwt-bearer','assertion'=>$data.'.'.$encode($sig)]),['Content-Type: application/x-www-form-urlencoded']);
    if($code!==200||empty($result['access_token']))throw new RuntimeException('FCM authentication failed');
    return $result['access_token'];
}
function pushPayload(array $e):array{
    $isRadar=!empty($e['route']);
    $body=match($e['action']){
        'local-booking-requested'=>'New service booking request.',
        'local-booking-accepted'=>'Your service booking was accepted.',
        'local-booking-rejected'=>'Your service booking was declined.',
        'local-booking-work_done'=>'Your provider marked work done. Please confirm completion.',
        'local-booking-completed'=>'Your customer confirmed service completion.',
        'local-booking-cancelled'=>'A service booking was cancelled.',
        'local-review'=>'You received a new customer review.',
        'local-id-approved'=>'Your Swaan Local ID verification was approved.',
        'local-id-rejected'=>'Your Swaan Local ID verification was rejected. Please review your profile.',
        'times-post'=>'A creator you subscribe to published a new post.',
        'times-like'=>'Someone liked your Swaan Times post.',
        'times-comment'=>'Someone commented on your Swaan Times post.',
        'times-share'=>'Someone shared your Swaan Times post.',
        'times-subscribe'=>'You have a new Swaan Times subscriber.',
        'times-follow'=>'You have a new Swaan Times follower.',
        'message'=>'You have a new message.',
        'follow'=>'You have a new follower.',
        'applied'=>'A candidate applied to your vacancy.',
        'job-match'=>$isRadar?'New opportunity near you! A nearby recruiter is looking for someone with your skills.':'A job matches your skills.',
        'candidate-match'=>'Matching candidate nearby! An available candidate matches your job requirements.',
        default=>'Your application has an update.'
    };
    $route=is_string($e['route']??null)&&str_starts_with($e['route'],'/')&&!str_starts_with($e['route'],'//')?$e['route']:'/?screen=alerts';
    $data=[
        'event'=>(string)$e['event'],
        'action'=>(string)$e['action'],
        'body'=>$body,
        'route'=>$route,
    ];
    if(!empty($e['job_id']))$data['jobId']=(string)$e['job_id'];
    if(!empty($e['profile_id']))$data['profileId']=(string)$e['profile_id'];
    return ['message'=>['token'=>$e['token'],'data'=>$data,
        'webpush'=>['headers'=>['TTL'=>'1800','Urgency'=>'high']]]];
}
function pushDrain(PDO $db,callable $send,int $limit=10):void{
    $query=static function($sql,...$args)use($db){$q=$db->prepare($sql);$q->execute($args);return $q;};
    $db->exec("DELETE FROM push_queue WHERE NOT EXISTS(SELECT 1 FROM events e JOIN push_devices d ON d.owner=e.recipient JOIN logins l ON l.digest=d.device AND l.owner=d.owner WHERE e.id=push_queue.event AND d.device=push_queue.device AND l.expires>CAST(strftime('%s','now') AS INTEGER) AND e.seen=0 AND e.created>datetime('now','-30 minutes'))");
    $stop=microtime(true)+12;
    for($i=0;$i<$limit&&microtime(true)<$stop;$i++){
        $row=$db->query("SELECT q.id,q.device,q.event,q.tries,e.action,rm.job_id job_id,rm.profile_id,rm.route,d.token,EXISTS(SELECT 1 FROM chat_state c WHERE c.owner=e.recipient AND c.peer=e.actor AND (c.folder='Spam' OR (e.action='message' AND c.folder='Archived'))) muted FROM push_queue q JOIN events e ON e.id=q.event AND e.seen=0 LEFT JOIN radar_event_meta rm ON rm.event=e.id JOIN push_devices d ON d.device=q.device AND e.recipient=d.owner JOIN logins l ON l.digest=d.device AND l.owner=d.owner AND l.expires>CAST(strftime('%s','now') AS INTEGER) WHERE q.due<=CAST(strftime('%s','now') AS INTEGER) ORDER BY q.due,q.id LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        if(!$row)break;
        $id=$row['id'];
        if(!$query('UPDATE push_queue SET due=? WHERE id=? AND due<=?',time()+60,$id,time())->rowCount())continue;
        if($row['muted']){$query('DELETE FROM push_queue WHERE id=?',$id);continue;}
        try{[$code,$result]=$send(pushPayload($row));}catch(Throwable){$code=0;$result=[];}
        $expired=in_array('UNREGISTERED',array_column($result['error']['details']??[],'errorCode'),true);
        if($expired)$query('DELETE FROM push_devices WHERE device=? AND token=?',$row['device'],$row['token']);
        if($expired||$code===200||$code===400||$row['tries']>=5)$query('DELETE FROM push_queue WHERE id=?',$id);
        else $query('UPDATE push_queue SET tries=tries+1,due=? WHERE id=?',time()+60*(2**$row['tries']),$id);
        if($code!==200&&!$expired)error_log('Swaan push delivery HTTP '.(int)$code);
    }
}
function pushFlushIfDue(PDO $db):void{
    if($db->query("SELECT 1 FROM push_queue WHERE due<=CAST(strftime('%s','now') AS INTEGER) LIMIT 1")->fetchColumn()){
        register_shutdown_function(static function()use($db){
            session_write_close();
            if(function_exists('fastcgi_finish_request'))fastcgi_finish_request();
            elseif(function_exists('litespeed_finish_request'))litespeed_finish_request();
            try{pushRun($db);}catch(Throwable){error_log('Swaan push worker failed');}
        });
    }
}
function pushRun(PDO $db):void{
    $config=pushConfig();
    if(!$config||!$db->query("SELECT 1 FROM push_queue WHERE due<=CAST(strftime('%s','now') AS INTEGER) LIMIT 1")->fetchColumn())return;
    [$web,$sender]=$config;
    $auth=null;
    pushDrain($db,static function($payload)use($sender,$web,&$auth){
        $auth??=pushAccess($sender);
        return pushHttp('https://fcm.googleapis.com/v1/projects/'.rawurlencode($web['projectId']).'/messages:send',json_encode($payload,JSON_THROW_ON_ERROR),['Content-Type: application/json','Authorization: Bearer '.$auth]);
    });
}
