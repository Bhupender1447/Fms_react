export function totalSelectedProfitability(trips, records, keyOf) {
  const groups = {};
  let pending = 0;
  let unavailable = 0;
  for (const trip of trips) {
    const record = records[keyOf(trip)];
    if (!record || record.loading) { pending++; continue; }
    const estimate = record.data?.workbook_estimate;
    if (!estimate || !/^[A-Z]{3}$/.test(estimate.reporting_currency || '')
      || ![estimate.total_trip_revenue, estimate.total_estimated_cost, estimate.estimated_trip_profit].every(Number.isFinite)) {
      unavailable++;
      continue;
    }
    const currency = estimate.reporting_currency;
    const group = groups[currency] || { currency, trips: 0, revenue: 0, cost: 0, profit: 0 };
    group.trips++;
    group.revenue += estimate.total_trip_revenue;
    group.cost += estimate.total_estimated_cost;
    group.profit += estimate.estimated_trip_profit;
    groups[currency] = group;
  }
  return { groups: Object.values(groups), pending, unavailable };
}
