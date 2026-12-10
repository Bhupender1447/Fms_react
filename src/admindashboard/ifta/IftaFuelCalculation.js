import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { IftaFilterBar, IftaSubNav, LITRES_PER_US_GALLON, loadIftaFilters, toGallons } from "./iftaState";
import "./IftaTable.css";

const EMPTY_FUEL = {
  id: "",
  purchase_date: new Date().toISOString().slice(0, 10),
  truck_unit: "",
  driver_name: "",
  vendor_name: "",
  station_city: "",
  jurisdiction: "ON",
  raw_quantity: "",
  quantity_unit: "L",
  fuel_type: "Diesel",
  total_cost: "",
  ppu: "",
  invoice_no: "",
  tax_paid: true,
  verification_status: "VERIFIED",
  reason: "",
  receiptFile: null,
};

export default function IftaFuelCalculation() {
  const [filters, setFilters] = useState(loadIftaFilters);
  const [trucks, setTrucks] = useState([]);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [jurisdictionTotals, setJurisdictionTotals] = useState([]);
  const [syncInfo, setSyncInfo] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcReport, setCalcReport] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [fuelForm, setFuelForm] = useState(EMPTY_FUEL);
  const [savingRow, setSavingRow] = useState(false);
  const [ocrScanning, setOcrScanning] = useState(false);
  const [statementScanning, setStatementScanning] = useState(false);
  const [statementPreview, setStatementPreview] = useState(null);
  const [statementSelectedRows, setStatementSelectedRows] = useState([]);
  const [importingStatement, setImportingStatement] = useState(false);

  const loadFuelWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}distanceapi/getFuelWorkspace`, {
        params: {
          period_mode: filters.period_mode,
          month: filters.month,
          quarter: filters.quarter,
          year: filters.year,
          from_date: filters.from_date,
          to_date: filters.to_date,
          truck_unit: filters.truck_unit || undefined,
        },
        withCredentials: true,
      });
      if (res.data?.status) {
        const list = res.data.fuel_records || [];
        setTrucks(res.data.trucks || []);
        setRecords(list);
        setSummary(res.data.summary || {});
        setJurisdictionTotals(res.data.jurisdiction_totals || []);
        setSyncInfo(res.data.sync_info || null);
        setSelectedIds(
          list.filter((r) => String(r.verification_status) !== "EXCLUDED" && !r.possible_duplicate).map((r) => r.id)
        );
      } else {
        toast.error(res.data?.message || "Failed to load IFTA fuel records.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error loading IFTA fuel records.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadFuelWorkspace();
  }, [loadFuelWorkspace]);

  const openEditModal = (rec = null) => {
    if (!rec) {
      setFuelForm({ ...EMPTY_FUEL, truck_unit: filters.truck_unit || "" });
    } else {
      setFuelForm({
        id: rec.id,
        purchase_date: rec.purchase_date || "",
        truck_unit: rec.truck_unit || "",
        driver_name: rec.driver_name || "",
        vendor_name: rec.vendor_name || "",
        station_city: rec.station_city || "",
        jurisdiction: rec.jurisdiction || "ON",
        raw_quantity: String(rec.raw_quantity || rec.litres || ""),
        quantity_unit: rec.quantity_unit || "L",
        fuel_type: rec.fuel_type || "Diesel",
        total_cost: String(rec.total_cost || ""),
        ppu: String(rec.ppu || ""),
        invoice_no: rec.invoice_no || "",
        tax_paid: Number(rec.tax_paid ?? 1) === 1,
        verification_status: rec.verification_status || "VERIFIED",
        reason: "",
        receiptFile: null,
      });
    }
    setModalOpen(true);
  };

  const handleSaveFuelRecord = async (e) => {
    e.preventDefault();
    setSavingRow(true);
    try {
      const fd = new FormData();
      Object.entries(fuelForm).forEach(([k, v]) => {
        if (k === "receiptFile") {
          if (v) fd.append("receipt", v);
        } else if (k === "tax_paid") {
          fd.append("tax_paid", v ? "1" : "0");
        } else if (v !== null && v !== undefined) {
          fd.append(k, String(v));
        }
      });
      const res = await axios.post(`${BASE_URL}distanceapi/saveFuelRecord`, fd, { withCredentials: true });
      if (res.data?.status) {
        toast.success(res.data.message || "Fuel record saved.");
        setModalOpen(false);
        await loadFuelWorkspace();
      } else {
        toast.error(res.data?.message || "Could not save fuel record.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving fuel record.");
    } finally {
      setSavingRow(false);
    }
  };

  const handleScanReceiptOcr = async (file) => {
    if (!file || ocrScanning) return;
    setOcrScanning(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await axios.post(`${BASE_URL}ocr/fuel_receipt`, fd, { withCredentials: true });
      const norm = res.data?.normalized;
      if (res.data?.status && norm) {
        setFuelForm((prev) => ({
          ...prev,
          purchase_date: norm.purchase_date || prev.purchase_date,
          jurisdiction: norm.jurisdiction || prev.jurisdiction,
          truck_unit: norm.truck_unit || prev.truck_unit,
          raw_quantity: norm.converted_from_gallons ? norm.original_volume : norm.litres || prev.raw_quantity,
          quantity_unit: norm.converted_from_gallons ? "GAL" : "L",
          ppu: norm.ppu || prev.ppu,
          total_cost: norm.total_cost || prev.total_cost,
          vendor_name: norm.vendor_name || prev.vendor_name,
          invoice_no: norm.invoice_no || prev.invoice_no,
          receiptFile: file,
        }));
        toast.success("Fuel receipt scanned — verify extracted fields and save.");
      } else {
        toast.error(res.data?.error || "Could not extract fuel receipt fields.");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || "Fuel receipt OCR failed.");
    } finally {
      setOcrScanning(false);
    }
  };

  const handleExcludeDuplicate = async (rec) => {
    try {
      await axios.post(
        `${BASE_URL}distanceapi/saveFuelRecord`,
        {
          id: rec.id,
          purchase_date: rec.purchase_date,
          jurisdiction: rec.jurisdiction,
          raw_quantity: rec.raw_quantity || rec.litres,
          quantity_unit: rec.quantity_unit || "L",
          total_cost: rec.total_cost,
          verification_status: "EXCLUDED",
          tax_paid: 0,
          reason: "Marked duplicate/excluded on IFTA Fuel Calculation page",
        },
        { withCredentials: true }
      );
      toast.info(`Marked record #${rec.id} as EXCLUDED.`);
      await loadFuelWorkspace();
    } catch (err) {
      toast.error("Failed to exclude record.");
    }
  };

  const handleCalculateFuel = async () => {
    setCalculating(true);
    try {
      const res = await axios.post(
        `${BASE_URL}distanceapi/calculateFuel`,
        {
          verify_ids: selectedIds,
          from_date: filters.from_date,
          to_date: filters.to_date,
          truck_unit: filters.truck_unit || "",
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        setCalcReport(res.data.report);
        toast.success(res.data.message || "Fuel calculated and Final IFTA Report updated.");
        await loadFuelWorkspace();
      } else {
        toast.error(res.data?.message || "Failed to calculate fuel.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error calculating fuel.");
    } finally {
      setCalculating(false);
    }
  };

  const toggleId = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleScanFuelStatement = async (file) => {
    if (!file || statementScanning) return;
    setStatementScanning(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await axios.post(`${BASE_URL}ocr/fuel_statement`, fd, { withCredentials: true });
      if (res.data?.status && Array.isArray(res.data.transactions)) {
        const txns = res.data.transactions.map((t, i) => ({
          ...t,
          _uid: `${t.source_row_hash || "row"}_${i}`,
        }));
        setStatementPreview({
          statement: res.data.statement || {},
          receipt_url: res.data.receipt_url || "",
          transactions: txns,
        });
        setStatementSelectedRows(
          txns.filter((t) => Boolean(t.include_default) && !t.already_imported).map((t) => t._uid)
        );
        toast.success(res.data.message || `Parsed ${txns.length} statement row(s) sorted by state.`);
      } else {
        toast.error(res.data?.error || "Could not parse fuel statement.");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || "Fuel statement OCR failed.");
    } finally {
      setStatementScanning(false);
    }
  };

  const updateStatementRow = (uid, field, value) => {
    setStatementPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        transactions: prev.transactions.map((t) =>
          t._uid === uid ? { ...t, [field]: field === "jurisdiction" ? String(value).toUpperCase().slice(0, 2) : value } : t
        ),
      };
    });
  };

  const toggleStatementRow = (uid) => {
    setStatementSelectedRows((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const computedStatementSummary = React.useMemo(() => {
    if (!statementPreview?.transactions?.length) return [];
    const map = {};
    statementPreview.transactions
      .filter((t) => statementSelectedRows.includes(t._uid))
      .forEach((t) => {
        const code = String(t.jurisdiction || "ON").toUpperCase();
        if (!map[code]) {
          map[code] = { jurisdiction: code, rows: 0, litres: 0, total_cost: 0 };
        }
        map[code].rows += 1;
        map[code].litres += Number(t.litres || 0);
        map[code].total_cost += Number(t.total_cost || 0);
      });
    return Object.values(map).sort((a, b) => a.jurisdiction.localeCompare(b.jurisdiction));
  }, [statementPreview, statementSelectedRows]);

  const handleExportStatementCsv = () => {
    if (!statementPreview?.transactions?.length) return;
    const rowsToExport = statementPreview.transactions.filter((t) => statementSelectedRows.includes(t._uid));
    const lines = [
      ["State/Prov", "Country", "Date", "Truck #", "Driver", "Vendor / Station", "City", "Fuel Type", "Qty", "Unit", "Litres", "US Gal", "Tax-Paid", "Amount", "Transaction #"].join(","),
      ...rowsToExport.map((t) =>
        [
          t.jurisdiction,
          t.country,
          t.purchase_date,
          `"${String(t.truck_unit || "").replace(/"/g, '""')}"`,
          `"${String(t.driver_name || "").replace(/"/g, '""')}"`,
          `"${String(t.vendor_name || "").replace(/"/g, '""')}"`,
          `"${String(t.station_city || "").replace(/"/g, '""')}"`,
          `"${String(t.fuel_type || "Diesel").replace(/"/g, '""')}"`,
          t.raw_quantity || t.litres || 0,
          t.quantity_unit || "L",
          t.litres || 0,
          t.gallons || toGallons(t.litres || 0),
          t.tax_paid ? "YES" : "NO",
          Number(t.total_cost || 0).toFixed(2),
          `"${String(t.transaction_no || "").replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `IFTA_Fuel_State_Sorted_${statementPreview.statement?.invoice_no || "statement"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportStatementRows = async () => {
    if (!statementPreview || importingStatement) return;
    const chosen = statementPreview.transactions.filter((t) => statementSelectedRows.includes(t._uid));
    if (!chosen.length) {
      toast.warning("Select at least one statement transaction to import.");
      return;
    }
    setImportingStatement(true);
    try {
      const res = await axios.post(
        `${BASE_URL}distanceapi/bulkSaveFuelRecords`,
        {
          receipt_url: statementPreview.receipt_url || "",
          statement_vendor: statementPreview.statement?.vendor_name || "",
          statement_invoice_no: statementPreview.statement?.invoice_no || "",
          from_date: filters.from_date,
          to_date: filters.to_date,
          truck_unit: filters.truck_unit || "",
          transactions: chosen.map((t) => ({
            purchase_date: t.purchase_date,
            truck_unit: t.truck_unit,
            driver_name: t.driver_name,
            vendor_name: t.vendor_name,
            station_city: t.station_city,
            jurisdiction: t.jurisdiction,
            raw_quantity: t.raw_quantity || t.litres,
            quantity_unit: t.quantity_unit || "L",
            fuel_type: t.fuel_type || "Diesel",
            ppu: t.ppu || 0,
            total_cost: t.total_cost || 0,
            invoice_no: t.transaction_no || "",
            tax_paid: Boolean(t.tax_paid),
            verification_status: t.tax_paid ? "VERIFIED" : "EXCLUDED",
            source_row_hash: t.source_row_hash || "",
            note: t.note || "",
          })),
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        toast.success(res.data.message || `Imported ${res.data.imported} fuel rows.`);
        if (res.data.report) setCalcReport(res.data.report);
        setStatementPreview(null);
        setStatementSelectedRows([]);
        await loadFuelWorkspace();
      } else {
        toast.error(res.data?.message || "Failed to import fuel statement.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error importing statement transactions.");
    } finally {
      setImportingStatement(false);
    }
  };

  return (
    <div className="content-wrapper p-3 p-md-4 ifta-container" style={{ minHeight: 540 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="mb-1">IFTA Fuel Calculation &amp; Expense Sync</h2>
          <p className="text-muted mb-0">
            Connected directly to IFM Expenses — review, verify, convert Litres/Gallons, resolve duplicates, upload receipts, and update the Final IFTA Report.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <label className={`btn btn-primary mb-0 ${statementScanning ? "disabled" : ""}`} style={{ cursor: "pointer" }}>
            {statementScanning ? "Scanning Statement..." : "Upload Fuel Statement (PDF / CSV)"}
            <input
              type="file"
              accept=".pdf,.csv,.txt,image/*"
              hidden
              disabled={statementScanning}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleScanFuelStatement(f);
                e.target.value = "";
              }}
            />
          </label>
          <button type="button" className="btn btn-outline-primary" onClick={() => openEditModal(null)}>
            + Add Missing Fuel
          </button>
          <button type="button" className="btn btn-success" onClick={handleCalculateFuel} disabled={calculating || !records.length}>
            {calculating ? "Calculating Fuel..." : "Calculate Fuel & Update IFTA Report"}
          </button>
          <Link to="/ifta/report" className="btn btn-outline-dark">
            View Final IFTA Report →
          </Link>
        </div>
      </div>

      <IftaSubNav />
      <IftaFilterBar
        filters={filters}
        onChange={setFilters}
        trucks={trucks}
        onApply={loadFuelWorkspace}
        loading={loading}
        actionLabel="Sync & Filter Fuel"
      />

      {syncInfo && (syncInfo.imported > 0 || syncInfo.duplicates_flagged > 0) && (
        <div className="alert alert-info py-2 small">
          Synced <strong>{syncInfo.imported}</strong> fuel transaction(s) from IFM Expenses
          {syncInfo.duplicates_flagged > 0 ? ` · Flagged ${syncInfo.duplicates_flagged} potential duplicate(s) for review` : ""}.
        </div>
      )}

      {/* Multi-Page Fuel Statement Importer (Auto-Sorted by State / Province) */}
      {statementPreview && (
        <div className="card border-primary mb-3">
          <div className="card-header bg-primary text-white d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <strong>Statement Parsed &amp; Auto-Sorted by State / Province</strong>
              <div className="small">
                {statementPreview.statement?.vendor_name || "Fuel Vendor"} · Invoice #{statementPreview.statement?.invoice_no || "N/A"} · Date {statementPreview.statement?.statement_date || "—"} ({statementSelectedRows.length}/{statementPreview.transactions.length} selected)
              </div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm btn-light" onClick={handleExportStatementCsv} disabled={!statementSelectedRows.length}>
                Export State-Wise CSV
              </button>
              <button type="button" className="btn btn-sm btn-success fw-semibold" onClick={handleImportStatementRows} disabled={importingStatement || !statementSelectedRows.length}>
                {importingStatement ? "Importing..." : `Import ${statementSelectedRows.length} Selected & Update IFTA`}
              </button>
              <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setStatementPreview(null)}>
                Close
              </button>
            </div>
          </div>

          <div className="card-body">
            {computedStatementSummary.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mb-3">
                {computedStatementSummary.map((st) => (
                  <div key={st.jurisdiction} className="border rounded px-3 py-2 bg-light">
                    <div className="fw-bold">{st.jurisdiction} <span className="text-muted fw-normal">({st.rows} txn)</span></div>
                    <div className="small">{st.litres.toFixed(2)} L · {toGallons(st.litres)} Gal · ${st.total_cost.toFixed(2)}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="table-responsive" style={{ maxHeight: 380, overflowY: "auto" }}>
              <table className="table table-sm table-bordered align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Import</th>
                    <th>State/Prov</th>
                    <th>Date</th>
                    <th>Truck #</th>
                    <th>Driver</th>
                    <th>Vendor &amp; City</th>
                    <th>Fuel Type</th>
                    <th>Qty</th>
                    <th>Amount ($)</th>
                    <th>Tax-Paid</th>
                    <th>Classification / Notice</th>
                  </tr>
                </thead>
                <tbody>
                  {statementPreview.transactions.map((t) => {
                    const checked = statementSelectedRows.includes(t._uid);
                    const rowMuted = t.is_ticket_duplicate || t.already_imported || t.is_non_fuel || t.is_dyed;
                    return (
                      <tr key={t._uid} className={rowMuted && !checked ? "table-secondary text-muted" : ""}>
                        <td>
                          <input type="checkbox" checked={checked} onChange={() => toggleStatementRow(t._uid)} />
                        </td>
                        <td style={{ width: 82 }}>
                          <input
                            className="form-control form-control-sm text-uppercase fw-bold"
                            maxLength={2}
                            value={t.jurisdiction || ""}
                            onChange={(e) => updateStatementRow(t._uid, "jurisdiction", e.target.value)}
                          />
                        </td>
                        <td>{t.purchase_date}</td>
                        <td style={{ width: 105 }}>
                          <input
                            className="form-control form-control-sm"
                            value={t.truck_unit || ""}
                            onChange={(e) => updateStatementRow(t._uid, "truck_unit", e.target.value)}
                          />
                        </td>
                        <td>{t.driver_name || "—"}</td>
                        <td>
                          <div>{t.vendor_name || "—"}</div>
                          <div className="small text-muted">{t.station_city || ""}</div>
                        </td>
                        <td>{t.fuel_type}</td>
                        <td>
                          <div>{t.raw_quantity || t.litres} {t.quantity_unit || "L"}</div>
                          <div className="small text-muted">{t.litres} L / {t.gallons || toGallons(t.litres)} Gal</div>
                        </td>
                        <td>${Number(t.total_cost || 0).toFixed(2)}</td>
                        <td className="text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(t.tax_paid)}
                            onChange={(e) => updateStatementRow(t._uid, "tax_paid", e.target.checked)}
                          />
                        </td>
                        <td>
                          {t.already_imported ? (
                            <span className="badge bg-secondary">Already Imported</span>
                          ) : t.is_ticket_duplicate ? (
                            <span className="badge bg-danger">Ticket Duplicate</span>
                          ) : t.is_non_fuel ? (
                            <span className="badge bg-warning text-dark">Non-Fuel Charge</span>
                          ) : t.is_dyed ? (
                            <span className="badge bg-info text-dark">Dyed / Off-Road</span>
                          ) : (
                            <span className="badge bg-success">IFTA Fuel</span>
                          )}
                          {t.note && <div className="small text-muted">{t.note}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Fuel KPI Strip */}
      <div className="row g-3 mb-3">
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Total Fuel Purchased</div>
            <div className="fs-5 fw-bold">{Number(summary.total_litres || 0).toLocaleString()} L / {Number(summary.total_gallons || 0).toLocaleString()} Gal</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Tax-Paid Fuel Eligible</div>
            <div className="fs-5 fw-bold text-success">{Number(summary.tax_paid_litres || 0).toLocaleString()} L / {Number(summary.tax_paid_gallons || 0).toLocaleString()} Gal</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Total Fuel Spend</div>
            <div className="fs-5 fw-bold">$ {Number(summary.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Selected to Verify</div>
            <div className="fs-5 fw-bold">{selectedIds.length} / {records.length} txns</div>
          </div></div>
        </div>
      </div>

      {/* Jurisdiction Fuel Summary */}
      <div className="card mb-3">
        <div className="card-header"><strong>Fuel Purchased by State / Province</strong></div>
        <div className="table-responsive">
          <table className="table table-sm table-bordered mb-0 text-center">
            <thead className="table-light">
              <tr><th>State / Province</th><th>Country</th><th>Total Litres (L)</th><th>Total Gallons (US Gal)</th><th>Tax-Paid (L)</th><th>Total Spend ($)</th></tr>
            </thead>
            <tbody>
              {jurisdictionTotals.length ? jurisdictionTotals.map((j) => (
                <tr key={j.jurisdiction}>
                  <td className="fw-semibold">{j.name} ({j.jurisdiction})</td>
                  <td>{j.country}</td>
                  <td>{j.litres}</td>
                  <td>{j.gallons}</td>
                  <td className="text-success fw-semibold">{j.tax_paid_litres}</td>
                  <td>$ {Number(j.total_cost || 0).toFixed(2)}</td>
                </tr>
              )) : <tr><td colSpan="6" className="text-muted py-3">No fuel purchases in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fuel Records Table */}
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong>Fuel Transactions ({records.length})</strong>
          <label className="small mb-0 d-flex align-items-center gap-1">
            <input
              type="checkbox"
              checked={records.length > 0 && selectedIds.length === records.filter((r) => r.verification_status !== "EXCLUDED").length}
              onChange={(e) =>
                setSelectedIds(e.target.checked ? records.filter((r) => r.verification_status !== "EXCLUDED").map((r) => r.id) : [])
              }
            />
            <span>Select All Active</span>
          </label>
        </div>
        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Verify</th>
                <th>Date</th>
                <th>Truck #</th>
                <th>Driver</th>
                <th>Station &amp; City</th>
                <th>State/Prov</th>
                <th>Qty (Entered / Conv)</th>
                <th>Fuel Type</th>
                <th>Amount ($)</th>
                <th>Receipt</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const isDup = Boolean(r.possible_duplicate);
                const status = String(r.verification_status || "UNVERIFIED");
                const receiptSrc = r.receipt_url
                  ? (String(r.receipt_url).startsWith("http") ? r.receipt_url : `${BASE_URL}${String(r.receipt_url).replace(/^\/+/, "")}`)
                  : "";
                return (
                  <tr key={r.id} className={status === "EXCLUDED" ? "table-secondary text-muted" : isDup ? "table-warning" : ""}>
                    <td>
                      <input
                        type="checkbox"
                        disabled={status === "EXCLUDED"}
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggleId(r.id)}
                      />
                    </td>
                    <td>{r.purchase_date}</td>
                    <td><strong>{r.truck_unit || "—"}</strong></td>
                    <td>{r.driver_name || "—"}</td>
                    <td>
                      <div>{r.vendor_name || "—"}</div>
                      {r.station_city && <div className="small text-muted">{r.station_city}</div>}
                    </td>
                    <td><span className="badge bg-dark">{r.jurisdiction}</span></td>
                    <td>
                      <div>{r.raw_quantity || r.litres} {r.quantity_unit || "L"}</div>
                      <div className="small text-muted">{r.litres} L / {r.gallons || toGallons(r.litres)} Gal</div>
                    </td>
                    <td>{r.fuel_type || "Diesel"}</td>
                    <td>${Number(r.total_cost || 0).toFixed(2)} {Number(r.tax_paid ?? 1) === 1 ? <span className="badge bg-info text-dark">Tax-Paid</span> : <span className="badge bg-secondary">Non-Tax</span>}</td>
                    <td>
                      {receiptSrc ? (
                        <a href={receiptSrc} target="_blank" rel="noreferrer" className="btn btn-xs btn-outline-primary">View</a>
                      ) : (
                        <span className="small text-muted">None</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${status === "VERIFIED" ? "bg-success" : status === "EXCLUDED" ? "bg-secondary" : isDup ? "bg-danger" : "bg-warning text-dark"}`}>
                        {status}
                      </span>
                      {isDup && <div className="small text-danger fw-semibold">Possible Duplicate</div>}
                    </td>
                    <td>
                      <div className="d-flex gap-1">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => openEditModal(r)}>Edit</button>
                        {status !== "EXCLUDED" && (
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleExcludeDuplicate(r)}>Exclude</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!records.length && (
                <tr><td colSpan="12" className="text-center text-muted py-4">No fuel records found for this truck/period.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {calcReport && (
        <div className="alert alert-success mt-3 d-flex justify-content-between align-items-center">
          <span>
            Final IFTA Report updated: <strong>{calcReport.summary?.total_fuel_litres} L</strong> ({calcReport.summary?.total_fuel_gallons} Gal) tax-paid fuel · Net Tax: <strong>$ {Number(calcReport.summary?.net_tax_due || 0).toFixed(2)}</strong>
          </span>
          <Link to="/ifta/report" className="btn btn-sm btn-dark">Open Final Report →</Link>
        </div>
      )}

      {/* Add / Edit Fuel Modal */}
      {modalOpen && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1050 }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">{fuelForm.id ? `Edit Fuel Transaction #${fuelForm.id}` : "Add Missing Fuel Transaction"}</h5>
                <button type="button" className="btn-close" onClick={() => setModalOpen(false)} />
              </div>
              <form onSubmit={handleSaveFuelRecord}>
                <div className="modal-body">
                  <div className="mb-3 p-2 bg-light border rounded d-flex justify-content-between align-items-center">
                    <span className="small fw-semibold">Optional Receipt OCR Auto-Fill &amp; Upload:</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      disabled={ocrScanning}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleScanReceiptOcr(f);
                      }}
                    />
                  </div>

                  <div className="row g-2">
                    <div className="col-md-4">
                      <label className="form-label small">Transaction Date *</label>
                      <input type="date" className="form-control form-control-sm" required value={fuelForm.purchase_date} onChange={(e) => setFuelForm((p) => ({ ...p, purchase_date: e.target.value }))} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Truck #</label>
                      <select className="form-select form-select-sm" value={fuelForm.truck_unit} onChange={(e) => setFuelForm((p) => ({ ...p, truck_unit: e.target.value }))}>
                        <option value="">Select Truck</option>
                        {trucks.map((tr) => <option key={tr.unit} value={tr.unit}>{tr.unit}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Driver Name</label>
                      <input className="form-control form-control-sm" value={fuelForm.driver_name} onChange={(e) => setFuelForm((p) => ({ ...p, driver_name: e.target.value }))} />
                    </div>
                    <div className="col-md-5">
                      <label className="form-label small">Fuel Station / Vendor</label>
                      <input className="form-control form-control-sm" value={fuelForm.vendor_name} onChange={(e) => setFuelForm((p) => ({ ...p, vendor_name: e.target.value }))} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">City / Location</label>
                      <input className="form-control form-control-sm" value={fuelForm.station_city} onChange={(e) => setFuelForm((p) => ({ ...p, station_city: e.target.value }))} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">State / Province *</label>
                      <input className="form-control form-control-sm" required maxLength={2} placeholder="ON, MI, TX" value={fuelForm.jurisdiction} onChange={(e) => setFuelForm((p) => ({ ...p, jurisdiction: e.target.value.toUpperCase() }))} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Quantity *</label>
                      <input type="number" step="0.01" className="form-control form-control-sm" required value={fuelForm.raw_quantity} onChange={(e) => setFuelForm((p) => ({ ...p, raw_quantity: e.target.value }))} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label small">Unit</label>
                      <select className="form-select form-select-sm" value={fuelForm.quantity_unit} onChange={(e) => setFuelForm((p) => ({ ...p, quantity_unit: e.target.value }))}>
                        <option value="L">Litres (L)</option>
                        <option value="GAL">Gallons (Gal)</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Fuel Type</label>
                      <select className="form-select form-select-sm" value={fuelForm.fuel_type} onChange={(e) => setFuelForm((p) => ({ ...p, fuel_type: e.target.value }))}>
                        <option value="Diesel">Diesel / ULSD</option>
                        <option value="DEF">DEF</option>
                        <option value="Gasoline">Gasoline</option>
                        <option value="LNG">LNG / CNG</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Total Amount ($) *</label>
                      <input type="number" step="0.01" className="form-control form-control-sm" required value={fuelForm.total_cost} onChange={(e) => setFuelForm((p) => ({ ...p, total_cost: e.target.value }))} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Invoice / Receipt #</label>
                      <input className="form-control form-control-sm" value={fuelForm.invoice_no} onChange={(e) => setFuelForm((p) => ({ ...p, invoice_no: e.target.value }))} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Verification Status</label>
                      <select className="form-select form-select-sm" value={fuelForm.verification_status} onChange={(e) => setFuelForm((p) => ({ ...p, verification_status: e.target.value }))}>
                        <option value="VERIFIED">Verified</option>
                        <option value="UNVERIFIED">Unverified</option>
                        <option value="EXCLUDED">Excluded (Duplicate / Non-IFTA)</option>
                      </select>
                    </div>
                    <div className="col-md-4 d-flex align-items-end pb-1">
                      <label className="mb-0 d-flex align-items-center gap-2 small fw-semibold">
                        <input type="checkbox" checked={fuelForm.tax_paid} onChange={(e) => setFuelForm((p) => ({ ...p, tax_paid: e.target.checked }))} />
                        <span>Tax-Paid Fuel Purchase</span>
                      </label>
                    </div>
                    {fuelForm.raw_quantity && (
                      <div className="col-12 small text-muted">
                        Converted Total:{" "}
                        <strong>
                          {fuelForm.quantity_unit === "GAL"
                            ? `${(Number(fuelForm.raw_quantity) * LITRES_PER_US_GALLON).toFixed(2)} L`
                            : `${toGallons(fuelForm.raw_quantity)} US Gal`}
                        </strong>
                      </div>
                    )}
                    <div className="col-12">
                      <label className="form-label small">Audit / Edit Reason</label>
                      <input className="form-control form-control-sm" placeholder="Reason for manual edit or jurisdiction correction" value={fuelForm.reason} onChange={(e) => setFuelForm((p) => ({ ...p, reason: e.target.value }))} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={savingRow}>{savingRow ? "Saving..." : "Save & Verify Fuel"}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
