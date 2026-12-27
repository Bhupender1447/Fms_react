import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { MaintenanceSubNav, formatAssetLabel } from "./MaintenanceNav";
import RecordInsights from '../../design-system/RecordInsights';

export default function MaintenanceDefects() {
  const [defects, setDefects] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError,setLoadError]=useState('');

  const [defForm, setDefForm] = useState({
    asset_type: "TRUCK",
    asset_id: "",
    source: "MANUAL",
    fault_code: "",
    title: "",
    description: "",
    severity: "MEDIUM",
  });

  const [inspForm, setInspForm] = useState({
    asset_type: "TRUCK",
    asset_id: "",
    inspection_type: "Annual Safety / CVIP",
    inspection_date: new Date().toISOString().slice(0, 10),
    expiry_date: "",
    result: "PASS",
    inspector_name: "",
    certificate_no: "",
    odometer_reading: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [dRes, iRes] = await Promise.all([
        axios.get(`${BASE_URL}api/maintenance/defects`, { withCredentials: true }),
        axios.get(`${BASE_URL}api/maintenance/inspections`, { withCredentials: true }),
      ]);
      if(!dRes.data?.status||!Array.isArray(dRes.data.defects)||!iRes.data?.status||!Array.isArray(iRes.data.inspections))throw new Error('Defect and inspection responses could not be verified.');
      if (dRes.data?.status) {
        setDefects(dRes.data.defects || []);
        setTrucks(dRes.data.trucks || []);
        setTrailers(dRes.data.trailers || []);
      }
      if (iRes.data?.status) {
        setInspections(iRes.data.inspections || []);
      }
    } catch (err) {
      setDefects([]);setInspections([]);setLoadError(err.response?.data?.message||err.message||'Defects and inspections unavailable.');
      toast.error(err.response?.data?.message || "Could not load defects & inspections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveDefect = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${BASE_URL}api/maintenance/defects/save`, defForm, { withCredentials: true });
      if (res.data?.status) {
        toast.success("Defect logged.");
        setDefForm({ ...defForm, fault_code: "", title: "", description: "" });
        loadAll();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to log defect.");
    }
  };

  const handleImportEld = async () => {
    try {
      const res = await axios.post(`${BASE_URL}api/maintenance/defects/import-eld`, {}, { withCredentials: true });
      toast.success(res.data?.message || "ELD faults checked.");
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to import ELD faults.");
    }
  };

  const handleCreateWorkOrder = async (defect) => {
    try {
      const res = await axios.post(`${BASE_URL}api/maintenance/defects/to-work-order`, { defect_id: defect.id }, { withCredentials: true });
      if (res.data?.status) {
        toast.success("Work Order created and linked to defect.");
        loadAll();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create work order.");
    }
  };

  const handleSaveInspection = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${BASE_URL}api/maintenance/inspections/save`, inspForm, { withCredentials: true });
      if (res.data?.status) {
        toast.success("Inspection recorded & vehicle expiry synced.");
        setInspForm({ ...inspForm, certificate_no: "", inspector_name: "", odometer_reading: "" });
        loadAll();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save inspection.");
    }
  };

  return (
    <div className="content-wrapper iso-workspace" style={{ padding: 20 }}>
      <section className="content-header" style={{ paddingLeft: 0, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ margin: 0 }}>Vehicle Defects &amp; Inspection Records <small>ELD Faults, DVIR &amp; Safety/CVIP</small></h1>
        <button type="button" className="btn btn-warning btn-sm" onClick={handleImportEld}>
          Sync Live ELD Faults
        </button>
      </section>

      <MaintenanceSubNav />
      {loadError&&<p role="alert">{loadError}</p>}
      <RecordInsights title="Defect charts" rows={defects} loading={loading} unavailable={!!loadError} secondaryLabel="Recorded severity" getSecondary={row=>row.severity} scope="Loaded defect records. Severity and recorded status are source observations, not an independent vehicle-safety determination."/>
      <RecordInsights title="Inspection record charts" rows={inspections} loading={loading} unavailable={!!loadError} categoryLabel="Recorded result" getCategory={row=>row.result} secondaryLabel="Inspection type" getSecondary={row=>row.inspection_type} getDate={row=>row.expiry_date} dateLabel="Recorded inspection expiry dates" scope="Loaded inspection records only. Recorded results and expiry dates require authorized evidence review."/>

      <div className="row">
        {/* Log Defect */}
        <div className="col-md-6">
          <div className="box box-warning">
            <div className="box-header with-border"><h3 className="box-title">Report Vehicle Defect</h3></div>
            <form onSubmit={handleSaveDefect}>
              <div className="box-body">
                <div className="row">
                  <div className="col-md-4 form-group">
                    <label>Asset Type</label>
                    <select className="form-control" value={defForm.asset_type} onChange={(e) => setDefForm({ ...defForm, asset_type: e.target.value, asset_id: "" })}>
                      <option value="TRUCK">Truck</option>
                      <option value="TRAILER">Trailer</option>
                    </select>
                  </div>
                  <div className="col-md-8 form-group">
                    <label>Vehicle *</label>
                    <select className="form-control" required value={defForm.asset_id} onChange={(e) => setDefForm({ ...defForm, asset_id: e.target.value })}>
                      <option value="">-- Select --</option>
                      {(defForm.asset_type === "TRUCK" ? trucks : trailers).map((a) => (
                        <option key={a.id} value={a.id}>{formatAssetLabel(a)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-5 form-group">
                    <label>Title *</label>
                    <input type="text" required className="form-control" placeholder="e.g. Air leak at rear axle" value={defForm.title} onChange={(e) => setDefForm({ ...defForm, title: e.target.value })} />
                  </div>
                  <div className="col-md-3 form-group">
                    <label>Fault Code</label>
                    <input type="text" className="form-control" placeholder="SPN/FMI" value={defForm.fault_code} onChange={(e) => setDefForm({ ...defForm, fault_code: e.target.value })} />
                  </div>
                  <div className="col-md-4 form-group">
                    <label>Severity</label>
                    <select className="form-control" value={defForm.severity} onChange={(e) => setDefForm({ ...defForm, severity: e.target.value })}>
                      <option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option><option value="CRITICAL">CRITICAL</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="btn btn-warning btn-sm">Log Defect</button>
              </div>
            </form>
          </div>
        </div>

        {/* Log Inspection */}
        <div className="col-md-6">
          <div className="box box-info">
            <div className="box-header with-border"><h3 className="box-title">Record Safety / CVIP Inspection</h3></div>
            <form onSubmit={handleSaveInspection}>
              <div className="box-body">
                <div className="row">
                  <div className="col-md-4 form-group">
                    <label>Asset Type</label>
                    <select className="form-control" value={inspForm.asset_type} onChange={(e) => setInspForm({ ...inspForm, asset_type: e.target.value, asset_id: "" })}>
                      <option value="TRUCK">Truck</option>
                      <option value="TRAILER">Trailer</option>
                    </select>
                  </div>
                  <div className="col-md-8 form-group">
                    <label>Vehicle *</label>
                    <select className="form-control" required value={inspForm.asset_id} onChange={(e) => setInspForm({ ...inspForm, asset_id: e.target.value })}>
                      <option value="">-- Select --</option>
                      {(inspForm.asset_type === "TRUCK" ? trucks : trailers).map((a) => (
                        <option key={a.id} value={a.id}>{formatAssetLabel(a)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-4 form-group">
                    <label>Inspection Type</label>
                    <select className="form-control" value={inspForm.inspection_type} onChange={(e) => setInspForm({ ...inspForm, inspection_type: e.target.value })}>
                      <option value="Annual Safety / CVIP">Annual Safety / CVIP</option>
                      <option value="DOT Roadside Inspection">DOT Roadside</option>
                      <option value="Brake & Tire Safety">Brake &amp; Tire</option>
                      <option value="Reefer Service Inspection">Reefer Inspection</option>
                    </select>
                  </div>
                  <div className="col-md-4 form-group">
                    <label>Inspection Date *</label>
                    <input type="date" required className="form-control" value={inspForm.inspection_date} onChange={(e) => setInspForm({ ...inspForm, inspection_date: e.target.value })} />
                  </div>
                  <div className="col-md-4 form-group">
                    <label>Expiry Date</label>
                    <input type="date" className="form-control" value={inspForm.expiry_date} onChange={(e) => setInspForm({ ...inspForm, expiry_date: e.target.value })} />
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-4 form-group">
                    <label>Result</label>
                    <select className="form-control" value={inspForm.result} onChange={(e) => setInspForm({ ...inspForm, result: e.target.value })}>
                      <option value="PASS">PASS</option><option value="PASS_WITH_DEFECTS">PASS WITH DEFECTS</option><option value="FAIL">FAIL</option>
                    </select>
                  </div>
                  <div className="col-md-4 form-group">
                    <label>Certificate #</label>
                    <input type="text" className="form-control" value={inspForm.certificate_no} onChange={(e) => setInspForm({ ...inspForm, certificate_no: e.target.value })} />
                  </div>
                  <div className="col-md-4 form-group">
                    <label>Odometer</label>
                    <input type="number" step="0.01" className="form-control" value={inspForm.odometer_reading} onChange={(e) => setInspForm({ ...inspForm, odometer_reading: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-info btn-sm">Save Inspection &amp; Sync Expiry</button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Defects Table */}
      <div className="box" style={{ marginBottom: 18 }}>
        <div className="box-header with-border"><h3 className="box-title">Vehicle Defects ({defects.length})</h3></div>
        <div className="box-body table-responsive">
          {loading ? <p>Loading...</p> : (
            <table className="table table-bordered table-striped">
              <thead><tr><th>Date</th><th>Vehicle</th><th>Source / Code</th><th>Defect</th><th>Severity</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {defects.length === 0 ? <tr><td colSpan="7" align="center">No vehicle defects recorded.</td></tr> : defects.map((d) => (
                  <tr key={d.id}>
                    <td>{String(d.reported_date || "").slice(0, 10)}</td>
                    <td><strong>{d.asset_type}: {d.asset_unit}</strong></td>
                    <td>{d.source} {d.fault_code ? `(${d.fault_code})` : ""}</td>
                    <td><strong>{d.title}</strong></td>
                    <td><span className={`label ${d.severity === "CRITICAL" || d.severity === "HIGH" ? "label-danger" : "label-warning"}`}>{d.severity}</span></td>
                    <td><span className={`label ${d.status === "RESOLVED" ? "label-success" : "label-info"}`}>{d.status}</span></td>
                    <td>
                      {!d.work_order_id && d.status !== "RESOLVED" ? (
                        <button type="button" className="btn btn-primary btn-xs" onClick={() => handleCreateWorkOrder(d)}>Create Work Order</button>
                      ) : d.work_order_id ? (
                        <span className="text-muted">WO #{d.work_order_id}</span>
                      ) : "Resolved"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Inspections Table */}
      <div className="box">
        <div className="box-header with-border"><h3 className="box-title">Inspection History ({inspections.length})</h3></div>
        <div className="box-body table-responsive">
          <table className="table table-bordered table-striped">
            <thead><tr><th>Inspection Date</th><th>Vehicle</th><th>Inspection Type</th><th>Expiry Date</th><th>Certificate #</th><th>Odometer</th><th>Result</th></tr></thead>
            <tbody>
              {inspections.length === 0 ? <tr><td colSpan="7" align="center">No inspections logged.</td></tr> : inspections.map((i) => (
                <tr key={i.id}>
                  <td>{i.inspection_date}</td>
                  <td><strong>{i.asset_type}: {i.asset_unit}</strong></td>
                  <td>{i.inspection_type}</td>
                  <td>{i.expiry_date || "—"}</td>
                  <td>{i.certificate_no || "—"}</td>
                  <td>{i.odometer_reading ? `${i.odometer_reading} ${i.odometer_unit || "km"}` : "—"}</td>
                  <td><span className={`label ${i.result === "FAIL" ? "label-danger" : "label-success"}`}>{i.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
