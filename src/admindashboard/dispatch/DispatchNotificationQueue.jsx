import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { BASE_URL } from "../../config";

export default function DispatchNotificationQueue() {
  const [data, setData] = useState(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: reply } = await axios.get(`${BASE_URL}api/dispatch/notifications`, { withCredentials: true });
      if (reply.status !== true || !Array.isArray(reply.notifications)) throw new Error("Notification queue could not be verified.");
      setData(reply);
    } catch (failure) { setData(null); setError(failure.response?.data?.message || failure.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function retry(id) {
    setLoading(true); setError("");
    try {
      const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
      await axios.post(`${BASE_URL}api/dispatch/notifications/${id}/retry`, {}, { withCredentials: true, headers: { "X-IFM-CSRF": csrf.data.token } });
      await load();
    } catch (failure) { setLoading(false); setError(failure.response?.data?.message || failure.message); }
  }
  return <section className="card shadow-sm mb-3" aria-label="Milestone notification queue">
    <div className="card-header bg-light d-flex justify-content-between align-items-center flex-wrap" style={{ gap: 8 }}>
      <div><strong>Customer Milestone Notification Queue</strong><div className="small text-muted">Durable status: sent, failed, or blocked pending authorized email connectivity.</div></div>
      <button type="button" className="btn btn-outline-primary btn-sm" disabled={loading} onClick={load}>{loading ? "Refreshing…" : "Refresh queue"}</button>
    </div>
    {error ? <div className="card-body text-danger" role="alert">{error}</div> : !data ? <div className="card-body" role="status">Loading notification queue…</div> :
      <div className="card-body p-0">
        <div className="d-flex gap-4 p-3 border-bottom flex-wrap"><span><strong>{data.summary?.sent || 0}</strong> sent</span><span><strong>{data.summary?.failed || 0}</strong> failed</span><span><strong>{data.summary?.blocked || 0}</strong> blocked</span><span><strong>{data.summary?.retryable || 0}</strong> retryable</span><span className={`badge ${data.transport?.configured ? "bg-success" : "bg-warning text-dark"}`}>{data.transport?.state || "UNKNOWN"}</span></div>
        {data.transport?.guidance && <p className="ifm-stale-notice m-3">{data.transport.guidance}</p>}
        {!data.notifications.length ? <p className="p-3 mb-0 text-muted">No requested milestone notifications yet.</p> :
          <div className="table-responsive"><table className="table table-sm mb-0"><thead><tr><th>Trip / milestone</th><th>Recipient</th><th>Status</th><th>Attempts</th><th>Next action</th></tr></thead><tbody>{data.notifications.map(row => <tr key={row.id}>
            <td><strong>{row.tms_trip_id}</strong><div className="small text-muted">{row.milestone}</div></td>
            <td>{row.recipient}</td>
            <td><span className={`badge ${row.status === "SENT" ? "bg-success" : row.status === "FAILED" || row.status === "BLOCKED" ? "bg-warning text-dark" : "bg-secondary"}`}>{row.status}</span></td>
            <td>{row.attempt_count}</td>
            <td>{row.status === "SENT" ? "Delivered to configured transport" : <>{row.last_error || (row.next_attempt_at ? `Retry eligible after ${new Date(row.next_attempt_at).toLocaleString()}` : "Review email configuration")}{row.status === "FAILED" && <div><button type="button" className="btn btn-outline-primary btn-xs mt-1" disabled={loading || (row.next_attempt_at && new Date(row.next_attempt_at).getTime() > Date.now())} onClick={() => retry(row.id)}>Retry notification</button></div>}</>}</td>
          </tr>)}</tbody></table></div>}
      </div>}
  </section>;
}
