<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

const RADAR_LOCATION_TTL = 1800;        // 30 minutes: older fixes are stale
const RADAR_RETENTION_SECONDS = 86400;  // 24 hours: purge stale coordinates
const RADAR_MOVE_THRESHOLD_KM = 0.15;   // 150 m movement threshold
const RADAR_MIN_WRITE_INTERVAL = 15;    // 15 s minimum between DB writes
const RADAR_COOLDOWN_SECONDS = 21600;   // 6 hours notification cooldown
const RADAR_VALID_RADII = [1, 5, 10, 25];

function radarSchema(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS user_locations (
        owner TEXT PRIMARY KEY,
        lat REAL,
        lon REAL,
        geohash TEXT,
        accuracy REAL,
        updated_at INTEGER NOT NULL DEFAULT 0,
        sharing INTEGER NOT NULL DEFAULT 0,
        hiring_live INTEGER NOT NULL DEFAULT 0,
        radius_km INTEGER NOT NULL DEFAULT 5,
        last_write INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS user_loc_geohash ON user_locations(geohash);
    CREATE INDEX IF NOT EXISTS user_loc_active ON user_locations(sharing, updated_at);
    CREATE TABLE IF NOT EXISTS radar_matches (
        recruiter TEXT NOT NULL,
        candidate TEXT NOT NULL,
        vacancy INTEGER NOT NULL,
        profile INTEGER NOT NULL,
        distance_km REAL NOT NULL,
        score INTEGER NOT NULL,
        in_radius INTEGER NOT NULL DEFAULT 1,
        last_notified_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY(recruiter, candidate, vacancy, profile)
    );
    CREATE INDEX IF NOT EXISTS radar_match_rec ON radar_matches(recruiter, last_notified_at);
    CREATE INDEX IF NOT EXISTS radar_match_cand ON radar_matches(candidate, last_notified_at);
    CREATE TABLE IF NOT EXISTS radar_event_meta (
        event INTEGER PRIMARY KEY,
        job_id INTEGER,
        profile_id INTEGER,
        route TEXT NOT NULL,
        distance_km REAL,
        score INTEGER
    );
    CREATE TABLE IF NOT EXISTS user_blocks (
        owner TEXT NOT NULL,
        peer TEXT NOT NULL,
        created INTEGER NOT NULL,
        PRIMARY KEY(owner, peer)
    );");
}

function radarBlocked(string $a, string $b): bool {
    if (function_exists('blockedPair') && blockedPair($a, $b)) return true;
    return (bool)queryWork(
        'SELECT 1 FROM user_blocks WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)',
        $a, $b, $b, $a
    )->fetchColumn();
}

function geohashEncode(float $lat, float $lon, int $precision = 6): string {
    $base32 = '0123456789bcdefghjkmnpqrstuvwxyz';
    $latRange = [-90.0, 90.0];
    $lonRange = [-180.0, 180.0];
    $hash = '';
    $bit = 0;
    $ch = 0;
    $even = true;
    while (strlen($hash) < $precision) {
        if ($even) {
            $mid = ($lonRange[0] + $lonRange[1]) / 2;
            if ($lon >= $mid) { $ch |= (1 << (4 - $bit)); $lonRange[0] = $mid; }
            else $lonRange[1] = $mid;
        } else {
            $mid = ($latRange[0] + $latRange[1]) / 2;
            if ($lat >= $mid) { $ch |= (1 << (4 - $bit)); $latRange[0] = $mid; }
            else $latRange[1] = $mid;
        }
        $even = !$even;
        if ($bit < 4) $bit++;
        else { $hash .= $base32[$ch]; $bit = 0; $ch = 0; }
    }
    return $hash;
}

function geohashDecodeBox(string $hash): array {
    $base32 = '0123456789bcdefghjkmnpqrstuvwxyz';
    $latRange = [-90.0, 90.0];
    $lonRange = [-180.0, 180.0];
    $even = true;
    $len = strlen($hash);
    for ($i = 0; $i < $len; $i++) {
        $idx = strpos($base32, $hash[$i]);
        if ($idx === false) continue;
        for ($bit = 4; $bit >= 0; $bit--) {
            $mask = 1 << $bit;
            if ($even) {
                $mid = ($lonRange[0] + $lonRange[1]) / 2;
                if ($idx & $mask) $lonRange[0] = $mid; else $lonRange[1] = $mid;
            } else {
                $mid = ($latRange[0] + $latRange[1]) / 2;
                if ($idx & $mask) $latRange[0] = $mid; else $latRange[1] = $mid;
            }
            $even = !$even;
        }
    }
    return [$latRange, $lonRange];
}

function geohashPrefixesForRadius(float $lat, float $lon, float $radiusKm): array {
    // Prefix lengths guarantee cell size >= radius so 3x3 grid covers the search circle.
    $precision = $radiusKm <= 1 ? 6 : ($radiusKm <= 10 ? 5 : 4);
    $center = geohashEncode($lat, $lon, $precision);
    [$latRange, $lonRange] = geohashDecodeBox($center);
    $latStep = $latRange[1] - $latRange[0];
    $lonStep = $lonRange[1] - $lonRange[0];
    $latMid = ($latRange[0] + $latRange[1]) / 2;
    $lonMid = ($lonRange[0] + $lonRange[1]) / 2;
    $prefixes = [];
    for ($dy = -1; $dy <= 1; $dy++) {
        for ($dx = -1; $dx <= 1; $dx++) {
            $nLat = max(-89.99, min(89.99, $latMid + $dy * $latStep));
            $nLon = $lonMid + $dx * $lonStep;
            if ($nLon > 180.0) $nLon -= 360.0;
            if ($nLon < -180.0) $nLon += 360.0;
            $prefixes[geohashEncode($nLat, $nLon, $precision)] = true;
        }
    }
    return array_keys($prefixes);
}

function haversineKm(float $lat1, float $lon1, float $lat2, float $lon2): float {
    $r = M_PI / 180.0;
    $h = sin(($lat1 - $lat2) * $r / 2) ** 2 +
        cos($lat1 * $r) * cos($lat2 * $r) * sin(($lon1 - $lon2) * $r / 2) ** 2;
    return 12742.0 * asin(sqrt(min(1.0, $h)));
}

/**
 * Returns approximate coordinates (~300 m grid + deterministic jitter) so raw personal GPS is never exposed.
 */
function approxCoord(float $lat, float $lon, string $seed): array {
    $step = 0.003; // ~330 m latitude
    $hash = hexdec(substr(hash('sha256', 'swaan-radar-'.$seed), 0, 8));
    $jLat = (($hash % 200) - 100) / 100.0 * 0.0012;
    $jLon = ((($hash >> 8) % 200) - 100) / 100.0 * 0.0012;
    return [
        round(round($lat / $step) * $step + $jLat, 4),
        round(round($lon / $step) * $step + $jLon, 4),
    ];
}

function normalizeRadarSkill(string $skill): string {
    static $aliases = [
        'js' => 'javascript', 'ecmascript' => 'javascript',
        'ts' => 'typescript',
        'reactjs' => 'react', 'react.js' => 'react',
        'nodejs' => 'node.js', 'node' => 'node.js',
        'html5' => 'html', 'htm' => 'html',
        'css3' => 'css',
        'web dev' => 'web development', 'webdev' => 'web development',
        'frontend' => 'front-end', 'front end' => 'front-end',
        'backend' => 'back-end', 'back end' => 'back-end',
        'ms excel' => 'excel', 'microsoft excel' => 'excel',
        'postgres' => 'postgresql', 'psql' => 'postgresql',
        'py' => 'python', 'python3' => 'python',
        'php8' => 'php', 'php7' => 'php',
    ];
    $clean = preg_replace('/\s+/', ' ', strtolower(trim($skill))) ?? '';
    return $aliases[$clean] ?? $clean;
}

function parseVacancySkills(string $raw): array {
    // Supports optional "optional:" marker (e.g. "HTML, CSS, Web Development; optional: React, Figma").
    $requiredPart = $raw;
    $optionalPart = '';
    if (preg_match('/\boptional\s*:/i', $raw, $m, PREG_OFFSET_CAPTURE)) {
        $pos = $m[0][1];
        $requiredPart = substr($raw, 0, $pos);
        $optionalPart = substr($raw, $pos + strlen($m[0][0]));
    }
    $split = static fn(string $s): array => array_values(array_unique(array_filter(array_map(
        'normalizeRadarSkill',
        preg_split('/[,;\n]/', $s) ?: []
    ))));
    return [$split($requiredPart), $split($optionalPart)];
}

function parseNormalizedSkills(string $raw): array {
    return array_values(array_unique(array_filter(array_map(
        'normalizeRadarSkill',
        preg_split('/[,;\n]/', $raw) ?: []
    ))));
}

/**
 * Scores a candidate profile against a vacancy. Returns 0 if mandatory requirements are not met.
 * Optional skills NEVER override missing mandatory skills.
 */
function radarSkillScore(array $job, array $profile): int {
    [$required, $optional] = parseVacancySkills((string)($job['skills'] ?? ''));
    $candSkills = parseNormalizedSkills((string)($profile['skills'] ?? ''));
    if (!$candSkills) return 0;

    $reqHits = $required ? count(array_intersect($required, $candSkills)) : 0;
    if ($required) {
        if ($reqHits === 0) return 0;
        // Require at least half of mandatory skills (e.g. 2/3, 1/2, 1/1).
        if (2 * $reqHits < count($required)) return 0;
    } else {
        // Without mandatory skills, require category match or optional skill overlap.
        $optOnly = $optional ? count(array_intersect($optional, $candSkills)) : 0;
        if (!$optOnly) return 0;
    }

    $score = $required ? (int)round(70 * ($reqHits / count($required))) : 35;
    if ($optional) {
        $optHits = count(array_intersect($optional, $candSkills));
        $score += (int)round(15 * ($optHits / count($optional)));
    } else {
        $score += 10;
    }

    $prefs = json_decode((string)($profile['extra'] ?? '{}'), true);
    if (!is_array($prefs)) $prefs = [];
    $jobCat = strtolower(trim((string)($job['category'] ?? '')));
    $profCat = strtolower(trim((string)($prefs['category'] ?? '')));
    if ($jobCat && $profCat && ($jobCat === $profCat || str_contains($jobCat, $profCat) || str_contains($profCat, $jobCat))) {
        $score += 10;
    }
    $expJob = strtolower((string)($job['experience'] ?? ''));
    $expProf = strtolower((string)($profile['experience'] ?? ($prefs['level'] ?? '')));
    if (!$expJob || str_contains($expJob, 'any') || str_contains($expJob, 'fresher') || ($expProf && !str_contains($expProf, 'fresher'))) {
        $score += 5;
    }
    return min(100, $score);
}

function pruneStaleLocations(PDO $db, int $now): void {
    $cutoff = $now - RADAR_RETENTION_SECONDS;
    $db->prepare('UPDATE user_locations SET lat=NULL, lon=NULL, geohash=NULL, accuracy=NULL WHERE updated_at>0 AND updated_at<?')
        ->execute([$cutoff]);
}

function validRadiusKm($raw, int $default = 5): int {
    $val = (int)$raw;
    return in_array($val, RADAR_VALID_RADII, true) ? $val : $default;
}

function nearbyLocationRows(PDO $db, float $lat, float $lon, float $radiusKm, int $now, string $excludeOwner, bool $recruitersOnly = false): array {
    $prefixes = geohashPrefixesForRadius($lat, $lon, $radiusKm);
    $conds = implode(' OR ', array_fill(0, count($prefixes), 'geohash LIKE ?'));
    $args = array_map(static fn(string $p) => $p.'%', $prefixes);
    $extra = $recruitersOnly ? ' AND hiring_live=1' : '';
    $q = $db->prepare("SELECT owner, lat, lon, accuracy, updated_at, sharing, hiring_live, radius_km
        FROM user_locations
        WHERE sharing=1 AND lat IS NOT NULL AND lon IS NOT NULL AND updated_at>=? AND owner<>?$extra AND ($conds)");
    $q->execute(array_merge([$now - RADAR_LOCATION_TTL, $excludeOwner], $args));
    return $q->fetchAll(PDO::FETCH_ASSOC);
}

function recordRadarMatch(
    PDO $db,
    string $recruiter,
    string $candidate,
    int $vacancy,
    int $profile,
    float $distanceKm,
    int $score,
    int $now
): bool {
    $q = $db->prepare('SELECT in_radius, last_notified_at FROM radar_matches WHERE recruiter=? AND candidate=? AND vacancy=? AND profile=?');
    $q->execute([$recruiter, $candidate, $vacancy, $profile]);
    $existing = $q->fetch(PDO::FETCH_ASSOC);

    $canNotify = false;
    if (!$existing) {
        $canNotify = true;
    } elseif ((int)$existing['in_radius'] === 0 && ($now - (int)$existing['last_notified_at']) >= RADAR_COOLDOWN_SECONDS) {
        $canNotify = true;
    }

    if ($canNotify) {
        $db->prepare('INSERT OR REPLACE INTO radar_matches(recruiter,candidate,vacancy,profile,distance_km,score,in_radius,last_notified_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)')
            ->execute([$recruiter, $candidate, $vacancy, $profile, round($distanceKm, 2), $score, $now, $now]);

        $candRoute = '/?screen=job&listing='.$vacancy;
        $recRoute = '/?screen=candidate-public&listing='.rawurlencode($candidate.':'.$profile);

        // Candidate notification
        $db->prepare("INSERT INTO events(recipient,actor,action,job) VALUES(?,?,'job-match',?)")
            ->execute([$candidate, $recruiter, $vacancy]);
        $candEvent = (int)$db->lastInsertId();
        $db->prepare('INSERT OR REPLACE INTO match_profile(event,profile) VALUES(?,?)')
            ->execute([$candEvent, $profile]);
        $db->prepare('INSERT OR REPLACE INTO radar_event_meta(event,job_id,profile_id,route,distance_km,score) VALUES(?,?,?,?,?,?)')
            ->execute([$candEvent, $vacancy, $profile, $candRoute, round($distanceKm, 2), $score]);

        // Recruiter notification
        $db->prepare("INSERT INTO events(recipient,actor,action,job) VALUES(?,?,'candidate-match',?)")
            ->execute([$recruiter, $candidate, $vacancy]);
        $recEvent = (int)$db->lastInsertId();
        $db->prepare('INSERT OR REPLACE INTO match_profile(event,profile) VALUES(?,?)')
            ->execute([$recEvent, $profile]);
        $db->prepare('INSERT OR REPLACE INTO radar_event_meta(event,job_id,profile_id,route,distance_km,score) VALUES(?,?,?,?,?,?)')
            ->execute([$recEvent, $vacancy, $profile, $recRoute, round($distanceKm, 2), $score]);
        return true;
    }

    $db->prepare('UPDATE radar_matches SET distance_km=?, score=?, in_radius=1, updated_at=? WHERE recruiter=? AND candidate=? AND vacancy=? AND profile=?')
        ->execute([round($distanceKm, 2), $score, $now, $recruiter, $candidate, $vacancy, $profile]);
    return false;
}

function activeVacanciesFor(PDO $db, string $owner, ?int $onlyJob = null): array {
    $sql = "SELECT e.id, e.owner, e.title, e.city, ji.skills, ji.experience, jm.category
        FROM entries e
        JOIN job_info ji ON ji.job=e.id
        LEFT JOIN job_map jm ON jm.job=e.id
        WHERE e.owner=? AND e.kind='job' AND e.removed=0";
    $args = [$owner];
    if ($onlyJob !== null && $onlyJob > 0) { $sql .= ' AND e.id=?'; $args[] = $onlyJob; }
    $q = $db->prepare($sql);
    $q->execute($args);
    return $q->fetchAll(PDO::FETCH_ASSOC);
}

function activeProfilesFor(PDO $db, string $owner): array {
    $globalAvail = $db->prepare('SELECT COALESCE((SELECT active FROM availability WHERE owner=?), 1)');
    $globalAvail->execute([$owner]);
    if ((int)$globalAvail->fetchColumn() === 0) return [];
    $q = $db->prepare("SELECT e.id, e.owner, e.title, e.city, ji.skills, ji.experience, cs.extra,
            (SELECT preferred FROM career_account WHERE owner=e.owner) preferred
        FROM entries e
        JOIN eligible_profiles v ON v.profile=e.id AND v.visible=1
        JOIN job_info ji ON ji.job=e.id
        LEFT JOIN career_settings cs ON cs.profile=e.id
        WHERE e.owner=? AND e.kind='profile' AND e.removed=0 AND COALESCE(cs.radar, 1)=1");
    $q->execute([$owner]);
    $out = [];
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $prefs = json_decode((string)($row['extra'] ?? '{}'), true);
        if (is_array($prefs) && ($prefs['availability'] ?? '') === 'Not available') continue;
        $out[] = $row;
    }
    return $out;
}

function evaluatePairMatches(PDO $db, array $recLoc, array $candLoc, int $now, ?int $onlyJob = null): int {
    $recId = (string)$recLoc['owner'];
    $candId = (string)$candLoc['owner'];
    if ($recId === $candId) return 0;
    if (radarBlocked($recId, $candId)) return 0;
    $dist = haversineKm((float)$recLoc['lat'], (float)$recLoc['lon'], (float)$candLoc['lat'], (float)$candLoc['lon']);
    $mutualRadius = min((int)$recLoc['radius_km'], (int)$candLoc['radius_km']);

    // Update hysteresis for existing matches if user exited beyond buffer.
    $exitThreshold = max($mutualRadius * 1.15, $mutualRadius + 0.2);
    if ($dist > $exitThreshold) {
        $db->prepare('UPDATE radar_matches SET in_radius=0, distance_km=?, updated_at=? WHERE recruiter=? AND candidate=? AND in_radius=1')
            ->execute([round($dist, 2), $now, $recId, $candId]);
        return 0;
    }
    if ($dist > $mutualRadius) return 0;

    $vacancies = activeVacanciesFor($db, $recId, $onlyJob);
    if (!$vacancies) return 0;
    $profiles = activeProfilesFor($db, $candId);
    if (!$profiles) return 0;

    $created = 0;
    foreach ($vacancies as $job) {
        // Skip if candidate already applied to this vacancy.
        $applied = $db->prepare('SELECT 1 FROM candidates WHERE job=? AND applicant=?');
        $applied->execute([(int)$job['id'], $candId]);
        if ($applied->fetchColumn()) continue;

        // Select the single best eligible profile (never combine skills across profiles).
        $bestProfile = null;
        $bestScore = 0;
        $bestPreferred = false;
        foreach ($profiles as $profile) {
            $score = radarSkillScore($job, $profile);
            if ($score <= 0) continue;
            $isPref = ((int)$profile['id'] === (int)($profile['preferred'] ?? 0));
            if ($bestProfile === null || $score > $bestScore || ($score === $bestScore && $isPref && !$bestPreferred)) {
                $bestProfile = $profile;
                $bestScore = $score;
                $bestPreferred = $isPref;
            }
        }
        if ($bestProfile !== null) {
            if (recordRadarMatch($db, $recId, $candId, (int)$job['id'], (int)$bestProfile['id'], $dist, $bestScore, $now)) {
                $created++;
            }
        }
    }
    return $created;
}

/**
 * Two-way matching triggered when location, vacancy, profile, availability, or hiring-live changes.
 */
function runRadarMatching(PDO $db, string $uid, ?int $onlyJob = null, ?int $nowOverride = null): int {
    $now = $nowOverride ?? time();
    pruneStaleLocations($db, $now);

    $meQ = $db->prepare('SELECT * FROM user_locations WHERE owner=?');
    $meQ->execute([$uid]);
    $me = $meQ->fetch(PDO::FETCH_ASSOC);
    if (!$me || !(int)$me['sharing'] || $me['lat'] === null || $me['lon'] === null || (int)$me['updated_at'] < $now - RADAR_LOCATION_TTL) {
        return 0;
    }

    $created = 0;
    $maxQueryRadius = max(RADAR_VALID_RADII); // filter down by mutual radius after geohash lookup

    // Direction 1: Current user as candidate matching nearby live recruiters.
    $nearbyRecruiters = nearbyLocationRows($db, (float)$me['lat'], (float)$me['lon'], (float)min((int)$me['radius_km'], $maxQueryRadius), $now, $uid, true);
    foreach ($nearbyRecruiters as $rec) {
        $created += evaluatePairMatches($db, $rec, $me, $now, null);
    }

    // Direction 2: Current user as recruiter (when hiring_live=1) matching nearby candidates.
    if ((int)$me['hiring_live'] === 1) {
        $nearbyCandidates = nearbyLocationRows($db, (float)$me['lat'], (float)$me['lon'], (float)min((int)$me['radius_km'], $maxQueryRadius), $now, $uid, false);
        foreach ($nearbyCandidates as $cand) {
            $created += evaluatePairMatches($db, $me, $cand, $now, $onlyJob);
        }
    }

    // Mark any prior in_radius matches whose peers became stale/disabled/outside as exited.
    $prev = $db->prepare('SELECT recruiter, candidate, vacancy, profile FROM radar_matches WHERE (recruiter=? OR candidate=?) AND in_radius=1');
    $prev->execute([$uid, $uid]);
    foreach ($prev->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $peerId = $row['recruiter'] === $uid ? $row['candidate'] : $row['recruiter'];
        $pq = $db->prepare('SELECT lat, lon, updated_at, sharing, hiring_live, radius_km FROM user_locations WHERE owner=?');
        $pq->execute([$peerId]);
        $peer = $pq->fetch(PDO::FETCH_ASSOC);
        $recRow = $row['recruiter'] === $uid ? $me : $peer;
        $candRow = $row['candidate'] === $uid ? $me : $peer;
        $invalid = !$recRow || !$candRow ||
            !(int)$recRow['sharing'] || !(int)$candRow['sharing'] || !(int)$recRow['hiring_live'] ||
            $recRow['lat'] === null || $candRow['lat'] === null ||
            (int)$recRow['updated_at'] < $now - RADAR_LOCATION_TTL ||
            (int)$candRow['updated_at'] < $now - RADAR_LOCATION_TTL;
        if (!$invalid) {
            $dist = haversineKm((float)$recRow['lat'], (float)$recRow['lon'], (float)$candRow['lat'], (float)$candRow['lon']);
            $mutual = min((int)$recRow['radius_km'], (int)$candRow['radius_km']);
            $invalid = $dist > max($mutual * 1.15, $mutual + 0.2);
        }
        if ($invalid) {
            $db->prepare('UPDATE radar_matches SET in_radius=0, updated_at=? WHERE recruiter=? AND candidate=? AND vacancy=? AND profile=?')
                ->execute([$now, $row['recruiter'], $row['candidate'], $row['vacancy'], $row['profile']]);
        }
    }

    return $created;
}

function radarNearby(PDO $db, string $uid, int $now): array {
    pruneStaleLocations($db, $now);
    $meQ = $db->prepare('SELECT * FROM user_locations WHERE owner=?');
    $meQ->execute([$uid]);
    $me = $meQ->fetch(PDO::FETCH_ASSOC);
    $fresh = $me && (int)$me['sharing'] && $me['lat'] !== null && $me['lon'] !== null && (int)$me['updated_at'] >= $now - RADAR_LOCATION_TTL;
    if (!$fresh) {
        return ['sharing' => (bool)($me['sharing'] ?? 0), 'fresh' => false, 'radiusKm' => (int)($me['radius_km'] ?? 5), 'jobs' => [], 'candidates' => []];
    }

    $radiusKm = validRadiusKm($me['radius_km'] ?? 5);
    $jobs = [];
    $candidates = [];
    $myProfiles = activeProfilesFor($db, $uid);
    $myVacancies = activeVacanciesFor($db, $uid);

    // Nearby live recruiter vacancies (approximate coordinates).
    foreach (nearbyLocationRows($db, (float)$me['lat'], (float)$me['lon'], (float)$radiusKm, $now, $uid, true) as $rec) {
        $recId = (string)$rec['owner'];
        if (radarBlocked($uid, $recId)) continue;
        $dist = haversineKm((float)$me['lat'], (float)$me['lon'], (float)$rec['lat'], (float)$rec['lon']);
        $mutual = min($radiusKm, validRadiusKm($rec['radius_km'] ?? 5));
        if ($dist > $mutual) continue;
        $company = queryWork('SELECT info FROM companies WHERE owner=?', $recId)->fetchColumn();
        $companyName = $company ? (json_decode((string)$company, true)['name'] ?? 'Recruiter') : 'Recruiter';
        foreach (activeVacanciesFor($db, $recId) as $vac) {
            [$aLat, $aLon] = approxCoord((float)$rec['lat'], (float)$rec['lon'], 'job-'.$vac['id']);
            $bestScore = 0;
            foreach ($myProfiles as $prof) {
                $bestScore = max($bestScore, radarSkillScore($vac, $prof));
            }
            $pay = (string)(queryWork('SELECT pay FROM job_info WHERE job=?', $vac['id'])->fetchColumn() ?: '');
            $jobs[] = [
                'id' => (int)$vac['id'],
                'title' => (string)$vac['title'],
                'company' => $companyName,
                'pay' => $pay,
                'lat' => $aLat,
                'lon' => $aLon,
                'distanceKm' => round($dist, 1),
                'score' => $bestScore,
                'live' => true,
            ];
        }
    }

    // Nearby available candidates (approximate coordinates only — never raw GPS).
    if ((int)$me['hiring_live'] === 1 && $myVacancies) {
        foreach (nearbyLocationRows($db, (float)$me['lat'], (float)$me['lon'], (float)$radiusKm, $now, $uid, false) as $cand) {
            $candId = (string)$cand['owner'];
            if (radarBlocked($uid, $candId)) continue;
            $dist = haversineKm((float)$me['lat'], (float)$me['lon'], (float)$cand['lat'], (float)$cand['lon']);
            $mutual = min($radiusKm, validRadiusKm($cand['radius_km'] ?? 5));
            if ($dist > $mutual) continue;
            $candProfiles = activeProfilesFor($db, $candId);
            $best = null;
            $bestScore = 0;
            foreach ($myVacancies as $vac) {
                foreach ($candProfiles as $prof) {
                    $sc = radarSkillScore($vac, $prof);
                    if ($sc > $bestScore) { $bestScore = $sc; $best = $prof; }
                }
            }
            if ($best === null) continue;
            [$aLat, $aLon] = approxCoord((float)$cand['lat'], (float)$cand['lon'], 'cand-'.$candId.'-'.$best['id']);
            $memberName = (string)(queryWork('SELECT name FROM members WHERE id=?', $candId)->fetchColumn() ?: 'Candidate');
            $candidates[] = [
                'owner' => $candId,
                'profileId' => (int)$best['id'],
                'name' => $memberName,
                'title' => (string)$best['title'],
                'lat' => $aLat,
                'lon' => $aLon,
                'distanceKm' => round($dist, 1),
                'score' => $bestScore,
            ];
        }
    }

    usort($jobs, static fn($a, $b) => ($b['score'] <=> $a['score']) ?: ($a['distanceKm'] <=> $b['distanceKm']));
    usort($candidates, static fn($a, $b) => ($b['score'] <=> $a['score']) ?: ($a['distanceKm'] <=> $b['distanceKm']));
    return ['sharing' => true, 'fresh' => true, 'radiusKm' => $radiusKm, 'jobs' => $jobs, 'candidates' => $candidates];
}

function radarRequest(string $op, string $method, string $uid): never {
    $db = db();
    $now = time();
    radarSchema($db);
    if ($op === 'radar-settings' && $method === 'GET') {
        $q = $db->prepare('SELECT sharing, hiring_live, radius_km, accuracy, updated_at, (lat IS NOT NULL AND lon IS NOT NULL) has_loc FROM user_locations WHERE owner=?');
        $q->execute([$uid]);
        $row = $q->fetch(PDO::FETCH_ASSOC);
        $updatedAt = (int)($row['updated_at'] ?? 0);
        respond(200, [
            'sharing' => (bool)($row['sharing'] ?? 0),
            'hiringLive' => (bool)($row['hiring_live'] ?? 0),
            'radiusKm' => validRadiusKm($row['radius_km'] ?? 5),
            'hasLocation' => (bool)($row['has_loc'] ?? 0),
            'updatedAt' => $updatedAt,
            'fresh' => (bool)($row['sharing'] ?? 0) && (bool)($row['has_loc'] ?? 0) && $updatedAt >= $now - RADAR_LOCATION_TTL,
            'accuracy' => isset($row['accuracy']) ? (float)$row['accuracy'] : null,
        ]);
    }
    if ($op === 'radar-nearby' && $method === 'GET') {
        respond(200, radarNearby($db, $uid, $now));
    }
    if ($method !== 'POST') respond(405, ['error' => 'Method not allowed']);
    $db->exec('BEGIN IMMEDIATE');
    if ($op === 'radar-settings') {
        $q = $db->prepare('SELECT * FROM user_locations WHERE owner=?');
        $q->execute([$uid]);
        $old = $q->fetch(PDO::FETCH_ASSOC) ?: [];
        $sharing = isset($_POST['sharing']) ? (int)($_POST['sharing'] === '1') : (int)($old['sharing'] ?? 0);
        $hiring = isset($_POST['hiringLive']) ? (int)($_POST['hiringLive'] === '1') : (int)($old['hiring_live'] ?? 0);
        $radius = isset($_POST['radiusKm']) ? (int)$_POST['radiusKm'] : (int)($old['radius_km'] ?? 5);
        if (!in_array($radius, RADAR_VALID_RADII, true)) respond(422, ['error' => 'Choose a radius of 1, 5, 10 or 25 km']);
        if ($sharing === 0) {
            // Clear stored personal GPS immediately when user disables sharing.
            $db->prepare('INSERT OR REPLACE INTO user_locations(owner,lat,lon,geohash,accuracy,updated_at,sharing,hiring_live,radius_km,last_write) VALUES(?,NULL,NULL,NULL,NULL,0,0,?,?,?)')
                ->execute([$uid, $hiring, $radius, $now]);
            $db->prepare('UPDATE radar_matches SET in_radius=0, updated_at=? WHERE (recruiter=? OR candidate=?) AND in_radius=1')
                ->execute([$now, $uid, $uid]);
            $matched = 0;
        } else {
            $db->prepare('INSERT INTO user_locations(owner,sharing,hiring_live,radius_km,last_write) VALUES(?,?,?,?,?)
                ON CONFLICT(owner) DO UPDATE SET sharing=excluded.sharing, hiring_live=excluded.hiring_live, radius_km=excluded.radius_km')
                ->execute([$uid, $sharing, $hiring, $radius, (int)($old['last_write'] ?? 0)]);
            $matched = runRadarMatching($db, $uid, null, $now);
        }
        $db->exec('COMMIT');
        if($matched>0&&function_exists('pushFlushIfDue'))pushFlushIfDue($db);
        respond(200, ['ok' => true, 'sharing' => (bool)$sharing, 'hiringLive' => (bool)$hiring, 'radiusKm' => $radius, 'matched' => $matched]);
    }
    if ($op === 'radar-location') {
        $q = $db->prepare('SELECT * FROM user_locations WHERE owner=?');
        $q->execute([$uid]);
        $old = $q->fetch(PDO::FETCH_ASSOC);
        if (!$old || !(int)$old['sharing']) {
            $db->exec('ROLLBACK');
            respond(403, ['error' => 'Enable live location sharing first']);
        }
        $lat = filter_var($_POST['lat'] ?? '', FILTER_VALIDATE_FLOAT);
        $lon = filter_var($_POST['lon'] ?? '', FILTER_VALIDATE_FLOAT);
        $acc = isset($_POST['accuracy']) && $_POST['accuracy'] !== '' ? filter_var($_POST['accuracy'], FILTER_VALIDATE_FLOAT) : 0.0;
        if ($lat === false || $lon === false || abs($lat) > 85.0 || abs($lon) > 180.0 || $acc === false || $acc < 0 || $acc > 50000) {
            $db->exec('ROLLBACK');
            respond(422, ['error' => 'Invalid coordinates']);
        }
        if ($now - (int)$old['last_write'] < RADAR_MIN_WRITE_INTERVAL) {
            $db->exec('COMMIT');
            respond(200, ['ok' => true, 'skipped' => 'throttled', 'matched' => 0]);
        }
        $wasFresh = $old['lat'] !== null && $old['lon'] !== null && (int)$old['updated_at'] >= $now - RADAR_LOCATION_TTL;
        $moved = !$wasFresh || haversineKm((float)$old['lat'], (float)$old['lon'], (float)$lat, (float)$lon) >= RADAR_MOVE_THRESHOLD_KM;
        if (!$moved) {
            $db->prepare('UPDATE user_locations SET updated_at=?, accuracy=?, last_write=? WHERE owner=?')
                ->execute([$now, (float)$acc, $now, $uid]);
            $db->exec('COMMIT');
            respond(200, ['ok' => true, 'skipped' => 'stationary', 'matched' => 0, 'updatedAt' => $now]);
        }
        $hash = geohashEncode((float)$lat, (float)$lon, 6);
        $db->prepare('UPDATE user_locations SET lat=?, lon=?, geohash=?, accuracy=?, updated_at=?, last_write=? WHERE owner=?')
            ->execute([(float)$lat, (float)$lon, $hash, (float)$acc, $now, $now, $uid]);
        $matched = runRadarMatching($db, $uid, null, $now);
        $db->exec('COMMIT');
        if($matched>0&&function_exists('pushFlushIfDue'))pushFlushIfDue($db);
        respond(200, ['ok' => true, 'skipped' => null, 'matched' => $matched, 'updatedAt' => $now, 'fresh' => true]);
    }
    if ($op === 'block-user' || $op === 'unblock-user') {
        $peer = field('peer', 32);
        if ($peer === $uid) respond(422, ['error' => 'Choose another member']);
        if ($op === 'block-user') {
            $db->prepare('INSERT OR REPLACE INTO user_blocks(owner,peer,created) VALUES(?,?,?)')->execute([$uid, $peer, $now]);
            $db->prepare('UPDATE radar_matches SET in_radius=0, updated_at=? WHERE (recruiter=? AND candidate=?) OR (recruiter=? AND candidate=?)')
                ->execute([$now, $uid, $peer, $peer, $uid]);
        } else {
            $db->prepare('DELETE FROM user_blocks WHERE owner=? AND peer=?')->execute([$uid, $peer]);
        }
        $db->exec('COMMIT');
        respond(200, ['ok' => true]);
    }
    $db->exec('ROLLBACK');
    respond(400, ['error' => 'Unknown radar action']);
}
