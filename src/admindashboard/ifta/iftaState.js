import React from "react";
import { Link, useInRouterContext, useLocation } from "react-router-dom";

export const LITRES_PER_US_GALLON = 3.78541;
export const KMS_PER_MILE = 1.609344;

export const QUARTER_OPTIONS = [
  { value: "", label: "All / Custom" },
  { value: "Q1", label: "Q1 (Jan 1 – Mar 31)" },
  { value: "Q2", label: "Q2 (Apr 1 – Jun 30)" },
  { value: "Q3", label: "Q3 (Jul 1 – Sep 30)" },
  { value: "Q4", label: "Q4 (Oct 1 – Dec 31)" },
];

export function computeRangeFromFilters(filters) {
  const mode = filters.period_mode || "year";
  const y = Number(filters.year) || new Date().getFullYear();
  if (mode === "month" && /^\d{4}-\d{2}$/.test(filters.month || "")) {
    const [yy, mm] = filters.month.split("-").map(Number);
    const lastDay = new Date(yy, mm, 0).getDate();
    return [`${filters.month}-01`, `${filters.month}-${String(lastDay).padStart(2, "0")}`];
  }
  if (mode === "quarter" && filters.quarter) {
    if (filters.quarter === "Q1") return [`${y}-01-01`, `${y}-03-31`];
    if (filters.quarter === "Q2") return [`${y}-04-01`, `${y}-06-30`];
    if (filters.quarter === "Q3") return [`${y}-07-01`, `${y}-09-30`];
    if (filters.quarter === "Q4") return [`${y}-10-01`, `${y}-12-31`];
  }
  if (mode === "year") {
    return [`${y}-01-01`, `${y}-12-31`];
  }
  return [filters.from_date || "", filters.to_date || ""];
}

const STORAGE_KEY = "ifm.ifta.filters";

