import React, { useCallback, useEffect, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { IftaSubNav, loadIftaFilters, saveIftaFilters } from "./iftaState";
import "./IftaTable.css";

const QUARTER_OPTIONS = [
  { value: "", label: "Custom Dates" },
  { value: "Q1", label: "Q1 (Jan 1 – Mar 31)" },
  { value: "Q2", label: "Q2 (Apr 1 – Jun 30)" },
  { value: "Q3", label: "Q3 (Jul 1 – Sep 30)" },
  { value: "Q4", label: "Q4 (Oct 1 – Dec 31)" },
];

const getQuarterDates = (quarter, year) => {
  const y = Number(year) || new Date().getFullYear();
  if (quarter === "Q1") return [`${y}-01-01`, `${y}-03-31`];
  if (quarter === "Q2") return [`${y}-04-01`, `${y}-06-30`];
  if (quarter === "Q3") return [`${y}-07-01`, `${y}-09-30`];
  if (quarter === "Q4") return [`${y}-10-01`, `${y}-12-31`];
  return ["", ""];
};

const Ifta = () => {
  const inRouter = useInRouterContext();
  const initialFilters = loadIftaFilters();
  const currentYear = new Date().getFullYear();
  const [quarter, setQuarter] = useState("");
  const [year, setYear] = useState(initialFilters.year || String(currentYear));
  const [fromDate, setFromDate] = useState(initialFilters.from_date || `${currentYear}-01-01`);
  const [toDate, setToDate] = useState(initialFilters.to_date || `${currentYear}-12-31`);
  const [selectedUnit, setSelectedUnit] = useState(initialFilters.truck_unit || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);

  // Split editor modal/drawer state
  const [editingTrip, setEditingTrip] = useState(null);
  const [splitRows, setSplitRows] = useState([]);
  const [splitReason, setSplitReason] = useState("");
  const [savingSplit, setSavingSplit] = useState(false);

  // Fuel purchase form state
  const [fuelForm, setFuelForm] = useState({
    purchase_date: new Date().toISOString().slice(0, 10),
    jurisdiction: "ON",
    truck_unit: "",
    litres: "",
    ppu: "",
    total_cost: "",
    vendor_name: "",
    invoice_no: "",
  });
  const [savingFuel, setSavingFuel] = useState(false);
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrReview, setOcrReview] = useState(null);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(`${BASE_URL}distanceapi/getDistances`, {
        params: {
          quarter: quarter || undefined,
          year: quarter ? year : undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
          truck_unit: selectedUnit || undefined,
        },
        withCredentials: true,
      });
      if (response.data?.status) {
        setReport(response.data);
      } else {
        setError(response.data?.message || "Could not load IFTA trip report.");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Error loading IFTA report.");
    } finally {
      setLoading(false);
    }
  }, [quarter, year, fromDate, toDate, selectedUnit]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleQuarterChange = (q) => {
    setQuarter(q);
    if (q) {
      const [start, end] = getQuarterDates(q, year);
      setFromDate(start);
      setToDate(end);
      saveIftaFilters({ ...loadIftaFilters(), period_mode: "quarter", quarter: q, year, from_date: start, to_date: end, truck_unit: selectedUnit });
    }
  };

  const openSplitEditor = (trip) => {
    setEditingTrip(trip);
    setSplitRows(
      (trip.jurisdictions || []).map((j) => ({
        jurisdiction: j.jurisdiction === "UNASSIGNED" ? "ON" : j.jurisdiction,
        taxable_kms: String(j.taxable_kms ?? 0),
      }))
    );
    setSplitReason("");
  };

  const handleSaveSplit = async (e) => {
    e.preventDefault();
    if (!editingTrip || savingSplit) return;
    setSavingSplit(true);
    try {
      const res = await axios.post(
        `${BASE_URL}distanceapi/saveTripJurisdiction`,
        {
          trip_id: editingTrip.trip_id,
          splits: splitRows,
          reason: splitReason || "IFTA jurisdiction adjustment",
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        toast.success(res.data.message || "Jurisdiction mileage saved.");
        setEditingTrip(null);
        await fetchReport();
      } else {
        toast.error(res.data?.message || "Could not save mileage split.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving mileage split.");
    } finally {
      setSavingSplit(false);
    }
  };

  const handleAddFuel = async (e) => {
    e.preventDefault();
    if (savingFuel) return;
    setSavingFuel(true);
    try {
      const res = await axios.post(
        `${BASE_URL}distanceapi/addFuelPurchase`,
        fuelForm,
        { withCredentials: true }
      );
      if (res.data?.status) {
        toast.success("Fuel purchase recorded.");
        setFuelForm((prev) => ({ ...prev, litres: "", ppu: "", total_cost: "", vendor_name: "", invoice_no: "" }));
        setOcrReview(null);
        await fetchReport();
      } else {
        toast.error(res.data?.message || "Could not record fuel purchase.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error recording fuel purchase.");
    } finally {
      setSavingFuel(false);
    }
  };

  const handleScanFuelReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file || ocrScanning) return;
    setOcrScanning(true);
    setOcrReview(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await axios.post(`${BASE_URL}ocr/fuel_receipt`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });
      const norm = res.data?.normalized;
      if (res.data?.status && norm) {
        setFuelForm((prev) => ({
          ...prev,
          purchase_date: norm.purchase_date || prev.purchase_date,
          jurisdiction: norm.jurisdiction || prev.jurisdiction,
          truck_unit: norm.truck_unit || prev.truck_unit,
          litres: norm.litres || prev.litres,
          ppu: norm.ppu || prev.ppu,
          total_cost: norm.total_cost || prev.total_cost,
          vendor_name: norm.vendor_name || prev.vendor_name,
          invoice_no: norm.invoice_no || prev.invoice_no,
        }));
        setOcrReview(norm);
        toast.success(norm.needs_review ? "Receipt scanned — review flagged fields before saving." : "Fuel receipt extracted cleanly.");
      } else {
        toast.error(res.data?.error || "Could not read fuel receipt.");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || "Fuel receipt OCR failed.");
    } finally {
      setOcrScanning(false);
      e.target.value = "";
    }
  };

  const exportUrl = `${BASE_URL}distanceapi/exportCsv?from_date=${encodeURIComponent(fromDate)}&to_date=${encodeURIComponent(toDate)}&truck_unit=${encodeURIComponent(selectedUnit)}`;

  const summary = report?.summary || {};
  const stateReports = report?.state_summary || [];
  const trips = report?.trips || [];
  const trucks = report?.trucks || [];
  const fuelPurchases = report?.fuel_purchases || [];
  const warnings = report?.review_warnings || [];
  const auditLog = report?.audit_log || [];

  return (
    <div className="content-wrapper p-3 p-md-4 ifta-container" style={{ minHeight: 540 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="mb-1">IFTA Reporting Dashboard</h2>
          <p className="text-muted mb-0">
            Trip Management only · Carrier: <strong>{report?.company_name || "Loading..."}</strong> ·{" "}
            {summary.cross_border_count || 0} cross-border trips detected
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {inRouter && (
            <>
              <Link to="/ifta/mileage" className="btn btn-primary btn-sm">Mileage Calculation</Link>
              <Link to="/ifta/fuel" className="btn btn-outline-primary btn-sm">Fuel Calculation</Link>
              <Link to="/ifta/report" className="btn btn-outline-dark btn-sm">Final IFTA Report</Link>
            </>
          )}
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fetchReport} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <a
            href={exportUrl}
            className={`btn btn-success btn-sm ${!reviewConfirmed && warnings.length > 0 ? "disabled" : ""}`}
            aria-disabled={!reviewConfirmed && warnings.length > 0}
            onClick={(e) => {
              if (!reviewConfirmed && warnings.length > 0) {
                e.preventDefault();
                toast.warning("Confirm pre-filing review checklist below before exporting.");
              }
            }}
          >
            Export Quarterly CSV
          </a>
        </div>
      </div>

      <IftaSubNav />

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label" htmlFor="ifta-quarter">Quarter</label>
              <select id="ifta-quarter" className="form-control" value={quarter} onChange={(e) => handleQuarterChange(e.target.value)}>
                {QUARTER_OPTIONS.map((q) => (
                  <option key={q.value} value={q.value}>{q.label}</option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label" htmlFor="ifta-year">Year</label>
              <input id="ifta-year" type="number" className="form-control" value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label" htmlFor="ifta-from">From Date</label>
              <input id="ifta-from" type="date" className="form-control" value={fromDate} onChange={(e) => { setQuarter(""); setFromDate(e.target.value); }} />
            </div>
            <div className="col-md-2">
              <label className="form-label" htmlFor="ifta-to">To Date</label>
              <input id="ifta-to" type="date" className="form-control" value={toDate} onChange={(e) => { setQuarter(""); setToDate(e.target.value); }} />
            </div>
            <div className="col-md-2">
              <label className="form-label" htmlFor="ifta-truck">Truck Unit</label>
              <select id="ifta-truck" className="form-control" value={selectedUnit} onChange={(e) => setSelectedUnit(e.target.value)}>
                <option value="">All Trucks</option>
                {trucks.map((tr) => (
                  <option key={tr.unit} value={tr.unit}>{tr.unit}</option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <button type="button" className="btn btn-primary w-100" onClick={fetchReport} disabled={loading}>
                {loading ? "Loading..." : "Generate Report"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      {/* Summary KPIs */}
      <div className="row g-3 mb-3">
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Total Trip Distance ({summary.trip_count ?? 0} trips)</div>
            <div className="fs-5 fw-bold">{Number(summary.total_miles || 0).toLocaleString()} mi / {Number(summary.total_kms || 0).toLocaleString()} km</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Tax-Paid Fuel Purchased</div>
            <div className="fs-5 fw-bold">{Number(summary.total_fuel_litres || 0).toLocaleString()} L ({Number(summary.total_fuel_gallons || 0).toLocaleString()} Gal)</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Fleet Average Economy {summary.avg_km_per_l_is_default ? "(Default)" : "(Calculated)"}</div>
            <div className="fs-5 fw-bold">{summary.avg_mpg ?? "6.12"} MPG ({summary.avg_km_per_l ?? "2.60"} km/L)</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Net Tax Due / (Credit)</div>
            <div className="fs-5 fw-bold">$ {Number(summary.net_tax_due || 0).toFixed(2)}</div>
          </div></div>
        </div>
      </div>

      {/* Review checklist when warnings exist */}
      {warnings.length > 0 && (
        <div className="alert alert-warning" role="status">
          <strong>Pre-Filing Review Required ({warnings.length} items):</strong>
          <ul className="mb-2 mt-1">
            {warnings.slice(0, 8).map((w, idx) => <li key={idx}>{w}</li>)}
          </ul>
          <label className="d-flex align-items-center gap-2 mb-0">
            <input type="checkbox" checked={reviewConfirmed} onChange={(e) => setReviewConfirmed(e.target.checked)} />
            <span>I have reviewed jurisdiction estimates and trip truck assignments for this reporting period.</span>
          </label>
        </div>
      )}

      {/* Jurisdiction Summary Table */}
      <div className="card mb-4">
        <div className="card-header"><strong>Jurisdiction Tax Summary (US States &amp; Canadian Provinces)</strong></div>
        <div className="table-responsive">
          <table className="table table-bordered table-hover text-center mb-0 ifta-table">
            <thead>
              <tr>
                <th>Jurisdiction</th>
                <th>Country</th>
                <th>Total KMs</th>
                <th>Taxable KMs</th>
                <th>Taxable Fuel (L)</th>
                <th>Tax-Paid Fuel (L)</th>
                <th>Net Taxable (L)</th>
                <th>Tax Rate</th>
                <th>Tax Due / Credit</th>
                <th>Mileage Source</th>
              </tr>
            </thead>
            <tbody>
              {stateReports.length > 0 ? stateReports.map((st) => (
                <tr key={st.State}>
                  <td className="fw-semibold">{st.StCntryName} ({st.State})</td>
                  <td>{st.Country}</td>
                  <td>{Number(st.Distance).toFixed(2)}</td>
                  <td>{Number(st.TaxableKms).toFixed(2)}</td>
                  <td>{Number(st.TaxableLitres).toFixed(2)}</td>
                  <td>{Number(st.Volume).toFixed(2)}</td>
                  <td>{Number(st.NetTaxableLitres).toFixed(2)}</td>
                  <td>{Number(st.FuelRate).toFixed(4)}</td>
                  <td className="fw-semibold">$ {Number(st.TaxDueCredit).toFixed(2)}</td>
                  <td><small>{(st.Sources || []).join(", ") || "—"}</small></td>
                </tr>
              )) : (
                <tr><td colSpan="10" className="text-muted py-3">No carrier trips found in this period.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Included Carrier Trips Breakdown */}
      <div className="card mb-4">
        <div className="card-header"><strong>Carrier Trips Included ({trips.length})</strong></div>
        <div className="table-responsive">
          <table className="table table-sm table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Trip / Load #</th>
                <th>Date</th>
                <th>Truck</th>
                <th>Route</th>
                <th>Jurisdiction Split</th>
                <th>Total KMs</th>
                <th>Source</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {trips.length > 0 ? trips.map((t) => (
                <tr key={t.trip_id}>
                  <td><strong>{t.trip_id}</strong><div className="small text-muted">Load {t.loadno || "—"}</div></td>
                  <td>{t.trip_date || "—"}</td>
                  <td>{t.truckunitnumber}</td>
                  <td><small>{t.pickup_address} → {t.delivery_address}</small>{t.cross_border && <span className="badge bg-info text-dark ms-1">Cross-Border</span>}</td>
                  <td>{(t.jurisdictions || []).map((j) => `${j.jurisdiction}: ${j.taxable_kms} km`).join(" | ")}</td>
                  <td>{t.total_kms} km</td>
                  <td><span className={`badge ${t.needs_review ? "bg-warning text-dark" : "bg-success"}`}>{t.source}</span></td>
                  <td>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openSplitEditor(t)}>
                      Adjust Split
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="8" className="text-center text-muted py-3">No trips found for selected filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Split Editor */}
      {editingTrip && (
        <div className="card border-primary mb-4">
          <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
            <strong>Adjust Jurisdiction Mileage — {editingTrip.trip_id}</strong>
            <button type="button" className="btn btn-sm btn-light" onClick={() => setEditingTrip(null)}>Close</button>
          </div>
          <form className="card-body" onSubmit={handleSaveSplit}>
            {splitRows.map((row, idx) => (
              <div className="row g-2 mb-2 align-items-center" key={idx}>
                <div className="col-md-4">
                  <input className="form-control" placeholder="State/Province Code (e.g. ON, MI)" value={row.jurisdiction}
                    onChange={(e) => setSplitRows((prev) => prev.map((r, i) => i === idx ? { ...r, jurisdiction: e.target.value.toUpperCase() } : r))} />
                </div>
                <div className="col-md-4">
                  <input type="number" step="0.01" className="form-control" placeholder="Taxable KMs" value={row.taxable_kms}
                    onChange={(e) => setSplitRows((prev) => prev.map((r, i) => i === idx ? { ...r, taxable_kms: e.target.value } : r))} />
                </div>
                <div className="col-md-4">
                  <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setSplitRows((prev) => prev.filter((_, i) => i !== idx))}>Remove</button>
                </div>
              </div>
            ))}
            <div className="mb-3">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSplitRows((prev) => [...prev, { jurisdiction: "", taxable_kms: "0" }])}>
                + Add Jurisdiction
              </button>
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="ifta-audit-reason">Correction Reason (logged in audit trail)</label>
              <input id="ifta-audit-reason" className="form-control" value={splitReason} onChange={(e) => setSplitReason(e.target.value)} placeholder="e.g. Verified PTV odometer crossing at Ambassador Bridge" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingSplit}>{savingSplit ? "Saving..." : "Save Audited Split"}</button>
          </form>
        </div>
      )}

      {/* Fuel Purchases & Audit Trail */}
      <div className="row g-3">
        <div className="col-md-6">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Record Tax-Paid Fuel Purchase</strong>
              <label className="btn btn-sm btn-outline-primary mb-0" style={{ cursor: ocrScanning ? "wait" : "pointer" }}>
                {ocrScanning ? "Scanning Receipt..." : "Scan Fuel Receipt (OCR)"}
                <input type="file" accept="image/*,.pdf" className="d-none" disabled={ocrScanning} onChange={handleScanFuelReceipt} />
              </label>
            </div>
            {ocrReview && (
              <div className={`alert m-2 mb-0 py-2 small ${ocrReview.needs_review ? "alert-warning" : "alert-success"}`} role="status">
                <strong>{ocrReview.needs_review ? "OCR Review Notice:" : "OCR Verified:"}</strong>{" "}
                {ocrReview.converted_from_gallons
                  ? `Converted ${ocrReview.original_volume} US Gal to ${ocrReview.litres} L. `
                  : ""}
                {(ocrReview.warnings || []).join(" ") || "Fields populated from fuel receipt."}
              </div>
            )}
            <form className="card-body row g-2" onSubmit={handleAddFuel}>
              <div className="col-md-6">
                <label className="form-label">Date</label>
                <input type="date" className="form-control" required value={fuelForm.purchase_date} onChange={(e) => setFuelForm((p) => ({ ...p, purchase_date: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <label className="form-label">Jurisdiction (State/Prov)</label>
                <input className="form-control" required maxLength={4} placeholder="ON, QC, MI, TX..." value={fuelForm.jurisdiction} onChange={(e) => setFuelForm((p) => ({ ...p, jurisdiction: e.target.value.toUpperCase() }))} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Truck Unit</label>
                <select className="form-control" value={fuelForm.truck_unit} onChange={(e) => setFuelForm((p) => ({ ...p, truck_unit: e.target.value }))}>
                  <option value="">Select Truck</option>
                  {trucks.map((tr) => <option key={tr.unit} value={tr.unit}>{tr.unit}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Litres (L) *</label>
                <input type="number" step="0.01" className="form-control" required value={fuelForm.litres} onChange={(e) => setFuelForm((p) => ({ ...p, litres: e.target.value }))} />
              </div>
              <div className="col-md-4">
                <label className="form-label">Total Cost ($)</label>
                <input type="number" step="0.01" className="form-control" value={fuelForm.total_cost} onChange={(e) => setFuelForm((p) => ({ ...p, total_cost: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <label className="form-label">Vendor</label>
                <input className="form-control" value={fuelForm.vendor_name} onChange={(e) => setFuelForm((p) => ({ ...p, vendor_name: e.target.value }))} />
              </div>
              <div className="col-md-6">
                <label className="form-label">Invoice / Receipt #</label>
                <input className="form-control" value={fuelForm.invoice_no} onChange={(e) => setFuelForm((p) => ({ ...p, invoice_no: e.target.value }))} />
              </div>
              <div className="col-12 mt-2">
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingFuel}>{savingFuel ? "Recording..." : "Add Fuel Purchase"}</button>
              </div>
            </form>
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead><tr><th>Date</th><th>Jur.</th><th>Truck</th><th>Litres</th><th>Cost</th></tr></thead>
                <tbody>
                  {fuelPurchases.length > 0 ? fuelPurchases.map((f) => (
                    <tr key={f.id}><td>{f.purchase_date}</td><td>{f.jurisdiction}</td><td>{f.truck_unit || "—"}</td><td>{f.litres}</td><td>${f.total_cost}</td></tr>
                  )) : <tr><td colSpan="5" className="text-muted text-center">No recorded fuel purchases in period.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card">
            <div className="card-header"><strong>IFTA Correction Audit Trail</strong></div>
            <div className="table-responsive" style={{ maxHeight: 340 }}>
              <table className="table table-sm mb-0">
                <thead><tr><th>When</th><th>Type</th><th>Trip / Entity</th><th>Jurisdiction</th><th>Reason</th></tr></thead>
                <tbody>
                  {auditLog.length > 0 ? auditLog.map((a) => (
                    <tr key={a.id}><td><small>{a.changed_at}</small></td><td>{a.entity_type}</td><td>{a.entity_id}</td><td>{a.jurisdiction}</td><td><small>{a.reason}</small></td></tr>
                  )) : <tr><td colSpan="5" className="text-muted text-center">No audit entries yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Ifta;
