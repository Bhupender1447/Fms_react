import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { postProtected } from "../maintenance/maintenanceApi";

const severityRank = { critical: 0, high: 1, medium: 2 };

export default function DispatchExceptionQueue({ rows = [] }) {
  const [filter, setFilter] = useState("ALL");
  const [busy, setBusy] = useState("");
  const analyze = async row => {
    const key = `${row.trip_id}:${row.type}`;
    setBusy(key);
    try {
      const response = await postProtected("api/sis/dispatch-exceptions/analyze", { trip_id: row.trip_id, exception_type: row.type });
      toast.success(response.data?.duplicate ? "This SIS recommendation is already awaiting review." : "SIS recommendation created for separate human review.");
    } catch (error) {
      toast.error(error.response?.data?.message || "The SIS agent could not analyze this exception.");
    } finally { setBusy(""); }
  };
  const sorted = useMemo(() => rows.filter(row => filter === "ALL" || row.severity === filter)
    .sort((a, b) => (severityRank[a.severity] - severityRank[b.severity]) || String(a.trip_id).localeCompare(String(b.trip_id))), [rows, filter]);
  return <section className="card shadow-sm mb-3" aria-label="Dispatch exception queue">
    <div className="card-header bg-light d-flex justify-content-between align-items-center flex-wrap" style={{ gap: 8 }}>
      <div><strong>Dispatch Exception Queue</strong><div className="small text-muted">Prioritized evidence gaps and operational blockers. “Ask SIS” sends minimized status signals only, creates a pending recommendation, and never changes a trip.</div></div>
      <select className="form-control form-control-sm" style={{ maxWidth: 180 }} aria-label="Exception severity" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="ALL">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option>
      </select>
    </div>
    {!rows.length ? <div className="card-body text-muted">No source-backed exceptions in the current dispatch feed.</div> :
      <div className="table-responsive"><table className="table table-sm table-hover mb-0"><thead><tr><th>Priority</th><th>Trip / load</th><th>Issue</th><th>Current state</th><th>Action</th></tr></thead>
        <tbody>{sorted.map((row, index) => <tr key={`${row.trip_id}-${row.type}-${index}`}>
          <td><span className={`badge ${row.severity === "critical" ? "bg-danger" : row.severity === "high" ? "bg-warning text-dark" : "bg-info text-dark"}`}>{row.severity.toUpperCase()}</span></td>
          <td><strong>{row.reference || row.trip_id}</strong><div className="small text-muted">{row.driver_name || "Unassigned"}</div></td>
          <td><strong>{row.title}</strong><div className="small text-muted">{row.detail}</div></td>
          <td>{row.status}</td>
          <td><div className="d-flex flex-wrap gap-1"><button type="button" className="btn btn-outline-info btn-xs" disabled={busy === `${row.trip_id}:${row.type}`} onClick={() => analyze(row)}>{busy === `${row.trip_id}:${row.type}` ? "Analyzing…" : "Ask SIS"}</button><Link className="btn btn-outline-primary btn-xs" to={row.type === "UNASSIGNED" ? `/trips/assign/${encodeURIComponent(row.trip_id)}` : `/tripviewer/${encodeURIComponent(row.trip_id)}`}>{row.type === "UNASSIGNED" ? "Assign" : "Review trip"}</Link><Link className="btn btn-light btn-xs" to="/sis/supervisor">Supervisor</Link></div></td>
        </tr>)}</tbody></table></div>}
  </section>;
}
