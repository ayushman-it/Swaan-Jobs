<?php
declare(strict_types=1);
define('SWAAN_API', true);

$dir = sys_get_temp_dir().'/swaan-radar-'.bin2hex(random_bytes(6));
mkdir($dir, 0700, true);
register_shutdown_function(static function () use ($dir): void {
    foreach (glob($dir.'/*') ?: [] as $file) @unlink($file);
    @rmdir($dir);
});

function respond(int $status, array $data): never {
    throw new RuntimeException('HTTP '.$status.': '.json_encode($data));
}
function storage(): string { global $dir; return $dir; }
function db(): PDO {
    static $pdo;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:'.storage().'/swaan.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $pdo->exec('CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT NOT NULL, state TEXT, revision INTEGER NOT NULL DEFAULT 0, updated_at TEXT);
        CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, owner TEXT, kind TEXT, title TEXT, detail TEXT, city TEXT, removed INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS companies (owner TEXT PRIMARY KEY, info TEXT NOT NULL, logo TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS job_map (job INTEGER PRIMARY KEY, category TEXT, lat REAL, lon REAL);
        CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, recipient TEXT, actor TEXT, action TEXT, job INTEGER, seen INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS job_info (job INTEGER PRIMARY KEY, pay TEXT, schedule TEXT, experience TEXT, skills TEXT);
        CREATE TABLE IF NOT EXISTS availability (owner TEXT PRIMARY KEY, active INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS profile_visibility (profile INTEGER PRIMARY KEY, visible INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS showcase (owner TEXT PRIMARY KEY, profile INTEGER UNIQUE);
        CREATE TABLE IF NOT EXISTS chat_state (owner TEXT, peer TEXT, folder TEXT DEFAULT \'Inbox\', cleared INTEGER DEFAULT 0, PRIMARY KEY(owner,peer));
        CREATE TABLE IF NOT EXISTS candidates (job INTEGER, applicant TEXT, profile INTEGER, PRIMARY KEY(job,applicant));
        CREATE TABLE IF NOT EXISTS media (entry INTEGER, kind TEXT, mime TEXT, content BLOB, PRIMARY KEY(entry,kind));
        CREATE TABLE IF NOT EXISTS portfolio (profile INTEGER PRIMARY KEY, availability TEXT, projects TEXT);
        CREATE TABLE IF NOT EXISTS logins (digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS lifetime_premium (owner TEXT PRIMARY KEY, featured INTEGER UNIQUE);
        CREATE TABLE IF NOT EXISTS messaging_access (owner TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);');
    return $pdo;
}
function queryWork(string $sql, ...$args): PDOStatement {
    $q = db()->prepare($sql);
    $q->execute($args);
    return $q;
}
function assertTrue(bool $cond, string $label): void {
    if (!$cond) {
        fwrite(STDERR, "FAIL: $label\n");
        exit(1);
    }
    echo "PASS: $label\n";
}

require __DIR__.'/../hosting/api/premium.php';
require __DIR__.'/../hosting/api/career.php';
require __DIR__.'/../hosting/api/push.php';
require __DIR__.'/../hosting/api/radar.php';

$db = db();
premiumSchema($db);
careerSchema($db);
pushSchema($db);
radarSchema($db);

$now = 1760000000;
$rec = 'recruiter_a';
$cand = 'candidate_b';
$db->exec("INSERT INTO members VALUES('$rec', 'Acme HR'), ('$cand', 'Rakesh');
    INSERT INTO accounts(id,email,password_hash) VALUES('$rec','rec@example.test','x'), ('$cand','rakesh@example.test','x');
    INSERT INTO companies VALUES('$rec', '{\"name\":\"Acme Tech\"}', 'logo');
    INSERT INTO logins VALUES('dev_rec', '$rec', ".($now+3600)."), ('dev_cand', '$cand', ".($now+3600).");
    INSERT INTO push_devices VALUES('dev_rec', '$rec', 'tok_rec_".str_repeat('a', 30)."'), ('dev_cand', '$cand', 'tok_cand_".str_repeat('b', 30)."');");

// Active vacancy requiring HTML, CSS, Web Development + optional Figma.
$db->exec("INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(101,'$rec','job','Web Developer','Build sites','Hyderabad',0);
    INSERT INTO job_info VALUES(101,'30000/mo','Full-time','1-2 years','HTML, CSS, Web Development; optional: Figma');
    INSERT INTO job_map VALUES(101,'software',17.3850,78.4867);");

// Candidate has two profiles: Graphic Designer (non-matching) + Web Developer (matching via aliases HTML5, CSS3, Web Dev).
$db->exec("INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(201,'$cand','profile','Graphic Designer','Design','Hyderabad',0);
    INSERT INTO job_info VALUES(201,'','','1 year','Photoshop, Illustrator, Figma');
    INSERT INTO profile_visibility VALUES(201,1);
    INSERT INTO career_settings VALUES(201,1,0,1,'{\"category\":\"Other\",\"availability\":\"Actively looking\"}');
    INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(202,'$cand','profile','Web Developer','Frontend','Hyderabad',0);
    INSERT INTO job_info VALUES(202,'','','1 year','HTML5, CSS3, Web Dev, JS');
    INSERT INTO profile_visibility VALUES(202,1);
    INSERT INTO career_settings VALUES(202,1,0,1,'{\"category\":\"Software\",\"availability\":\"Actively looking\"}');
    -- Give candidate premium so both profiles are eligible in eligible_profiles view
    INSERT INTO lifetime_premium VALUES('$cand', 202);");

// 1. Skill matching checks (aliases + optional cannot override missing required).
$job = activeVacanciesFor($db, $rec, 101)[0];
assertTrue(radarSkillScore($job, ['skills' => 'Figma, Photoshop', 'extra' => '{}']) === 0, 'Optional skill alone does not override missing required skills');
assertTrue(radarSkillScore($job, ['skills' => 'HTML5, CSS3, Web Dev', 'extra' => '{"category":"Software"}']) >= 80, 'Skill aliases HTML5/CSS3/Web Dev match with high score');

// 2. Both users inside 5 km radius -> two-way notifications generated with exact routes & best profile (202).
$recLat = 17.3850; $recLon = 78.4867;
$candNearLat = 17.3940; $candNearLon = 78.4900; // ~1.06 km away
$db->prepare('INSERT INTO user_locations VALUES(?,?,?,?,?,?,?,?,?,?)')
    ->execute([$rec, $recLat, $recLon, geohashEncode($recLat, $recLon, 6), 20, $now, 1, 1, 5, $now]);
$db->prepare('INSERT INTO user_locations VALUES(?,?,?,?,?,?,?,?,?,?)')
    ->execute([$cand, $candNearLat, $candNearLon, geohashEncode($candNearLat, $candNearLon, 6), 25, $now, 1, 0, 5, $now]);

$created = runRadarMatching($db, $cand, null, $now);
assertTrue($created === 1, 'Creates one mutual match when both users are inside radius');

$evCand = $db->query("SELECT e.*, rm.job_id, rm.profile_id, rm.route FROM events e JOIN radar_event_meta rm ON rm.event=e.id WHERE e.recipient='$cand' AND e.action='job-match'")->fetch(PDO::FETCH_ASSOC);
$evRec = $db->query("SELECT e.*, rm.job_id, rm.profile_id, rm.route FROM events e JOIN radar_event_meta rm ON rm.event=e.id WHERE e.recipient='$rec' AND e.action='candidate-match'")->fetch(PDO::FETCH_ASSOC);
assertTrue($evCand && (int)$evCand['job_id'] === 101 && (int)$evCand['profile_id'] === 202 && $evCand['route'] === '/?screen=job&listing=101', 'Candidate notification links to vacancy 101 & best profile 202');
assertTrue($evRec && (int)$evRec['job_id'] === 101 && (int)$evRec['profile_id'] === 202 && str_contains($evRec['route'], 'candidate-public') && str_contains($evRec['route'], '202'), 'Recruiter notification links to candidate profile 202');

// Verify push payload carries exact copy & deep-link fields.
$pCand = pushPayload(['event' => $evCand['id'], 'action' => 'job-match', 'token' => 'tok', 'job_id' => 101, 'profile_id' => 202, 'route' => $evCand['route']]);
$pRec = pushPayload(['event' => $evRec['id'], 'action' => 'candidate-match', 'token' => 'tok', 'job_id' => 101, 'profile_id' => 202, 'route' => $evRec['route']]);
assertTrue($pCand['message']['data']['body'] === 'New opportunity near you! A nearby recruiter is looking for someone with your skills.', 'Candidate push copy exact');
assertTrue($pRec['message']['data']['body'] === 'Matching candidate nearby! An available candidate matches your job requirements.', 'Recruiter push copy exact');
assertTrue($pRec['message']['data']['jobId'] === '101' && $pRec['message']['data']['profileId'] === '202', 'Push payload contains jobId & profileId');

// 3. Privacy: radarNearby never exposes exact personal GPS coordinates.
$nearbyRec = radarNearby($db, $rec, $now);
assertTrue(count($nearbyRec['candidates']) === 1, 'Recruiter sees matching nearby candidate');
$shownCand = $nearbyRec['candidates'][0];
assertTrue($shownCand['lat'] !== $candNearLat || $shownCand['lon'] !== $candNearLon, 'Candidate raw GPS is never exposed in radarNearby');
assertTrue($shownCand['profileId'] === 202, 'Radar shows best matching profile (202), not non-matching profile (201)');

// 4. Duplicate prevention & GPS jitter while inside radius.
assertTrue(runRadarMatching($db, $cand, null, $now + 60) === 0, 'No duplicate notification on repeated run inside radius');

// 5. Leave radius past hysteresis, return BEFORE cooldown -> still no duplicate!
$farLat = 17.5500; $farLon = 78.6500; // ~25 km away
$db->prepare('UPDATE user_locations SET lat=?, lon=?, geohash=?, updated_at=? WHERE owner=?')
    ->execute([$farLat, $farLon, geohashEncode($farLat, $farLon, 6), $now + 120, $cand]);
runRadarMatching($db, $cand, null, $now + 120);
$inRad = (int)$db->query("SELECT in_radius FROM radar_matches WHERE recruiter='$rec' AND candidate='$cand'")->fetchColumn();
assertTrue($inRad === 0, 'Leaving radius flips in_radius=0');
$db->prepare('UPDATE user_locations SET lat=?, lon=?, geohash=?, updated_at=? WHERE owner=?')
    ->execute([$candNearLat, $candNearLon, geohashEncode($candNearLat, $candNearLon, 6), $now + 200, $cand]);
assertTrue(runRadarMatching($db, $cand, null, $now + 200) === 0, 'Re-entering before cooldown expires does not re-notify');

// 6. Re-entering AFTER cooldown expires -> notifies again!
$afterCooldown = $now + RADAR_COOLDOWN_SECONDS + 300;
$db->prepare('UPDATE user_locations SET updated_at=? WHERE owner IN (?,?)')->execute([$afterCooldown, $rec, $cand]);
$db->prepare('UPDATE radar_matches SET in_radius=0')->execute();
assertTrue(runRadarMatching($db, $cand, null, $afterCooldown) === 1, 'Re-entering after cooldown triggers fresh two-way notification');

// 7. Outside radius check (new candidate 20 km away with 5 km radius).
$candFar = 'candidate_far';
$db->exec("INSERT INTO members VALUES('$candFar', 'Far Dev');
    INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(301,'$candFar','profile','Web Developer','Far','Hyderabad',0);
    INSERT INTO job_info VALUES(301,'','','1 year','HTML, CSS, Web Development');
    INSERT INTO profile_visibility VALUES(301,1);
    INSERT INTO career_settings VALUES(301,1,0,1,'{\"category\":\"Software\",\"availability\":\"Actively looking\"}');");
$db->prepare('INSERT INTO user_locations VALUES(?,?,?,?,?,?,?,?,?,?)')
    ->execute([$candFar, $farLat, $farLon, geohashEncode($farLat, $farLon, 6), 20, $afterCooldown, 1, 0, 5, $afterCooldown]);
assertTrue(runRadarMatching($db, $candFar, null, $afterCooldown) === 0, 'User outside radius gets no notification');

// 8. Stale location (> 30 min old) does not trigger live match.
$candStale = 'candidate_stale';
$db->exec("INSERT INTO members VALUES('$candStale', 'Stale Dev');
    INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(401,'$candStale','profile','Web Developer','Stale','Hyderabad',0);
    INSERT INTO job_info VALUES(401,'','','1 year','HTML, CSS, Web Development');
    INSERT INTO profile_visibility VALUES(401,1);
    INSERT INTO career_settings VALUES(401,1,0,1,'{\"category\":\"Software\",\"availability\":\"Actively looking\"}');");
$db->prepare('INSERT INTO user_locations VALUES(?,?,?,?,?,?,?,?,?,?)')
    ->execute([$candStale, $candNearLat, $candNearLon, geohashEncode($candNearLat, $candNearLon, 6), 20, $afterCooldown - RADAR_LOCATION_TTL - 60, 1, 0, 5, $afterCooldown - RADAR_LOCATION_TTL - 60]);
assertTrue(runRadarMatching($db, $candStale, null, $afterCooldown) === 0, 'Stale location does not trigger live match');

// 9. Paused/removed vacancy is excluded.
$candFresh = 'candidate_fresh';
$db->exec("INSERT INTO members VALUES('$candFresh', 'Fresh Dev');
    INSERT INTO entries(id,owner,kind,title,detail,city,removed) VALUES(501,'$candFresh','profile','Web Developer','Fresh','Hyderabad',0);
    INSERT INTO job_info VALUES(501,'','','1 year','HTML, CSS, Web Development');
    INSERT INTO profile_visibility VALUES(501,1);
    INSERT INTO career_settings VALUES(501,1,0,1,'{\"category\":\"Software\",\"availability\":\"Actively looking\"}');
    UPDATE entries SET removed=1 WHERE id=101;");
$db->prepare('INSERT INTO user_locations VALUES(?,?,?,?,?,?,?,?,?,?)')
    ->execute([$candFresh, $candNearLat, $candNearLon, geohashEncode($candNearLat, $candNearLon, 6), 20, $afterCooldown, 1, 0, 5, $afterCooldown]);
assertTrue(runRadarMatching($db, $candFresh, null, $afterCooldown) === 0, 'Removed/paused vacancy excluded from matching');

// 10. Restore vacancy, then block user -> blocked pair excluded!
$db->exec("UPDATE entries SET removed=0 WHERE id=101;
    INSERT INTO user_blocks VALUES('$rec', '$candFresh', $afterCooldown);");
assertTrue(runRadarMatching($db, $candFresh, null, $afterCooldown) === 0, 'Blocked user cannot match or discover');
assertTrue(count(array_filter(radarNearby($db, $rec, $afterCooldown)['candidates'], static fn($c) => $c['owner'] === $candFresh)) === 0, 'Blocked user excluded from radarNearby');

echo "ALL RADAR TESTS PASSED\n";
