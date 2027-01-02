import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { MaintenanceSubNav, formatAssetLabel } from "./MaintenanceNav";
import RecordInsights from '../../design-system/RecordInsights';
import { postMaintenance } from "./maintenanceApi";

const EMPTY_RECORD = {
  id: "",
  asset_type: "TRUCK",
  asset_id: "",
  record_type: "REPAIR",
  work_order_no: "",
  status: "OPEN",
  priority: "NORMAL",
  service_date: new Date().toISOString().slice(0, 10),
  odometer_at_service: "",
  odometer_unit: "km",
  engine_hours_at_service: "",
  vendor_name: "",
  schedule_id: "",
  parts_cost: "",
  labour_cost: "",
  tire_cost: "",
  tax_amount: "",
  total_cost: "",
  summary: "",
  notes: "",
  items: [],
};

export default function MaintenanceRecords() {
  const { search } = useLocation();
  const queryParams = useMemo(() => new URLSearchParams(search), [search]);

  const [records, setRecords] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState('');
  const [saving, setSaving] = useState(false);

  const [assetTypeFilter, setAssetTypeFilter] = useState(queryParams.get("asset_type") || "ALL");
  const [assetIdFilter, setAssetIdFilter] = useState(queryParams.get("asset_id") || "");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_RECORD);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await axios.get(`${BASE_URL}api/maintenance/records`, {
        params: {
          asset_type: assetTypeFilter !== "ALL" ? assetTypeFilter : undefined,
          asset_id: assetIdFilter || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
        },
        withCredentials: true,
      });
      if (!res.data?.status||!Array.isArray(res.data.records))throw new Error(res.data?.message||'Service history could not be verified.');
      if (res.data?.status) {
        setRecords(res.data.records || []);
        setSchedules(res.data.schedules || []);
        setTrucks(res.data.trucks || []);
        setTrailers(res.data.trailers || []);
      }
    } catch (err) {
      setRecords([]);setLoadError(err.response?.data?.message||err.message||'Service history unavailable.');
      toast.error(err.response?.data?.message || "Could not load service history.");
    } finally {
      setLoading(false);
    }
  }, [assetTypeFilter, assetIdFilter, statusFilter]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const openModal = (rec = null) => {
    if (!rec) {
      setForm({
        ...EMPTY_RECORD,
        asset_type: assetTypeFilter !== "ALL" ? assetTypeFilter : "TRUCK",
        asset_id: assetIdFilter || "",
      });
    } else {
      setForm({
        id: rec.id,
        asset_type: rec.asset_type || "TRUCK",
        asset_id: String(rec.asset_id || ""),
        record_type: rec.record_type || "REPAIR",
        work_order_no: rec.work_order_no || "",
        status: rec.status || "OPEN",
        priority: rec.priority || "NORMAL",
        service_date: rec.service_date || new Date().toISOString().slice(0, 10),
        odometer_at_service: rec.odometer_at_service ? String(rec.odometer_at_service) : "",
        odometer_unit: rec.odometer_unit || "km",
        engine_hours_at_service: rec.engine_hours_at_service ? String(rec.engine_hours_at_service) : "",
        vendor_name: rec.vendor_name || "",
        schedule_id: rec.schedule_id ? String(rec.schedule_id) : "",
        parts_cost: String(rec.parts_cost || ""),
        labour_cost: String(rec.labour_cost || ""),
        tire_cost: String(rec.tire_cost || ""),
        tax_amount: String(rec.tax_amount || ""),
        total_cost: String(rec.total_cost || ""),
        summary: rec.summary || "",
        notes: rec.notes || "",
        items: Array.isArray(rec.items) ? rec.items : [],
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await postMaintenance("records/save", form);
      if (res.data?.status) {
        toast.success(res.data.message || "Maintenance work order saved.");
        setModalOpen(false);
        await loadRecords();
      } else {
        toast.error(res.data?.message || "Failed to save work order.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving work order.");
    } finally {
      setSaving(false);
    }
  };

  const addItem = () => {
    setForm((p) => ({
      ...p,
      items: [...(p.items || []), { item_type: "PART", description: "", part_number: "", qty: 1, unit_cost: 0, line_total: 0 }],
    }));
  };

  const updateItem = (idx, field, val) => {
    setForm((p) => {
      const next = [...(p.items || [])];
      const item = { ...next[idx], [field]: val };
      if (field === "qty" || field === "unit_cost") {
        item.line_total = Number(((Number(item.qty) || 0) * (Number(item.unit_cost) || 0)).toFixed(2));
      }
      next[idx] = item;
      return { ...p, items: next };
    });
  };

  const assetSchedules = useMemo(() => {
    if (!form.asset_id) return [];
    return schedules.filter((s) => s.asset_type === form.asset_type && String(s.asset_id) === String(form.asset_id));
  }, [schedules, form.asset_type, form.asset_id]);

  return (
    <div className="content-wrapper iso-workspace" style={{ padding: 20 }}>
      <section className="content-header" style={{ paddingLeft: 0, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ margin: 0 }}>Service History &amp; Work Orders <small>Repairs, Parts, Labour &amp; Tires</small></h1>
        <button type="button" className="btn btn-primary" onClick={() => openModal(null)}>
          + New Work Order / Service
        </button>
      </section>

      <MaintenanceSubNav />
      {loadError&&<p role="alert">{loadError}</p>}
      <RecordInsights title="Service & work-order charts" rows={records} loading={loading} unavailable={!!loadError} secondaryLabel="Recorded work type" getSecondary={row=>row.record_type} getDate={row=>row.service_date} dateLabel="Recorded service dates" scope="Loaded work orders under the selected asset/status filters. Record counts do not establish repair completion, actual costs or inspection clearance."/>

      <div className="box">
        <div className="box-body">
          <div className="iso-workspace-filters">
            <div className="iso-field">
              <label className="iso-field__label">Asset Type</label>
              <select className="iso-control" value={assetTypeFilter} onChange={(e) => { setAssetTypeFilter(e.target.value); setAssetIdFilter(""); }}>
                <option value="ALL">All (Trucks &amp; Trailers)</option>
                <option value="TRUCK">Trucks</option>
                <option value="TRAILER">Trailers</option>
              </select>
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Vehicle</label>
              <select className="iso-control" value={assetIdFilter} onChange={(e) => setAssetIdFilter(e.target.value)}>
                <option value="">All Vehicles</option>
                {(assetTypeFilter === "TRAILER" ? trailers : assetTypeFilter === "TRUCK" ? trucks : [...trucks, ...trailers]).map((a) => (
                  <option key={`${a.trailor !== undefined ? "tr" : "tk"}-${a.id}`} value={a.id}>
                    {formatAssetLabel(a)}
                  </option>
                ))}
              </select>
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Status</label>
              <select className="iso-control" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p>Loading service history...</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered table-striped">
                <thead>
                  <tr>
                    <th>WO / Date</th>
                    <th>Vehicle</th>
                    <th>Type &amp; Summary</th>
                    <th>Vendor &amp; Odometer</th>
                    <th>Parts / Labour / Tire</th>
                    <th>Total Cost</th>
                    <th>Source / Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr><td colSpan="8" align="center">No maintenance records found.</td></tr>
                  ) : (
                    records.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.work_order_no || `WO-${r.id}`}</strong>
                          <div className="text-muted" style={{ fontSize: 12 }}>{r.service_date}</div>
                        </td>
                        <td>
                          <span className={`label ${r.asset_type === "TRUCK" ? "label-info" : "label-primary"}`}>{r.asset_type}</span>{" "}
                          <strong>{r.asset_unit || `#${r.asset_id}`}</strong>
                        </td>
                        <td>
                          <span className="label label-default">{r.record_type}</span> <strong>{r.summary}</strong>
                          {r.items?.length > 0 && (
                            <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>
                              {r.items.slice(0, 3).map((it) => `${it.item_type}: ${it.description} ($${Number(it.line_total || 0).toFixed(2)})`).join(" · ")}
                            </div>
                          )}
                        </td>
                        <td>
                          {r.vendor_name || "Internal Shop"}
                          <div className="text-muted" style={{ fontSize: 12 }}>
                            {r.odometer_at_service ? `${r.odometer_at_service} ${r.odometer_unit || "km"}` : "—"}
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          Parts: ${Number(r.parts_cost || 0).toFixed(2)}<br />
                          Labour: ${Number(r.labour_cost || 0).toFixed(2)}<br />
                          Tire: ${Number(r.tire_cost || 0).toFixed(2)}
                        </td>
                        <td>
                          <strong>{r.currency || "CAD"} ${Number(r.total_cost || 0).toFixed(2)}</strong>
                          {Number(r.tax_amount) > 0 && <div className="text-muted" style={{ fontSize: 12 }}>Tax: ${Number(r.tax_amount).toFixed(2)}</div>}
                        </td>
                        <td>
                          <span className={`label ${r.status === "COMPLETED" ? "label-success" : r.status === "OPEN" ? "label-warning" : "label-info"}`}>
                            {r.status}
                          </span>
                          {r.expense_invoice_id ? <div className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>From OCR Inv #{r.expense_invoice_id}</div> : null}
                        </td>
                        <td>
                          <button type="button" className="btn btn-primary btn-xs" onClick={() => openModal(r)}>Edit</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Work Order Modal */}
      {modalOpen && (
        <div className="modal fade in" style={{ display: "block", backgroundColor: "rgba(15,23,42,0.55)", overflowY: "auto" }}>
          <div className="modal-dialog modal-lg" style={{ width: "92%", maxWidth: 900, margin: "24px auto" }}>
            <div className="modal-content">
              <div className="modal-header">
                <button type="button" className="close" onClick={() => setModalOpen(false)}>×</button>
                <h4 className="modal-title">{form.id ? `Edit Work Order ${form.work_order_no || `#${form.id}`}` : "New Maintenance Work Order"}</h4>
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body" style={{ maxHeight: "75vh", overflowY: "auto" }}>
                  <div className="row">
                    <div className="col-md-3 form-group">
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
                    <div className="col-md-3 form-group">
                      <label>Type</label>
                      <select className="form-control" value={form.record_type} onChange={(e) => setForm({ ...form, record_type: e.target.value })}>
                        <option value="REPAIR">Repair</option>
                        <option value="PREVENTIVE">Preventive PM</option>
                        <option value="TIRE">Tire Service</option>
                        <option value="INSPECTION">Inspection</option>
                        <option value="WORK_ORDER">Work Order</option>
                      </select>
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Status</label>
                      <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                    </div>
                  </div>

                  <div className="row">
                    <div className="col-md-3 form-group">
                      <label>Service Date *</label>
                      <input type="date" required className="form-control" value={form.service_date} onChange={(e) => setForm({ ...form, service_date: e.target.value })} />
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Vendor / Shop</label>
                      <input type="text" className="form-control" value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Odometer</label>
                      <input type="number" step="0.01" className="form-control" value={form.odometer_at_service} onChange={(e) => setForm({ ...form, odometer_at_service: e.target.value })} />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Unit</label>
                      <select className="form-control" value={form.odometer_unit} onChange={(e) => setForm({ ...form, odometer_unit: e.target.value })}>
                        <option value="km">km</option>
                        <option value="mi">mi</option>
                      </select>
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Engine Hrs</label>
                      <input type="number" step="0.1" className="form-control" value={form.engine_hours_at_service} onChange={(e) => setForm({ ...form, engine_hours_at_service: e.target.value })} />
                    </div>
                  </div>

                  <div className="row">
                    <div className="col-md-8 form-group">
                      <label>Summary *</label>
                      <input type="text" required className="form-control" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
                    </div>
                    <div className="col-md-4 form-group">
                      <label>Preventive Schedule (auto-advances when Completed)</label>
                      <select className="form-control" value={form.schedule_id} onChange={(e) => setForm({ ...form, schedule_id: e.target.value })}>
                        <option value="">-- Optional --</option>
                        {assetSchedules.map((s) => (
                          <option key={s.id} value={s.id}>{s.plan_name} ({s.computed_status})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="row">
                    <div className="col-md-2 form-group"><label>Parts</label><input type="number" step="0.01" className="form-control" value={form.parts_cost} onChange={(e) => setForm({ ...form, parts_cost: e.target.value })} /></div>
                    <div className="col-md-2 form-group"><label>Labour</label><input type="number" step="0.01" className="form-control" value={form.labour_cost} onChange={(e) => setForm({ ...form, labour_cost: e.target.value })} /></div>
                    <div className="col-md-2 form-group"><label>Tires</label><input type="number" step="0.01" className="form-control" value={form.tire_cost} onChange={(e) => setForm({ ...form, tire_cost: e.target.value })} /></div>
                    <div className="col-md-3 form-group"><label>Tax</label><input type="number" step="0.01" className="form-control" value={form.tax_amount} onChange={(e) => setForm({ ...form, tax_amount: e.target.value })} /></div>
                    <div className="col-md-3 form-group"><label>Total Cost</label><input type="number" step="0.01" className="form-control" value={form.total_cost} onChange={(e) => setForm({ ...form, total_cost: e.target.value })} /></div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                    <strong>Parts &amp; Labour Line Items</strong>
                    <button type="button" className="btn btn-default btn-xs" onClick={addItem}>+ Add Line</button>
                  </div>
                  {form.items?.length > 0 && (
                    <table className="table table-condensed table-bordered" style={{ marginTop: 8 }}>
                      <thead><tr><th>Type</th><th>Description</th><th>Part #</th><th>Qty</th><th>Unit Cost</th><th>Total</th></tr></thead>
                      <tbody>
                        {form.items.map((it, idx) => (
                          <tr key={idx}>
                            <td>
                              <select className="form-control input-sm" value={it.item_type} onChange={(e) => updateItem(idx, "item_type", e.target.value)}>
                                <option value="PART">PART</option><option value="LABOUR">LABOUR</option><option value="TIRE">TIRE</option><option value="FLUID">FLUID</option><option value="FEE">FEE</option>
                              </select>
                            </td>
                            <td><input type="text" className="form-control input-sm" value={it.description} onChange={(e) => updateItem(idx, "description", e.target.value)} /></td>
                            <td><input type="text" className="form-control input-sm" value={it.part_number || ""} onChange={(e) => updateItem(idx, "part_number", e.target.value)} /></td>
                            <td><input type="number" step="0.01" className="form-control input-sm" value={it.qty} onChange={(e) => updateItem(idx, "qty", e.target.value)} /></td>
                            <td><input type="number" step="0.01" className="form-control input-sm" value={it.unit_cost} onChange={(e) => updateItem(idx, "unit_cost", e.target.value)} /></td>
                            <td><input type="number" step="0.01" className="form-control input-sm" value={it.line_total} onChange={(e) => updateItem(idx, "line_total", e.target.value)} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-default" onClick={() => setModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save Work Order"}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