export function loadIftaFilters() {
  const now = new Date();
  const y = now.getFullYear();
  const defaults = {
    period_mode: "year",
    month: `${y}-${String(now.getMonth() + 1).padStart(2, "0")}`,
    quarter: `Q${Math.floor(now.getMonth() / 3) + 1}`,
    year: String(y),
    from_date: `${y}-01-01`,
    to_date: `${y}-12-31`,
    truck_unit: "",
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function saveIftaFilters(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function toMiles(kms) {
  return Number((Number(kms || 0) / KMS_PER_MILE).toFixed(2));
}

export function toGallons(litres) {
  return Number((Number(litres || 0) / LITRES_PER_US_GALLON).toFixed(2));
}

const IFTA_TABS = [
  { to: "/ifta", label: "IFTA Dashboard", icon: "fa-dashboard", desc: "Overview & cross-border summary" },
  { to: "/ifta/mileage", label: "Mileage Calculation", icon: "fa-road", desc: "Truck trip sequence, stops & map" },
  { to: "/ifta/fuel", label: "Fuel Calculation", icon: "fa-tint", desc: "Fuel expenses sync, verify & L/Gal" },
  { to: "/ifta/validation", label: "Reconciliation", icon: "fa-exclamation-triangle", desc: "Fuel/mileage mismatch & audit checks" },
  { to: "/ifta/report", label: "Final IFTA Report", icon: "fa-file-text-o", desc: "Taxable summary, truck report & export" },
];

function IftaSubNavInner() {
  const location = useLocation();
  const current = location.pathname;

  return (
    <div className="row g-2 mb-3">
      {IFTA_TABS.map((tab) => {
        const active = current === tab.to;
        return (
          <div className="col-6 col-md" key={tab.to}>
            <Link
              to={tab.to}
              className={`card h-100 text-decoration-none ${active ? "border-primary bg-primary text-white" : "border bg-white text-dark"}`}
            >
              <div className="card-body py-2 px-3">
                <div className="d-flex align-items-center gap-2 fw-semibold">
                  <i className={`fa ${tab.icon}`} aria-hidden="true" />
                  <span>{tab.label}</span>
                </div>
                <div className={`small mt-1 ${active ? "text-white-50" : "text-muted"}`}>{tab.desc}</div>
              </div>
            </Link>
          </div>
        );
      })}
    </div>
  );
}

export function IftaSubNav() {
  const inRouter = useInRouterContext();
  if (!inRouter) {
    return null;
  }
  return <IftaSubNavInner />;
}

export function IftaFilterBar({ filters, onChange, trucks = [], onApply, loading = false, actionLabel = "Apply Filters" }) {
  const updateField = (patch) => {
    const merged = { ...filters, ...patch };
    if ("period_mode" in patch || "month" in patch || "quarter" in patch || "year" in patch) {
      if ((merged.period_mode || "custom") !== "custom") {
        const [from, to] = computeRangeFromFilters(merged);
        merged.from_date = from;
        merged.to_date = to;
      }
    }
    saveIftaFilters(merged);
    onChange(merged);
  };

  return (
    <div className="card mb-3">
      <div className="card-body">
        <div className="row g-2 align-items-end">
          <div className="col-md-2">
            <label className="form-label small fw-semibold" htmlFor="ifta-period-mode">Period Mode</label>
            <select
              id="ifta-period-mode"
              className="form-select form-select-sm"
              value={filters.period_mode}
              onChange={(e) => updateField({ period_mode: e.target.value })}
            >
              <option value="month">Month</option>
              <option value="quarter">Quarter</option>
              <option value="year">Full Year</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {filters.period_mode === "month" && (
            <div className="col-md-2">
              <label className="form-label small fw-semibold" htmlFor="ifta-month">Month</label>
              <input
                id="ifta-month"
                type="month"
                className="form-control form-control-sm"
                value={filters.month}
                onChange={(e) => updateField({ month: e.target.value })}
              />
            </div>
          )}

          {filters.period_mode === "quarter" && (
            <div className="col-md-2">
              <label className="form-label small fw-semibold" htmlFor="ifta-quarter">Quarter</label>
              <select
                id="ifta-quarter"
                className="form-select form-select-sm"
                value={filters.quarter}
                onChange={(e) => updateField({ quarter: e.target.value })}
              >
                {QUARTER_OPTIONS.filter((q) => q.value).map((q) => (
                  <option key={q.value} value={q.value}>{q.label}</option>
                ))}
              </select>
            </div>
          )}

          {(filters.period_mode === "quarter" || filters.period_mode === "year") && (
            <div className="col-md-1">
              <label className="form-label small fw-semibold" htmlFor="ifta-year">Year</label>
              <input
                id="ifta-year"
                type="number"
                className="form-control form-control-sm"
                value={filters.year}
                onChange={(e) => updateField({ year: e.target.value })}
              />
            </div>
          )}

          <div className="col-md-2">
            <label className="form-label small fw-semibold" htmlFor="ifta-from">From Date</label>
            <input
              id="ifta-from"
              type="date"
              className="form-control form-control-sm"
              value={filters.from_date}
              onChange={(e) => updateField({ period_mode: "custom", from_date: e.target.value })}
            />
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold" htmlFor="ifta-to">To Date</label>
            <input
              id="ifta-to"
              type="date"
              className="form-control form-control-sm"
              value={filters.to_date}
              onChange={(e) => updateField({ period_mode: "custom", to_date: e.target.value })}
            />
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold" htmlFor="ifta-truck">Truck Unit</label>
            <select
              id="ifta-truck"
              className="form-select form-select-sm"
              value={filters.truck_unit}
              onChange={(e) => updateField({ truck_unit: e.target.value })}
            >
              <option value="">All Fleet Trucks</option>
              {trucks.map((tr) => (
                <option key={tr.unit} value={tr.unit}>
                  {tr.unit} {tr.plate ? `(${tr.plate})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <button type="button" className="btn btn-primary btn-sm w-100" onClick={onApply} disabled={loading}>
              {loading ? "Loading..." : actionLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
