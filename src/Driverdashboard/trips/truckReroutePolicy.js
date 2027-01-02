export const MIN_REROUTE_DISTANCE_M = 75;
export const REROUTE_COOLDOWN_MS = 30000;
export const MIN_SUSTAINED_OFF_ROUTE_MS = 10000;

export function truckRouteRequest(data, tripId, target, position, reason) {
  return {
    tmsTripId: tripId,
    target,
    origin: position,
    reason,
    expected_assignment_id: data?.assignment_id,
    expected_profile_version: data?.workflow?.routing_profile?.version,
  };
}

export function canReplaceTruckRoute({ offRoute, offRouteSince, guidanceActive, busy, lastRerouteAt, now, usable, safeStopped }) {
  return Boolean(offRoute && offRouteSince && now - offRouteSince >= MIN_SUSTAINED_OFF_ROUTE_MS
    && guidanceActive && usable && safeStopped && !busy
    && (!lastRerouteAt || now - lastRerouteAt >= REROUTE_COOLDOWN_MS));
}

export function replacementRouteDelta(previous, next) {
  if (!previous || !next) return null;
  return {
    distance_delta_m: Math.round(Number(next.distance_m || 0) - Number(previous.distance_m || 0)),
    duration_delta_s: Math.round(Number(next.duration_s || 0) - Number(previous.duration_s || 0)),
    provider_changed: previous.provider !== next.provider,
    same_profile: Number(previous.profile_version) === Number(next.profile_version),
  };
}
