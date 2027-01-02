import { canReplaceTruckRoute, truckRouteRequest } from "./truckReroutePolicy";

test("missed-turn replacement binds the original assignment and truck profile version", () => {
  const data = { assignment_id: 19, workflow: { routing_profile: { version: 7 } } };
  const point = { lat: 43.7, lng: -79.4, accuracy: 8, timestamp: 123 };
  expect(truckRouteRequest(data, "TRIP-1", "delivery", point, "MISSED_TURN")).toEqual({
    tmsTripId: "TRIP-1",
    target: "delivery",
    origin: point,
    reason: "MISSED_TURN",
    expected_assignment_id: 19,
    expected_profile_version: 7,
  });
});

test("replacement routing is suppressed outside active guidance and during cooldown", () => {
  const base = { offRoute: true, offRouteSince: 1000, guidanceActive: true, busy: false, usable: true, lastRerouteAt: 20000, now: 40000, safeStopped: true };
  expect(canReplaceTruckRoute(base)).toBe(false);
  expect(canReplaceTruckRoute({ ...base, now: 50001 })).toBe(true);
  expect(canReplaceTruckRoute({ ...base, now: 50001, safeStopped: false })).toBe(false);
  expect(canReplaceTruckRoute({ ...base, now: 50001, guidanceActive: false })).toBe(false);
});
