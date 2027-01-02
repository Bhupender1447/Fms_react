const terminalStatuses = ["COMPLETED", "CANCELLED", "CANCELED", "SPLIT"];

export function tripStatus(trip) {
  return String(trip?.dispatch_status || trip?.trip_status || trip?.status || "ACTIVE").toUpperCase();
}

export function dispatchAttentionReasons(trip) {
  const status = tripStatus(trip);
  if (terminalStatuses.includes(status)) return status === "SPLIT" ? ["Verify A/B driver handoff"] : [];
  const reasons = [];
  if (!trip?.driver_name && ["", "0", "NA", "NULL"].includes(String(trip?.driver_id ?? "").trim().toUpperCase())) reasons.push("Driver not assigned");
  if (!trip?.truck_number && ["", "0", "NA", "NULL"].includes(String(trip?.truck_id ?? "").trim().toUpperCase())) reasons.push("Truck not assigned");
  if (!String(trip?.pickup_address || "").trim()) reasons.push("Pickup address missing");
  if (!String(trip?.delivery_address || "").trim()) reasons.push("Delivery address missing");
  if (trip?.is_delayed) reasons.push("Delayed or overdue");
  if (trip?.split_role === "A" && !trip?.transfer_address) reasons.push("Transfer location missing");
  if (trip?.split_role === "B" && !trip?.transfer_address) reasons.push("Handoff origin missing");
  return reasons;
}

export function dispatchNextAction(trip) {
  const status = tripStatus(trip);
  if (status === "SPLIT" || trip?.split_role === "PARENT") return { label: "Review split legs", tone: "info", to: `/trips/split/${encodeURIComponent(trip.trip_row_id || trip.tmsTriptId || trip.id)}` };
  const reasons = dispatchAttentionReasons(trip);
  if (reasons.some(reason => reason.includes("Driver") || reason.includes("Truck"))) return { label: "Assign driver / equipment", tone: "warning", to: `/trips/assign/${encodeURIComponent(trip.tmsTriptId || trip.trip_row_id || trip.id)}` };
  if (trip?.is_delayed) return { label: "Review delay", tone: "danger", to: "/DispatchBoard" };
  if (["COMPLETED", "CANCELLED", "CANCELED"].includes(status)) return { label: "Review record", tone: "secondary", to: "/triplist" };
  return { label: "Update milestone", tone: "primary", to: "/triplist" };
}

export function isTodayTrip(trip, today = new Date()) {
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return [trip?.pickup_date, trip?.deliver_date, trip?.delivery_date].some(value => String(value || "").slice(0, 10) === localToday);
}

export function exportTripRows(rows, filename = "ifm-dispatch-trips.csv") {
  const headers = ["Trip ID", "Order", "Status", "Driver", "Carrier", "Truck", "Trailer", "Pickup", "Delivery", "Planned miles", "Next action", "Attention"];
  const escape = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [headers, ...rows.map(row => [
    row.tmsTriptId || row.id,
    row.customer_orderno || row.order_id || row.loadno || "",
    tripStatus(row),
    row.driver_name || "",
    row.carrier_name || "",
    row.truck_number || row.truckunitnumber || "",
    row.trailer_number || row.trailor_id || "",
    row.pickup_address || "",
    row.delivery_address || "",
    row.planned_miles || "",
    dispatchNextAction(row).label,
    dispatchAttentionReasons(row).join("; "),
  ])].map(cells => cells.map(escape).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
