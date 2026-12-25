import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ensurePdfBrandAssets,
  renderBrandedPdfHeader,
  applyBrandedWatermarkAndFooter,
} from "../../utils/pdfBranding";
import { BASE_URL } from "../../config";
import { IftaFilterBar, IftaSubNav, loadIftaFilters } from "./iftaState";
import "./IftaTable.css";

export default function IftaFinalReport() {
  const [filters, setFilters] = useState(loadIftaFilters);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("jurisdiction");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}distanceapi/getDistances`, {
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
        setReport(res.data);
      } else {
        setError(res.data?.message || "Could not load Final IFTA Report.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Error loading Final IFTA Report.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const summary = report?.summary || {};
  const stateRows = report?.state_summary || [];
  const truckRows = report?.truck_summary || [];
  const monthlyRows = report?.monthly_summary || [];
  const auditLog = report?.audit_log || [];
  const warnings = report?.review_warnings || [];

  const handleExportPdf = async () => {
    const assets = await ensurePdfBrandAssets();
    const doc = new jsPDF({ orientation: "landscape" });
    renderBrandedPdfHeader(doc, assets, {
      title: `Final IFTA Tax Report — ${report?.company_name || "IFM Carrier"}`,
      subtitle: `Period: ${filters.from_date || "All"} to ${filters.to_date || "All"} | Truck: ${filters.truck_unit || "All Fleet"} | Miles: ${summary.total_miles || 0} mi | Fuel: ${summary.total_fuel_litres || 0} L | Net Tax: $${Number(summary.net_tax_due || 0).toFixed(2)}`,
    });

    autoTable(doc, {
      startY: 28,
      margin: { bottom: 16 },
      head: [["Jurisdiction", "Country", "Taxable Miles", "Taxable KMs", "Taxable Fuel (L)", "Tax-Paid Fuel (L)", "Net Taxable (L)", "Tax Rate", "Net Tax Due / Credit"]],
      body: stateRows.map((s) => [
        `${s.StCntryName} (${s.State})`,
        s.Country,
        s.DistanceMiles,
        s.TaxableKms,
        s.TaxableLitres,
        s.Volume,
        s.NetTaxableLitres,
        s.FuelRate,
        `$${Number(s.TaxDueCredit || 0).toFixed(2)}`,
      ]),
      styles: { fontSize: 8 },
    });

    if (truckRows.length) {
      autoTable(doc, {
        margin: { bottom: 16 },
        head: [["Truck Unit", "Trips", "Loaded (km)", "Empty (km)", "Total Miles", "Fuel (L)", "Fuel (Gal)", "MPG", "km/L", "Est. Tax Due"]],
        body: truckRows.map((t) => [
          t.truck_unit,
          t.trip_count,
          t.loaded_kms,
          t.empty_kms,
          t.total_miles,
          t.fuel_litres,
          t.fuel_gallons,
          t.mpg,
          t.km_per_l,
          `$${Number(t.net_tax_due || 0).toFixed(2)}`,
        ]),
        styles: { fontSize: 8 },
      });
    }

    applyBrandedWatermarkAndFooter(doc, assets);
    doc.save(`IFTA_Final_Report_${filters.from_date || "all"}_${filters.to_date || "all"}.pdf`);
    toast.success("Downloaded IFTA Final Report PDF.");
  };

  const queryParams = `period_mode=${encodeURIComponent(filters.period_mode)}&month=${encodeURIComponent(filters.month)}&quarter=${encodeURIComponent(filters.quarter)}&year=${encodeURIComponent(filters.year)}&from_date=${encodeURIComponent(filters.from_date)}&to_date=${encodeURIComponent(filters.to_date)}&truck_unit=${encodeURIComponent(filters.truck_unit || "")}`;

  return (
    <div className="content-wrapper p-3 p-md-4 ifta-container" style={{ minHeight: 540 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="mb-1">Final IFTA Report (Truck-Wise &amp; Fleet-Wide)</h2>
          <p className="text-muted mb-0">
            Carrier: <strong>{report?.company_name || "Loading..."}</strong> · Combines verified Mileage Calculation &amp; Fuel Calculation automatically.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleExportPdf} disabled={!stateRows.length}>
            <i className="fa fa-file-pdf-o me-1" /> Export PDF
          </button>
          <a href={`${BASE_URL}distanceapi/exportExcel?${queryParams}`} className="btn btn-success btn-sm">
            <i className="fa fa-file-excel-o me-1" /> Export Excel
          </a>
          <a href={`${BASE_URL}distanceapi/exportCsv?${queryParams}`} className="btn btn-outline-secondary btn-sm">
            Export CSV
          </a>
        </div>
      </div>

      <IftaSubNav />
      <IftaFilterBar
        filters={filters}
        onChange={setFilters}
        trucks={report?.trucks || []}
        onApply={loadReport}
        loading={loading}
        actionLabel="Generate Final Report"
      />

      {error && <div className="alert alert-danger">{error}</div>}
      {(warnings.length > 0 || Number(summary.reconciliation_unresolved || 0) > 0) && (
        <div className="alert alert-warning py-2 small d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <strong>Reconciliation &amp; Review Notices ({summary.reconciliation_unresolved || warnings.length}):</strong>{" "}
            {warnings.slice(0, 4).join(" · ")}
          </div>
          <Link to="/ifta/validation" className="btn btn-sm btn-warning">
            Review &amp; Reconcile Discrepancies
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="row g-3 mb-3">
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Total Taxable Distance</div>
            <div className="fs-5 fw-bold">{Number(summary.total_miles || 0).toLocaleString()} mi</div>
            <div className="small text-muted">{Number(summary.total_kms || 0).toLocaleString()} km ({summary.loaded_kms || 0} loaded / {summary.empty_kms || 0} empty)</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Total Tax-Paid Fuel Purchased</div>
            <div className="fs-5 fw-bold">{Number(summary.total_fuel_litres || 0).toLocaleString()} L</div>
            <div className="small text-muted">{Number(summary.total_fuel_gallons || 0).toLocaleString()} US Gal · ${Number(summary.total_fuel_cost || 0).toFixed(2)}</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className="card"><div className="card-body">
            <div className="text-muted small">Average Fuel Economy</div>
            <div className="fs-5 fw-bold">{summary.avg_mpg || "6.12"} MPG</div>
            <div className="small text-muted">{summary.avg_km_per_l || "2.60"} km/L {summary.avg_km_per_l_is_default ? "(Default)" : "(Calculated)"}</div>
          </div></div>
        </div>
        <div className="col-md-3">
          <div className={`card ${Number(summary.net_tax_due || 0) <= 0 ? "border-success" : "border-primary"}`}><div className="card-body">
            <div className="text-muted small">Net Tax Payable / (Credit)</div>
            <div className={`fs-5 fw-bold ${Number(summary.net_tax_due || 0) < 0 ? "text-success" : "text-primary"}`}>
              $ {Number(summary.net_tax_due || 0).toFixed(2)}
            </div>
            <div className="small text-muted">{Number(summary.net_tax_due || 0) < 0 ? "Net Tax Credit" : "Net Tax Payable"}</div>
          </div></div>
        </div>
      </div>

      {/* Report View Tabs */}
      <ul className="nav nav-tabs mb-3">
        {[
          { id: "jurisdiction", label: `Jurisdiction Tax Summary (${stateRows.length})` },
          { id: "trucks", label: `Truck-Wise Report (${truckRows.length})` },
          { id: "monthly", label: `Monthly / Period Breakdown (${monthlyRows.length})` },
          { id: "audit", label: `Audit History (${auditLog.length})` },
        ].map((t) => (
          <li className="nav-item" key={t.id}>
            <button type="button" className={`nav-link ${activeTab === t.id ? "active fw-bold" : ""}`} onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {activeTab === "jurisdiction" && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-bordered table-hover text-center mb-0 ifta-table">
              <thead>
                <tr>
                  <th>Jurisdiction</th>
                  <th>Country</th>
                  <th>Taxable Miles</th>
                  <th>Taxable KMs</th>
                  <th>Taxable Fuel (L / Gal)</th>
                  <th>Tax-Paid Fuel (L / Gal)</th>
                  <th>Net Taxable (L)</th>
                  <th>Quarterly Tax Rate</th>
                  <th>Net Tax Payable / (Credit)</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {stateRows.length ? stateRows.map((s) => (
                  <tr key={s.State}>
                    <td className="fw-semibold">{s.StCntryName} ({s.State})</td>
                    <td>{s.Country}</td>
                    <td>{s.DistanceMiles}</td>
                    <td>{s.TaxableKms}</td>
                    <td>{s.TaxableLitres} L / {s.TaxableGallons} Gal</td>
                    <td>{s.Volume} L / {s.VolumeGallons} Gal</td>
                    <td>{s.NetTaxableLitres}</td>
                    <td>{s.FuelRate}</td>
                    <td className={`fw-bold ${Number(s.TaxDueCredit) < 0 ? "text-success" : ""}`}>$ {Number(s.TaxDueCredit).toFixed(2)}</td>
                    <td><small>{(s.Sources || []).join(", ")}</small></td>
                  </tr>
                )) : <tr><td colSpan="10" className="text-muted py-4">No IFTA jurisdiction records in selected period.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "trucks" && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-bordered table-striped text-center mb-0">
              <thead className="table-light">
                <tr><th>Truck Unit</th><th>Trips</th><th>Loaded (km)</th><th>Empty (km)</th><th>Total Miles</th><th>Total KMs</th><th>Fuel (L)</th><th>Fuel (Gal)</th><th>Economy (MPG / km/L)</th><th>Est. Tax Due</th></tr>
              </thead>
              <tbody>
                {truckRows.length ? truckRows.map((t) => (
                  <tr key={t.truck_unit}>
                    <td className="fw-bold">{t.truck_unit}</td>
                    <td>{t.trip_count}</td>
                    <td>{t.loaded_kms}</td>
                    <td>{t.empty_kms}</td>
                    <td>{t.total_miles}</td>
                    <td>{t.total_kms}</td>
                    <td>{t.fuel_litres}</td>
                    <td>{t.fuel_gallons}</td>
                    <td>{t.mpg} MPG / {t.km_per_l} km/L</td>
                    <td className="fw-bold">$ {Number(t.net_tax_due || 0).toFixed(2)}</td>
                  </tr>
                )) : <tr><td colSpan="10" className="text-muted py-4">No truck-level IFTA activity in selected period.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "monthly" && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-bordered text-center mb-0">
              <thead className="table-light">
                <tr><th>Month</th><th>Trips</th><th>Total Miles</th><th>Total KMs</th><th>Fuel Purchased (L)</th><th>Fuel Purchased (Gal)</th><th>Fuel Cost ($)</th></tr>
              </thead>
              <tbody>
                {monthlyRows.length ? monthlyRows.map((m) => (
                  <tr key={m.month}>
                    <td className="fw-bold">{m.month}</td>
                    <td>{m.trip_count}</td>
                    <td>{m.miles}</td>
                    <td>{m.kms}</td>
                    <td>{m.fuel_litres}</td>
                    <td>{m.fuel_gallons}</td>
                    <td>$ {Number(m.fuel_cost || 0).toFixed(2)}</td>
                  </tr>
                )) : <tr><td colSpan="7" className="text-muted py-4">No monthly breakdown records in period.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "audit" && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-sm table-striped mb-0">
              <thead className="table-light"><tr><th>When</th><th>Event Type</th><th>Entity / Trip</th><th>Jurisdiction</th><th>Reason / Note</th></tr></thead>
              <tbody>
                {auditLog.length ? auditLog.map((a) => (
                  <tr key={a.id}><td><small>{a.changed_at}</small></td><td>{a.entity_type}</td><td>{a.entity_id}</td><td>{a.jurisdiction}</td><td>{a.reason}</td></tr>
                )) : <tr><td colSpan="5" className="text-muted text-center py-4">No IFTA modifications logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
