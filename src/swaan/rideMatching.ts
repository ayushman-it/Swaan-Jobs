import type { RideVehicle } from './rideConfig';

export type Coordinate = { latitude: number; longitude: number };
export type RideState = 'draft' | 'quoted' | 'searching' | 'assigned' | 'arrived' | 'in_progress' | 'completed' | 'cancelled' | 'unavailable';
export type Candidate = {
  id: string; vehicle: RideVehicle; location: Coordinate;
  online: boolean; available: boolean; verified: boolean;
  lastLocationAt: number; pickupEtaSeconds?: number;
};
const transitions: Record<RideState, readonly RideState[]> = {
  draft: ['quoted', 'cancelled'], quoted: ['searching', 'cancelled'],
  searching: ['assigned', 'unavailable', 'cancelled'],
  assigned: ['arrived', 'searching', 'cancelled'],
  arrived: ['in_progress', 'cancelled'], in_progress: ['completed'],
  completed: [], cancelled: [], unavailable: ['searching', 'cancelled'],
};
export function canTransition(from: RideState, to: RideState): boolean {
  return transitions[from].includes(to);
}
export function validCoordinate(p: Coordinate): boolean {
  return Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180;
}
export function distanceKm(a: Coordinate, b: Coordinate): number {
  if (!validCoordinate(a) || !validCoordinate(b)) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin((b.latitude-a.latitude)*rad/2)**2 +
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0,h))));
}
// Pure reference logic only. Production dispatch must run on the server,
// with atomic driver reservations, authenticated GPS and routing-derived ETA.
export function rankCandidates(input: {
  pickup: Coordinate; vehicle: RideVehicle; candidates: readonly Candidate[];
  radiusKm: number; nowMs: number; maxLocationAgeMs?: number;
}) {
  const {pickup, vehicle, candidates, radiusKm, nowMs, maxLocationAgeMs = 60000} = input;
  if (!validCoordinate(pickup) || !Number.isFinite(radiusKm) || radiusKm <= 0 || !Number.isFinite(nowMs) || !Number.isFinite(maxLocationAgeMs) || maxLocationAgeMs <= 0) return [];
  return candidates.filter(c => c.online && c.available && c.verified && c.vehicle === vehicle &&
    Number.isFinite(c.lastLocationAt) && c.lastLocationAt <= nowMs && nowMs-c.lastLocationAt <= maxLocationAgeMs)
    .map(c => ({candidate:c, distance:distanceKm(pickup,c.location)}))
    .filter(c => c.distance <= radiusKm)
    .sort((a,b) => {
      const eta = (c: Candidate) => typeof c.pickupEtaSeconds === 'number' && Number.isFinite(c.pickupEtaSeconds) && c.pickupEtaSeconds >= 0 ? c.pickupEtaSeconds : Infinity;
      return (eta(a.candidate)-eta(b.candidate)) || a.distance-b.distance || a.candidate.id.localeCompare(b.candidate.id);
    });
}
