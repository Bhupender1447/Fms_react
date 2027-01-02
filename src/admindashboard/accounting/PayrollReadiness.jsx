import React, { useEffect, useState } from "react";
import axios from "axios";
import { BASE_URL } from "../../config";

export default function PayrollReadiness({ accountId, from, to, onReview }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const refreshKey = `${accountId}:${from}:${to}`;
  useEffect(() => {
    const controller = new AbortController();
    if (!accountId) {
      setState({ loading: false, data: null, error: "Select an authorized company." });
      return () => controller.abort();
    }
    setState({ loading: true, data: null, error: "" });
    axios.get(`${BASE_URL}api/payroll/readiness`, {
      withCredentials: true,
      signal: controller.signal,
      params: { account_id: accountId, from, to },
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!data?.status || data.contract !== "driver-payroll-readiness.v1" || String(data.account_id) !== String(accountId)
        || !Array.isArray(data.rows) || !data.summary) throw new Error("Payroll readiness response could not be verified.");
      setState({ loading: false, data, error: "" });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ loading: false, data: null, error: error.response?.data?.message || error.message || "Payroll readiness unavailable." });
    });
    return () => controller.abort();
  }, [accountId, from, refreshKey, to]);

  if (state.loading) return <section className="box box-info"><div className="box-body"><p role="status">Building payroll exception queue…</p></div></section>;
  if (state.error) return <section className="box box-warning"><div className="box-body"><p role="alert">{state.error}</p></div></section>;
  const { data } = state;
  return <section className="box box-primary payroll-readiness" aria-label="Payroll readiness exception queue">
    <div className="box-header with-border">
      <h2 className="box-title">Payroll Readiness & Exception Queue</h2>
      <span className="text-muted">{from} to {to} · {data.summary.ready_trips} trips ready for review</span>
    </div>
    <div className="box-body">
      <div className="payroll-readiness__summary">
        <strong>{data.summary.needs_review}</strong><span>Drivers need review</span>
        <strong>{data.summary.ready}</strong><span>Ready for preview</span>
        <strong>{data.summary.no_unpaid_trips}</strong><span>No unpaid trips</span>
      </div>
      <p className="text-muted">{data.notice}</p>
      <div className="table-responsive">
        <table className="table table-bordered table-striped">
          <thead><tr><th>Driver</th><th>Readiness</th><th>Trips</th><th>What needs attention</th><th>Action</th></tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.driver_record_id}>
            <th scope="row">{row.driver_name}<div className="text-muted">{row.pay_type}</div></th>
            <td><span className={`label ${row.readiness === "READY" ? "label-success" : row.readiness === "NEEDS_REVIEW" ? "label-warning" : "label-default"}`}>{row.readiness.replaceAll("_", " ")}</span></td>
            <td>{row.ready_trip_count} ready · {row.previously_paid_trip_count} paid</td>
            <td>{row.blockers.length ? row.blockers.map(blocker => <div key={blocker.code}><strong>{blocker.count}</strong> · {blocker.message}</div>) : "No recorded blocker"}</td>
            <td>{row.readiness === "READY" || row.readiness === "NEEDS_REVIEW" ? <button type="button" className="btn btn-default btn-xs" onClick={() => onReview?.(row.driver_record_id)}>Review payroll</button> : "—"}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>;
}
