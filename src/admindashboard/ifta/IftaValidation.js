import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import {
  IftaFilterBar,
  IftaSubNav,
  computeRangeFromFilters,
  loadIftaFilters,
  saveIftaFilters,
} from "./iftaState";

export default function IftaValidation() {
  const [filters, setFilters] = useState(() => loadIftaFilters());
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("findings");
  const [statusFilter, setStatusFilter] = useState("UNRESOLVED");
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [fuelCorrections, setFuelCorrections] = useState({});
  const [busyKey, setBusyKey] = useState("");

  const loadWorkspace = useCallback(async (overrideFilters) => {
    const f = overrideFilters || filters;
    saveIftaFilters(f);
    setLoading(true);
    setError("");
    try {
      const [fromD, toD] = computeRangeFromFilters(f);
      const res = await axios.get(`${BASE_URL}distanceapi/validationWorkspace`, {
        params: {
          period_mode: f.period_mode,
          month: f.month,
          quarter: f.quarter,
          year: f.year,
          from_date: fromD || f.from_date,
          to_date: toD || f.to_date,
          truck_unit: f.truck_unit || "",
        },
        withCredentials: true,
      });
      if (res.data?.status === false) {
        setError(res.data?.message || "Failed to load IFTA reconciliation data.");
      } else {
        setWorkspace(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load IFTA validation and reconciliation data.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reconciliation = useMemo(() => workspace?.reconciliation || {}, [workspace]);
  const recSummary = reconciliation.summary || {};
  const findings = useMemo(() => reconciliation.findings || [], [reconciliation]);
  const truckMatrix = reconciliation.truck_reconciliation || [];
  const jurMatrix = reconciliation.jurisdiction_reconciliation || [];
  const fuelRows = workspace?.fuel_purchases || [];
  const trucks = workspace?.trucks || [];

  const filteredFindings = useMemo(() => {
    return findings.filter((f) => {
      if (statusFilter === "UNRESOLVED") return !f.resolved;
      if (statusFilter === "RESOLVED") return f.resolved;
      if (statusFilter === "ERROR") return f.severity === "ERROR";
      return true;
    });
  }, [findings, statusFilter]);

  const applyQ2_2018Preset = () => {
    const next = {
      ...filters,
      period_mode: "quarter",
      quarter: "Q2",
      year: "2018",
      from_date: "2018-04-01",
      to_date: "2018-06-30",
    };
    setFilters(next);
    loadWorkspace(next);
  };

  const handleResolveAction = async (finding, action = "RESOLVE") => {
    setBusyKey(finding.finding_key);
    try {
      const edit = fuelCorrections[finding.finding_key] || {};
      const payload = {
        finding_key: finding.finding_key,
        action,
        note: resolutionNotes[finding.finding_key] || (action === "REOPEN" ? "Reopened for further review" : "Verified by dispatcher"),
      };
      if (action === "UPDATE_FUEL" && finding.entity_type === "fuel") {
        payload.fuel_id = finding.entity_id;
        if (edit.truck_unit !== undefined) payload.truck_unit = edit.truck_unit;
        if (edit.jurisdiction !== undefined) payload.jurisdiction = edit.jurisdiction;
        if (edit.verification_status !== undefined) payload.verification_status = edit.verification_status;
      }

      const res = await axios.post(`${BASE_URL}distanceapi/resolveDiscrepancy`, payload, {
        withCredentials: true,
      });
      if (res.data?.status) {
        toast.success(res.data.message || "Reconciliation updated.");
        await loadWorkspace();
      } else {
        toast.error(res.data?.message || "Failed to update discrepancy.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save reconciliation decision.");
    } finally {
      setBusyKey("");
    }
  };

  const findFuelRow = (id) => fuelRows.find((r) => String(r.id) === String(id));

  return (
    <div className="content-wrapper p-3 p-md-4 ifta-container" style={{ minHeight: 560 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="mb-1">IFTA Validation &amp; Reconciliation Dashboard</h2>
          <p className="text-muted mb-0">
            Carrier: <strong>{workspace?.company_name || "Loading..."}</strong> · Audits truck IDs, fuel-vs-mileage jurisdiction coverage, duplicates, MPG outliers, and unit conversions before filing.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={applyQ2_2018Preset}>
            Load Q2 2018 (Apr–Jun) Test Window
          </button>
          <Link to="/ifta/report" className="btn btn-primary btn-sm">
            Open Final IFTA Report
          </Link>
        </div>
      </div>

      <IftaSubNav />
      <IftaFilterBar
        filters={filters}
        onChange={setFilters}
        trucks={trucks}
        onApply={() => loadWorkspace()}
        loading={loading}
        actionLabel="Run Reconciliation"
      />

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="alert alert-info py-2 small">
        <strong>Audit Guarantee:</strong> Discrepancies between fuel receipts and trip mileage are flagged here for dispatcher review. IFM never auto-fabricates mileage, never auto-deletes receipts, and never reassigns fuel to other trucks automatically.
      </div>

      {/* KPI Row */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="card border-danger">
            <div className="card-body py-2">
              <div className="text-muted small">Critical Errors</div>
              <div className="fs-4 fw-bold text-danger">{recSummary.errors || 0}</div>
              <div className="small text-muted">Fuel w/o mileage, missing truck, dup mileage</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="card border-warning">
            <div className="card-body py-2">
              <div className="text-muted small">Warnings</div>
              <div className="fs-4 fw-bold text-warning">{recSummary.warnings || 0}</div>
              <div className="small text-muted">Duplicate receipts, MPG outliers, est. splits</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-2">
          <div className="card">
            <div className="card-body py-2">
              <div className="text-muted small">Unresolved</div>
              <div className="fs-4 fw-bold">{recSummary.unresolved || 0}</div>
              <div className="small text-muted">Open for action</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-2">
          <div className="card">
            <div className="card-body py-2">
              <div className="text-muted small">Resolved</div>
              <div className="fs-4 fw-bold text-success">{recSummary.resolved || 0}</div>
              <div className="small text-muted">Reviewed / fixed</div>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-2">
          <div className={`card ${recSummary.ready_for_filing ? "border-success bg-success bg-opacity-10" : "border-warning"}`}>
            <div className="card-body py-2">
              <div className="text-muted small">Filing Status</div>
              <div className={`fs-6 fw-bold ${recSummary.ready_for_filing ? "text-success" : "text-warning"}`}>
                {recSummary.ready_for_filing ? "READY TO FILE" : "REVIEW REQUIRED"}
              </div>
              <div className="small text-muted">{recSummary.total || 0} total check(s)</div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === "findings" ? "active" : ""}`} onClick={() => setActiveTab("findings")}>
            Discrepancies &amp; Warnings ({findings.length})
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === "trucks" ? "active" : ""}`} onClick={() => setActiveTab("trucks")}>
            Truck Fuel vs Mileage ({truckMatrix.length})
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === "jurisdictions" ? "active" : ""}`} onClick={() => setActiveTab("jurisdictions")}>
            Jurisdiction Coverage ({jurMatrix.length})
          </button>
        </li>
      </ul>

      {activeTab === "findings" && (
        <div className="card">
          <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
            <strong>Discrepancy Review Queue</strong>
            <div className="btn-group btn-group-sm">
              {[
                { key: "UNRESOLVED", label: `Unresolved (${recSummary.unresolved || 0})` },
                { key: "ERROR", label: `Errors (${recSummary.errors || 0})` },
                { key: "RESOLVED", label: `Resolved (${recSummary.resolved || 0})` },
                { key: "ALL", label: `All (${findings.length})` },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`btn ${statusFilter === opt.key ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => setStatusFilter(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="card-body">
            {loading ? (
              <p className="text-muted mb-0">Analyzing mileage and fuel purchases...</p>
            ) : filteredFindings.length === 0 ? (
              <div className="alert alert-success mb-0">
                No discrepancies matching this filter for the selected reporting period.
              </div>
            ) : (
              <div className="d-grid gap-3">
                {filteredFindings.map((f) => {
                  const fuelItem = f.entity_type === "fuel" ? findFuelRow(f.entity_id) : null;
                  const draft = fuelCorrections[f.finding_key] || {};
                  const busy = busyKey === f.finding_key;
                  return (
                    <div
                      key={f.finding_key}
                      className={`border rounded p-3 ${f.resolved ? "bg-light border-success" : f.severity === "ERROR" ? "border-danger bg-danger bg-opacity-10" : "border-warning bg-warning bg-opacity-10"}`}
                    >
                      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                        <div>
                          <span className={`badge me-2 ${f.resolved ? "bg-success" : f.severity === "ERROR" ? "bg-danger" : f.severity === "WARNING" ? "bg-warning text-dark" : "bg-info"}`}>
                            {f.resolved ? "RESOLVED" : f.severity}
                          </span>
                          <span className="badge bg-secondary me-2">{f.category}</span>
                          {f.quarter && <span className="badge bg-dark me-2">{f.quarter}</span>}
                          {f.truck_unit && <span className="badge bg-outline-dark border text-dark me-2">Truck: {f.truck_unit}</span>}
                          {f.jurisdiction && <span className="badge bg-outline-dark border text-dark">Jur: {f.jurisdiction}</span>}
                          <h5 className="mt-2 mb-1 h6 fw-bold">{f.title}</h5>
                          <p className="mb-1 small">{f.detail}</p>
                          <div className="small text-muted">
                            <strong>Recommended Action:</strong> {f.suggested_action}
                          </div>
                        </div>

                        <div className="d-flex flex-wrap gap-2">
                          <Link
                            to={f.entity_type === "fuel" ? "/ifta/fuel" : "/ifta/mileage"}
                            className="btn btn-outline-secondary btn-sm"
                          >
                            Inspect in {f.entity_type === "fuel" ? "Fuel Calc" : "Mileage Calc"}
                          </Link>
                        </div>
                      </div>

                      {fuelItem && !f.resolved && (
                        <div className="row g-2 mt-2 pt-2 border-top align-items-end">
                          <div className="col-md-3">
                            <label className="form-label small mb-1">Assign Correct Truck</label>
                            <select
                              className="form-select form-select-sm"
                              value={draft.truck_unit ?? fuelItem.truck_unit ?? ""}
                              onChange={(e) =>
                                setFuelCorrections((prev) => ({
                                  ...prev,
                                  [f.finding_key]: { ...draft, truck_unit: e.target.value },
                                }))
                              }
                            >
                              <option value="">-- Select Truck --</option>
                              {trucks.map((t) => (
                                <option key={t.unit || t.id} value={t.unit || t.id}>
                                  {t.unit || `#${t.id}`}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="col-md-2">
                            <label className="form-label small mb-1">Jurisdiction</label>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              value={draft.jurisdiction ?? fuelItem.jurisdiction ?? ""}
                              onChange={(e) =>
                                setFuelCorrections((prev) => ({
                                  ...prev,
                                  [f.finding_key]: { ...draft, jurisdiction: e.target.value.toUpperCase() },
                                }))
                              }
                              maxLength={4}
                            />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label small mb-1">Verification Action</label>
                            <select
                              className="form-select form-select-sm"
                              value={draft.verification_status ?? fuelItem.verification_status ?? "UNVERIFIED"}
                              onChange={(e) =>
                                setFuelCorrections((prev) => ({
                                  ...prev,
                                  [f.finding_key]: { ...draft, verification_status: e.target.value },
                                }))
                              }
                            >
                              <option value="VERIFIED">VERIFIED</option>
                              <option value="UNVERIFIED">UNVERIFIED</option>
                              <option value="EXCLUDED">EXCLUDED (Duplicate/Invalid)</option>
                            </select>
                          </div>
                          <div className="col-md-4 d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => handleResolveAction(f, "UPDATE_FUEL")}
                            >
                              {busy ? "Saving..." : "Apply Fix & Resolve"}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="d-flex flex-wrap gap-2 mt-2 pt-2 border-top align-items-center">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          style={{ maxWidth: 380 }}
                          placeholder={f.resolution_note || "Enter audit/resolution note..."}
                          value={resolutionNotes[f.finding_key] || ""}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({ ...prev, [f.finding_key]: e.target.value }))
                          }
                        />
                        {f.resolved ? (
                          <button
                            type="button"
                            className="btn btn-outline-warning btn-sm"
                            disabled={busy}
                            onClick={() => handleResolveAction(f, "REOPEN")}
                          >
                            Reopen Discrepancy
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busy}
                            onClick={() => handleResolveAction(f, "RESOLVE")}
                          >
                            {busy ? "Saving..." : "Mark Resolved"}
                          </button>
                        )}
                        {f.resolved && f.resolution_note && (
                          <span className="small text-success">Note: {f.resolution_note}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "trucks" && (
        <div className="card">
          <div className="card-header"><strong>Truck-Wise Fuel vs Mileage Reconciliation Matrix</strong></div>
          <div className="table-responsive">
            <table className="table table-sm table-bordered mb-0">
              <thead className="table-light">
                <tr>
                  <th>Truck Unit</th>
                  <th>Recorded Miles</th>
                  <th>Recorded KMs</th>
                  <th>Fuel (L)</th>
                  <th>Fuel (Gal)</th>
                  <th>MPG</th>
                  <th>Mileage Jurisdictions</th>
                  <th>Fuel Jurisdictions</th>
                  <th>Unmatched Fuel States</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {truckMatrix.length === 0 ? (
                  <tr><td colSpan={10} className="text-center text-muted py-3">No truck records in selected period.</td></tr>
                ) : (
                  truckMatrix.map((tr) => (
                    <tr key={tr.truck_unit} className={tr.status === "ERROR" ? "table-danger" : tr.status === "WARNING" ? "table-warning" : ""}>
                      <td className="fw-semibold">{tr.truck_unit}</td>
                      <td>{Number(tr.total_miles || 0).toLocaleString()} mi</td>
                      <td>{Number(tr.total_kms || 0).toLocaleString()} km</td>
                      <td>{Number(tr.fuel_litres || 0).toFixed(2)} L</td>
                      <td>{Number(tr.fuel_gallons || 0).toFixed(2)} gal</td>
                      <td>{tr.mpg || "—"}</td>
                      <td>{(tr.mileage_jurisdictions || []).join(", ") || "None"}</td>
                      <td>{(tr.fuel_jurisdictions || []).join(", ") || "None"}</td>
                      <td className="text-danger fw-semibold">{(tr.unmatched_fuel_jurisdictions || []).join(", ") || "—"}</td>
                      <td>
                        <span className={`badge ${tr.status === "OK" ? "bg-success" : tr.status === "WARNING" ? "bg-warning text-dark" : "bg-danger"}`}>
                          {tr.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "jurisdictions" && (
        <div className="card">
          <div className="card-header"><strong>Jurisdiction Fuel vs Mileage Coverage</strong></div>
          <div className="table-responsive">
            <table className="table table-sm table-bordered mb-0">
              <thead className="table-light">
                <tr>
                  <th>Jurisdiction</th>
                  <th>Total Miles</th>
                  <th>Total KMs</th>
                  <th>Fuel Purchased (L)</th>
                  <th>Fuel Purchased (Gal)</th>
                  <th>Trucks with Fuel &amp; 0 Miles</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {jurMatrix.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted py-3">No jurisdiction data in selected period.</td></tr>
                ) : (
                  jurMatrix.map((jr) => (
                    <tr key={jr.jurisdiction} className={jr.status === "ERROR" ? "table-danger" : ""}>
                      <td className="fw-semibold">{jr.jurisdiction}</td>
                      <td>{Number(jr.miles || 0).toLocaleString()} mi</td>
                      <td>{Number(jr.kms || 0).toLocaleString()} km</td>
                      <td>{Number(jr.fuel_litres || 0).toFixed(2)} L</td>
                      <td>{Number(jr.fuel_gallons || 0).toFixed(2)} gal</td>
                      <td className="text-danger fw-semibold">{(jr.fuel_only_trucks || []).join(", ") || "—"}</td>
                      <td>
                        <span className={`badge ${jr.status === "OK" ? "bg-success" : "bg-danger"}`}>
                          {jr.status === "OK" ? "Matched" : "Unmatched Fuel"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
