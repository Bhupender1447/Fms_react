import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { MaintenanceSubNav, formatAssetLabel } from "./MaintenanceNav";
import RecordInsights from '../../design-system/RecordInsights';
import { postMaintenance } from "./maintenanceApi";

export default function MaintenanceOverview() {
  const [data, setData] = useState(null);
  const [assetTypeFilter, setAssetTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Monotonic Odometer Update modal
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [odoForm, setOdoForm] = useState({
    asset_type: "TRUCK",
    asset_id: "",
    odometer_reading: "",
    odometer_unit: "km",
    engine_hours: "",
    observed_at: new Date().toISOString().slice(0, 16),
    source_type: "MANUAL",
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setData(null);
    try {
      const res = await axios.get(`${BASE_URL}api/maintenance/dashboard`, { withCredentials: true });
      if (res.data?.status) {
        setData(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load fleet maintenance dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const vehicles = useMemo(() => {
    const list = data?.vehicle_expenses || [];
    const q = search.trim().toLowerCase();
    return list.filter((v) => {
      if (assetTypeFilter !== "ALL" && v.asset_type !== assetTypeFilter) return false;
      if (q && !`${v.unit} ${v.plate} ${v.make_model}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, assetTypeFilter, search]);

  const reminders = useMemo(() => {
    const list = data?.reminders || [];
    return assetTypeFilter === "ALL" ? list : list.filter((r) => r.asset_type === assetTypeFilter);
  }, [data, assetTypeFilter]);

  const handleOdometerUpdate = async (e) => {
    e.preventDefault();
    try {
      const res = await postMaintenance("sis/telemetry", odoForm);
      const r0 = res.data?.results?.[0];
      if (r0?.ok) {
        if (r0.skip_reason) {
          toast.info(r0.skip_reason);
        } else {
          toast.success("Odometer & maintenance reminders updated.");
        }
        setOdoModalOpen(false);
        await loadDashboard();
      } else {
        toast.error(r0?.error || "Could not update odometer.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update odometer.");
    }
  };

  const kpis = data?.kpis || {};
  const forecastCosts = (kpis.forecast_90_day_costs || []).map(row => `${row.currency} ${Number(row.amount || 0).toFixed(2)}`).join(" · ") || "Unavailable";

  return (
    <div className="content-wrapper iso-workspace" style={{ padding: 20 }}>
      <section className="content-header" style={{ paddingLeft: 0, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Fleet Maintenance <small>Trucks &amp; Trailers</small></h1>
          <p className="text-muted" style={{ marginTop: 4 }}>Connected with OCR Expense Invoices, Odometer History, Defects, Inspections &amp; ELD Schedules</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setOdoModalOpen(true)}>
            Update Odometer / Hours
          </button>
          <Link to="/getexpense" className="btn btn-success btn-sm">
            Upload Repair / Tire Invoice
          </Link>
        </div>
      </section>

      <MaintenanceSubNav />

      <section className="iso-workspace-summary">
        <article className="iso-card">
          <span>Total Maintenance Spend</span>
          <strong>${Number(kpis.total_spend || 0).toFixed(2)}</strong>
        </article>
        <article className="iso-card">
          <span>Service Records / Open WOs</span>
          <strong>{kpis.total_records || 0} ({kpis.open_work_orders || 0} open)</strong>
        </article>
        <article className="iso-card">
          <span>Overdue Reminders</span>
          <strong style={{ color: (kpis.overdue_reminders || 0) > 0 ? "#dc2626" : "#15803d" }}>
            {kpis.overdue_reminders || 0}
          </strong>
        </article>
        <article className="iso-card">
          <span>Open Vehicle Defects</span>
          <strong style={{ color: (kpis.open_defects || 0) > 0 ? "#d97706" : "#15803d" }}>
            {kpis.open_defects || 0}
          </strong>
        </article>
        <article className="iso-card">
          <span>Assets Needing Maintenance Action</span>
          <strong style={{ color: (kpis.assets_action_required || 0) > 0 ? "#dc2626" : "#15803d" }}>
            {kpis.assets_action_required || 0}
          </strong>
        </article>
        <article className="iso-card">
          <span>Fleet Units Monitored</span>
          <strong>{kpis.trucks_count || 0} Trucks · {kpis.trailers_count || 0} Trailers</strong>
        </article>
        <article className="iso-card">
          <span>90-Day Maintenance Cost Exposure</span>
          <strong>{forecastCosts}</strong>
        </article>
        <article className="iso-card">
          <span>High-Risk Maintenance Forecasts</span>
          <strong style={{ color: (kpis.forecast_high_risk_assets || 0) > 0 ? "#dc2626" : "#15803d" }}>{kpis.forecast_high_risk_assets || 0}</strong>
        </article>
      </section>

      <RecordInsights title="Maintenance reminder analytics" rows={reminders} loading={loading} unavailable={!data} categoryLabel="Recorded urgency" getCategory={row => row.urgency} secondaryLabel="Asset type" getSecondary={row => row.asset_type} scope="Filtered reminders returned by the maintenance dashboard; not all fleet service history or a compliance determination." workflow={['Inspect asset','Review defect','Schedule service','Record repair','Review evidence']} />
      {/* Reminders & Inspection Expiries */}
      <div className="box box-danger" style={{ marginBottom: 18 }}>
        <div className="box-header with-border" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h3 className="box-title" style={{ margin: 0 }}>Maintenance &amp; Inspection Expiry Reminders</h3>
          <Link to="/maintenance/schedules" className="btn btn-default btn-xs">Manage All Schedules</Link>
        </div>
        <div className="box-body table-responsive">
          {loading ? (
            <p>Loading maintenance reminders...</p>
          ) : reminders.length === 0 ? (
            <p className="text-muted">No overdue or due-soon maintenance/inspection alerts right now.</p>
          ) : (
            <table className="table table-bordered table-striped">
              <thead>
                <tr>
                  <th>Urgency</th>
                  <th>Vehicle</th>
                  <th>Type</th>
                  <th>Reminder</th>
                  <th>Due Date</th>
                  <th>Due Odometer / Hours</th>
                </tr>
              </thead>
              <tbody>
                {reminders.slice(0, 12).map((r, i) => (
                  <tr key={i}>
                    <td>
                      <span className={`label ${r.urgency === "OVERDUE" ? "label-danger" : "label-warning"}`}>
                        {r.urgency}
                      </span>
                    </td>
                    <td><strong>{r.asset_type}: {r.unit}</strong></td>
                    <td>{r.type.replace(/_/g, " ")}</td>
                    <td>{r.title}</td>
                    <td>{r.due_date || "—"}</td>
                    <td>
                      {r.due_odometer ? `${r.due_odometer} odo` : "—"}
                      {r.due_hours ? ` · ${r.due_hours} hrs` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Per-Truck & Per-Trailer Maintenance Expenses */}
      <div className="box box-primary">
        <div className="box-header with-border" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h3 className="box-title" style={{ margin: 0 }}>Maintenance Expenses &amp; Status per Truck &amp; Trailer</h3>
          <div style={{ display: "flex", gap: 8 }}>
            <select className="form-control input-sm" value={assetTypeFilter} onChange={(e) => setAssetTypeFilter(e.target.value)}>
              <option value="ALL">Trucks &amp; Trailers</option>
              <option value="TRUCK">Trucks Only</option>
              <option value="TRAILER">Trailers Only</option>
            </select>
            <input
              type="text"
              className="form-control input-sm"
              placeholder="Search unit or plate..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="box-body table-responsive">
          <table className="table table-bordered table-striped">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Current Odometer / Hours</th>
                <th>Last Service</th>
                <th>Services</th>
                <th>Parts</th>
                <th>Labour</th>
                <th>Tires</th>
                <th>Total Spend</th>
                <th>Alerts</th>
                <th>Readiness</th>
                <th>90-Day Forecast</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.length === 0 ? (
                <tr><td colSpan="12" align="center">No matching trucks or trailers found.</td></tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={`${v.asset_type}-${v.asset_id}`}>
                    <td>
                      <span className={`label ${v.asset_type === "TRUCK" ? "label-info" : "label-primary"}`}>{v.asset_type}</span>{" "}
                      <strong>{v.unit}</strong>
                      <div className="text-muted" style={{ fontSize: 12 }}>{v.plate || v.make_model || "—"}</div>
                    </td>
                    <td>
                      <strong>{v.odometer > 0 ? `${v.odometer} ${v.odometer_unit}` : "—"}</strong>
                      {v.engine_hours > 0 && <div className="text-muted" style={{ fontSize: 12 }}>{v.engine_hours} hrs</div>}
                    </td>
                    <td>{v.last_service_date || "—"}</td>
                    <td>{v.service_count}</td>
                    <td>${Number(v.parts_cost || 0).toFixed(2)}</td>
                    <td>${Number(v.labour_cost || 0).toFixed(2)}</td>
                    <td>${Number(v.tire_cost || 0).toFixed(2)}</td>
                    <td><strong>${Number(v.total_cost || 0).toFixed(2)}</strong></td>
                    <td>
                      {v.overdue_schedules > 0 && <span className="label label-danger">{v.overdue_schedules} Overdue</span>}{" "}
                      {v.open_defects > 0 && <span className="label label-warning">{v.open_defects} Defect(s)</span>}
                      {v.overdue_schedules === 0 && v.open_defects === 0 && <span className="label label-success">OK</span>}
                    </td>
                    <td>
                      <span className={`label ${v.readiness_status === "ACTION_REQUIRED" ? "label-danger" : v.readiness_status === "REVIEW_REQUIRED" ? "label-warning" : "label-success"}`}>
                        {(v.readiness_status || "NO_RECORDED_BLOCKER").replaceAll("_", " ")}
                      </span>
                      {v.readiness_blockers?.slice(0, 2).map((blocker) => (
                        <div key={blocker} className="text-muted" style={{ fontSize: 11, marginTop: 3 }}>{blocker}</div>
                      ))}
                    </td>
                    <td>
                      <span className={`label ${v.forecast?.risk_level === "HIGH" ? "label-danger" : v.forecast?.risk_level === "MODERATE" ? "label-warning" : "label-success"}`}>
                        {v.forecast?.risk_level || "UNASSESSED"}
                      </span>
                      <div className="text-muted" style={{ fontSize: 11, marginTop: 3 }}>
                        {v.forecast?.due_schedule_count || 0} due in {v.forecast?.horizon_days || 90}d · {v.forecast?.confidence || "LOW"} confidence
                      </div>
                      {(v.forecast?.forecast_costs || []).map(cost => (
                        <div key={cost.currency} style={{ fontSize: 12 }}><strong>{cost.currency} ${Number(cost.amount).toFixed(2)}</strong></div>
                      ))}
                      <div className="text-muted" style={{ fontSize: 10 }}>{v.forecast?.basis}</div>
                      <div className="text-muted" style={{ fontSize: 10 }}>{v.forecast?.limitations}</div>
                    </td>
                    <td>
                      <Link
                        to={`/maintenance/records?asset_type=${v.asset_type}&asset_id=${v.asset_id}`}
                        className="btn btn-default btn-xs"
                      >
                        View History
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Odometer Telemetry Update Modal */}
      {odoModalOpen && (
        <div className="modal fade in" style={{ display: "block", backgroundColor: "rgba(15,23,42,0.55)" }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <button type="button" className="close" onClick={() => setOdoModalOpen(false)}>×</button>
                <h4 className="modal-title">Record Odometer / Engine Hours (Protected)</h4>
              </div>
              <form onSubmit={handleOdometerUpdate}>
                <div className="modal-body">
                  <p className="text-muted" style={{ fontSize: 12 }}>
                    Older or lower readings are preserved in history without overwriting newer asset readings.
                  </p>
                  <div className="form-group">
                    <label>Asset Type</label>
                    <select
                      className="form-control"
                      value={odoForm.asset_type}
                      onChange={(e) => setOdoForm({ ...odoForm, asset_type: e.target.value, asset_id: "" })}
                    >
                      <option value="TRUCK">Truck</option>
                      <option value="TRAILER">Trailer</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Select Vehicle *</label>
                    <select
                      className="form-control"
                      required
                      value={odoForm.asset_id}
                      onChange={(e) => setOdoForm({ ...odoForm, asset_id: e.target.value })}
                    >
                      <option value="">-- Select --</option>
                      {(odoForm.asset_type === "TRUCK" ? data?.trucks || [] : data?.trailers || []).map((a) => (
                        <option key={a.id} value={a.id}>{formatAssetLabel(a)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="row">
                    <div className="col-md-5 form-group">
                      <label>Odometer Reading *</label>
                      <input type="number" step="0.01" required className="form-control" value={odoForm.odometer_reading} onChange={(e) => setOdoForm({ ...odoForm, odometer_reading: e.target.value })} />
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Unit</label>
                      <select className="form-control" value={odoForm.odometer_unit} onChange={(e) => setOdoForm({ ...odoForm, odometer_unit: e.target.value })}>
                        <option value="km">km</option>
                        <option value="mi">mi</option>
                      </select>
                    </div>
                    <div className="col-md-4 form-group">
                      <label>Engine Hours</label>
                      <input type="number" step="0.1" className="form-control" value={odoForm.engine_hours} onChange={(e) => setOdoForm({ ...odoForm, engine_hours: e.target.value })} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Observed Date/Time</label>
                    <input type="datetime-local" className="form-control" value={odoForm.observed_at} onChange={(e) => setOdoForm({ ...odoForm, observed_at: e.target.value })} />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-default" onClick={() => setOdoModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Record Reading</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
