import { dispatchAttentionReasons, dispatchNextAction, isTodayTrip } from "./tripOperationsModel";

test("dispatch triage prioritizes assignment, split, and delay actions", () => {
  expect(dispatchAttentionReasons({ status: "ACTIVE", driver_id: "0", truck_id: "0" })).toEqual(expect.arrayContaining(["Driver not assigned", "Truck not assigned"]));
  expect(dispatchNextAction({ status: "SPLIT", id: 12 }).label).toBe("Review split legs");
  expect(dispatchNextAction({ status: "ACTIVE", driver_name: "Driver", truck_number: "T1", is_delayed: true }).label).toBe("Review delay");
});

test("today matching accepts pickup or delivery schedules", () => {
  const today = new Date(2027, 0, 2, 12);
  expect(isTodayTrip({ pickup_date: "2027-01-02" }, today)).toBe(true);
  expect(isTodayTrip({ delivery_date: "2027-01-02T16:00:00" }, today)).toBe(true);
  expect(isTodayTrip({ pickup_date: "2027-01-03" }, today)).toBe(false);
});
