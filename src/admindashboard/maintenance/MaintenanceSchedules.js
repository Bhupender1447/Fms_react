import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { MaintenanceSubNav, formatAssetLabel } from "./MaintenanceNav";
import RecordInsights from '../../design-system/RecordInsights';
import { postMaintenance } from "./maintenanceApi";

export default function MaintenanceSchedules() {
  const [schedules, setSchedules] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState('');
  const [sisPreview, setSisPreview] = useState(null);

  const [form, setForm] = useState({
    asset_type: "TRUCK",
    asset_id: "",
    plan_name: "PM-A Oil & Filter Service",
    category: "PREVENTIVE",
    interval_odometer: "25000",
    odometer_unit: "km",
    interval_days: "90",
    interval_engine_hours: "500",
    warning_odometer_buffer: "1500",
    warning_days_buffer: "14",
    last_service_date: new Date().toISOString().slice(0, 10),
  });

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get(`${BASE_URL}api/maintenance/schedules`, {
        params: { status: statusFilter !== "ALL" ? statusFilter : undefined },
        withCredentials: true,
      });
      if (!res.data?.status||!Array.isArray(res.data.schedules))throw new Error(res.data?.message||'Schedule response could not be verified.');
      if (res.data?.status) {
        setSchedules(res.data.schedules || []);
        setTrucks(res.data.trucks || []);
        setTrailers(res.data.trailers || []);
      }
    } catch (err) {
      setSchedules([]);setLoadError(err.response?.data?.message||err.message||'Schedules unavailable.');
      toast.error(err.response?.data?.message || "Could not load maintenance schedules.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    try {
      const res = await postMaintenance("schedules/save", form);
      if (res.data?.status) {
        toast.success("Maintenance schedule saved.");
        loadSchedules();
      } else {
        toast.error(res.data?.message || "Could not save schedule.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving schedule.");
    }
  };

  const handleCheckSisSnapshot = async () => {
    try {
      const res = await axios.get(`${BASE_URL}api/maintenance/sis/snapshot`, { withCredentials: true });
      setSisPreview(res.data);
    } catch (err) {
      toast.error("Failed to fetch SIS API snapshot.");
    }
  };

  return (
    <div className="content-wrapper iso-workspace" style={{ padding: 20 }}>
      <section className="content-header" style={{ paddingLeft: 0, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Maintenance Scheduling &amp; Reminders <small>Odometer, Calendar &amp; Engine Hours</small></h1>
          <p className="text-muted" style={{ marginTop: 4 }}>Automatically advances next service target after verified completion and syncs with live ELD mileage.</p>
        </div>
        <button type="button" className="btn btn-default btn-sm" onClick={handleCheckSisSnapshot}>
          Preview SIS API Snapshot
        </button>
      </section>

      <MaintenanceSubNav />
      {loadError&&<p role="alert">{loadError}</p>}
      <RecordInsights title="Maintenance schedule charts" rows={schedules} loading={loading} unavailable={!!loadError} categoryLabel="Recorded schedule state" getCategory={row=>row.computed_status} secondaryLabel="Schedule category" getSecondary={row=>row.category} getDate={row=>row.next_due_date} dateLabel="Recorded next-service dates" scope="Loaded schedules under the selected status filter. Service dates may be incomplete; charts do not establish current vehicle suitability."/>

      {/* Create Recurring Schedule */}
      <div className="box box-primary" style={{ marginBottom: 18 }}>
        <div className="box-header with-border"><h3 className="box-title">Create Customizable Recurring Maintenance Schedule</h3></div>
        <form onSubmit={handleSaveSchedule}>
          <div className="box-body">
            <div className="row">
              <div className="col-md-2 form-group">
                <label>Asset Type</label>
                <select className="form-control" value={form.asset_type} onChange={(e) => setForm({ ...form, asset_type: e.target.value, asset_id: "" })}>
                  <option value="TRUCK">Truck</option>
                  <option value="TRAILER">Trailer</option>
                </select>
              </div>
              <div className="col-md-3 form-group">
                <label>Vehicle *</label>
                <select className="form-control" required value={form.asset_id} onChange={(e) => setForm({ ...form, asset_id: e.target.value })}>
                  <option value="">-- Select --</option>
                  {(form.asset_type === "TRUCK" ? trucks : trailers).map((a) => (
                    <option key={a.id} value={a.id}>{formatAssetLabel(a)}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-4 form-group">
                <label>Plan / Service Name *</label>
                <input type="text" required className="form-control" value={form.plan_name} onChange={(e) => setForm({ ...form, plan_name: e.target.value })} />
              </div>
              <div className="col-md-3 form-group">
                <label>Category</label>
                <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="PREVENTIVE">PREVENTIVE</option>
                  <option value="INSPECTION">INSPECTION</option>
                  <option value="TIRE">TIRE</option>
                  <option value="REPAIR">REPAIR</option>
                </select>
              </div>
            </div>

            <div className="row">
              <div className="col-md-2 form-group">
                <label>Every (Odometer)</label>
                <input type="number" className="form-control" value={form.interval_odometer} onChange={(e) => setForm({ ...form, interval_odometer: e.target.value })} />
              </div>
              <div className="col-md-2 form-group">
                <label>Unit</label>
                <select className="form-control" value={form.odometer_unit} onChange={(e) => setForm({ ...form, odometer_unit: e.target.value })}>
                  <option value="km">km</option><option value="mi">mi</option>
                </select>
              </div>
              <div className="col-md-2 form-group">
                <label>Every (Days)</label>
                <input type="number" className="form-control" value={form.interval_days} onChange={(e) => setForm({ ...form, interval_days: e.target.value })} />
              </div>
              <div className="col-md-2 form-group">
                <label>Every (Engine Hrs)</label>
                <input type="number" className="form-control" value={form.interval_engine_hours} onChange={(e) => setForm({ ...form, interval_engine_hours: e.target.value })} />
              </div>
              <div className="col-md-2 form-group">
                <label>Warn Before (Odo)</label>
                <input type="number" className="form-control" value={form.warning_odometer_buffer} onChange={(e) => setForm({ ...form, warning_odometer_buffer: e.target.value })} />
              </div>
              <div className="col-md-2 form-group">
                <label>Last Service Date</label>
                <input type="date" className="form-control" value={form.last_service_date} onChange={(e) => setForm({ ...form, last_service_date: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Add Recurring Schedule</button>
          </div>
        </form>
      </div>

      {/* Schedules Table */}
      <div className="box">
        <div className="box-header with-border" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 className="box-title">Active Maintenance Schedules ({schedules.length})</h3>
          <select className="form-control input-sm" style={{ maxWidth: 220 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="OVERDUE">Overdue</option>
            <option value="DUE_SOON">Due Soon</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
        <div className="box-body table-responsive">
          {loading ? <p>Loading schedules...</p> : (
            <table className="table table-bordered table-striped">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Vehicle</th>
                  <th>Plan</th>
                  <th>Intervals</th>
                  <th>Last Completed</th>
                  <th>Next Due</th>
                </tr>
              </thead>
              <tbody>
                {schedules.length === 0 ? (
                  <tr><td colSpan="6" align="center">No maintenance schedules configured yet.</td></tr>
                ) : (
                  schedules.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <span className={`label ${s.computed_status === "OVERDUE" ? "label-danger" : s.computed_status === "DUE_SOON" ? "label-warning" : s.computed_status === "COMPLETED" ? "label-default" : "label-success"}`}>
                          {s.computed_status}
                        </span>
                      </td>
                      <td><strong>{s.asset_type}: {s.asset_unit || `#${s.asset_id}`}</strong></td>
                      <td><strong>{s.plan_name}</strong><div className="text-muted" style={{ fontSize: 12 }}>{s.category}</div></td>
                      <td style={{ fontSize: 12 }}>
                        {s.interval_odometer ? `${s.interval_odometer} ${s.odometer_unit}` : "—"} · {s.interval_days ? `${s.interval_days}d` : "—"} · {s.interval_engine_hours ? `${s.interval_engine_hours}h` : "—"}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {s.last_service_date || "—"}
                        {s.last_service_odometer ? ` @ ${s.last_service_odometer} ${s.odometer_unit}` : ""}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <strong>Date:</strong> {s.next_due_date || "—"}<br />
                        <strong>Odo:</strong> {s.next_due_odometer ? `${s.next_due_odometer} ${s.odometer_unit}` : "—"}
                        {s.next_due_hours ? ` · ${s.next_due_hours}h` : ""}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {sisPreview && (
        <div className="box box-default" style={{ marginTop: 18 }}>
          <div className="box-header with-border" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 className="box-title">SIS Readiness Snapshot ({sisPreview.schema_version})</h3>
            <button type="button" className="btn btn-xs btn-default" onClick={() => setSisPreview(null)}>Close</button>
          </div>
          <div className="box-body">
            <pre style={{ maxHeight: 260, overflow: "auto", fontSize: 12 }}>{JSON.stringify(sisPreview, null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
