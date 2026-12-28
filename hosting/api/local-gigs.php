<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

// Local gigs foundation. Not exposed until authenticated routing is integrated.
const GIG_CATEGORIES = ['electrician','plumber','driver','carpenter'];
const GIG_RADII = [1,3,5,10,25];
const GIG_AVAILABILITY_TTL = 180;

function gigSchema(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS local_gig_profiles (
        owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        city TEXT NOT NULL,
        area TEXT NOT NULL,
        phone TEXT NOT NULL,
        contact_consent INTEGER NOT NULL DEFAULT 0,
        available INTEGER NOT NULL DEFAULT 0,
        lat REAL, lon REAL,
        updated_at INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(owner, category)
    );
    CREATE INDEX IF NOT EXISTS local_gig_search
        ON local_gig_profiles(category, available, updated_at);");
}

function gigCoordinates(mixed $lat, mixed $lon): bool {
    return (is_int($lat)||is_float($lat)) && (is_int($lon)||is_float($lon))
        && is_finite((float)$lat) && is_finite((float)$lon)
        && abs($lat)<=90 && abs($lon)<=180;
}

function gigDistance(float $lat, float $lon, float $otherLat, float $otherLon): float {
    $a=sin(deg2rad($otherLat-$lat)/2)**2
        + cos(deg2rad($lat))*cos(deg2rad($otherLat))*sin(deg2rad($otherLon-$lon)/2)**2;
    return 6371*2*asin(sqrt(max(0,min(1,$a))));
}
