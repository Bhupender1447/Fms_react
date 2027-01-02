import React, { useMemo, useState } from "react";
import { DonutChart } from "../../design-system/DataCharts";
import { driverName } from "./driverCommandData";

const number = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function DriverAnalyticsMatrix({ drivers = [] }) {
  const [sort, setSort] = useState("completion");
  const rows = useMemo(() => drivers.map(driver => {
    const performance = driver.performance;
    const assigned = performance?.assigned ?? null;
    const completed = performance?.completed ?? null;
    const completion = assigned > 0 ? Math.round(completed / assigned * 100) : null;
    const rate = String(driver.paytype || "").toLowerCase() === "mileage" ? number(driver.payrate) : null;
    return {
      id: driver.id,
      name: driverName(driver),
      status: driver.status || "Not recorded",
      assigned,
      completed,
      open: assigned === null ? null : Math.max(0, assigned - completed),
      completion,
      payType: driver.paytype || "Not recorded",
      rate,
      profileAttention: !driver.phone || !driver.email,
    };
  }).sort((a, b) => {
    if (sort === "pay") return (b.rate ?? -1) - (a.rate ?? -1) || a.name.localeCompare(b.name);
    if (sort === "assigned") return (b.assigned ?? -1) - (a.assigned ?? -1) || a.name.localeCompare(b.name);
    return (b.completion ?? -1) - (a.completion ?? -1) || a.name.localeCompare(b.name);
  }), [drivers, sort]);

  const configuredRates = rows.filter(row => row.rate !== null).map(row => row.rate);
  const averageRate = configuredRates.length ? configuredRates.reduce((sum, rate) => sum + rate, 0) / configuredRates.length : null;
  const statusGroups = [...rows.reduce((groups, row) => groups.set(row.status, (groups.get(row.status) || 0) + 1), new Map())]
    .map(([label, value]) => ({ label, value }));

  return (
    <section className="dcc-analytics-matrix" aria-label="Driver operations matrix">
      <header><div><p className="dcc-eyebrow">DRIVER / ECONOMIC VISUAL MATRIX</p><h2>Who is moving the freight, and at what configured rate?</h2><span>Operational counts use each linked driver's current-assignee trip data. Per-mile values are saved configured rates only, not actual settled payroll.</span></div><label>Sort matrix<select value={sort} onChange={event => setSort(event.target.value)}><option value="completion">Completion share</option><option value="assigned">Assigned trips</option><option value="pay">Configured per-mile rate</option></select></label></header>
      <div className="dcc-analytics-matrix__summary">
        <div><span>Drivers shown</span><strong>{rows.length}</strong></div>
        <div><span>Measured drivers</span><strong>{rows.filter(row => row.assigned !== null).length}</strong></div>
        <div><span>Drivers with per-mile setup</span><strong>{configuredRates.length}</strong></div>
        <div><span>Average configured rate</span><strong>{averageRate === null ? "Unavailable" : `$${averageRate.toFixed(2)}/mi`}</strong></div>
      </div>
      <div className="dcc-analytics-matrix__body">
        <div className="dcc-analytics-matrix__chart"><h3>Recorded driver profile status</h3><DonutChart groups={statusGroups} title="Driver status distribution" /></div>
        <div className="dcc-analytics-matrix__table-wrap">
          <table><caption>Driver operating and configured-rate matrix</caption><thead><tr><th>Driver</th><th>Assigned</th><th>Completed</th><th>Completion</th><th>Open</th><th>Pay setup</th><th>Per-mile rate</th><th>Data notes</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.id}><th scope="row">{row.name}</th><td>{row.assigned ?? "—"}</td><td>{row.completed ?? "—"}</td><td><div className="dcc-matrix-progress"><progress max="100" value={row.completion ?? 0} aria-label={`${row.name} completion share`} /><span>{row.completion === null ? "Unavailable" : `${row.completion}%`}</span></div></td><td>{row.open ?? "—"}</td><td>{row.payType}</td><td>{row.rate === null ? "Not configured as per-mile" : `$${row.rate.toFixed(2)}/mi`}</td><td>{row.profileAttention ? "Profile contact gaps" : "Contact recorded"}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <footer>Completion uses saved trip status only. It does not score driver conduct, HOS availability, safety, or legal compliance. Currency is the company's configured payroll currency and must be confirmed before settlement.</footer>
    </section>
  );
}
