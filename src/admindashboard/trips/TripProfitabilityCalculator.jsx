import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { BASE_URL } from "../../config";
import {
  DEFAULT_COMPANY_PROFITABILITY_SETTINGS,
  calculateWorkbookProfitability,
  kmToMiles,
  lPer100KmToUsMpg,
  pricePerLitreToUsGallon,
} from "./tripProfitabilityMath";

const fmtMoney = (val, currency = "CAD") => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) {
    return "n.a.";
  }
  return `${currency} $${Number(val).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const fmtPct = (ratio) => {
  if (ratio === null || ratio === undefined || !Number.isFinite(Number(ratio))) {
    return "n.a.";
  }
  return `${(Number(ratio) * 100).toFixed(1)}%`;
};

const fmtNum = (val, decimals = 2) => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) {
    return "n.a.";
  }
  return Number(val).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export default function TripProfitabilityCalculator({
  initialRevenue = "",
  initialLoadedMiles = "",
  initialTolls = "0",
  initialCurrency = "CAD",
  companyName = "",
  tmsTripId = "",
  orderId = "",
  initialInputs = null,
  initialSettings = null,
  onEstimateChange = null,
  allowSave = true,
  loadCompanySettings = true,
  showCompanySettings = false,
}) {
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_COMPANY_PROFITABILITY_SETTINGS,
    ...(initialSettings || {}),
    company_name: initialSettings?.company_name || companyName || "",
    reporting_currency: initialSettings?.reporting_currency || initialCurrency || "CAD",
  }));
  const [showSettings, setShowSettings] = useState(showCompanySettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [inputs, setInputs] = useState(() => ({
    rate_confirmation_total: initialInputs?.rate_confirmation_total ?? initialRevenue ?? "",
    additional_revenue: initialInputs?.additional_revenue ?? "0",
    loaded_miles: initialInputs?.loaded_miles ?? initialLoadedMiles ?? "",
    empty_miles: initialInputs?.empty_miles ?? "0",
    fuel_price_per_us_gallon: initialInputs?.fuel_price_per_us_gallon ?? "4.00",
    driver_pay_method: initialInputs?.driver_pay_method ?? "Per mile",
    driver_payable_miles: initialInputs?.driver_payable_miles ?? initialLoadedMiles ?? "",
    flat_driver_pay: initialInputs?.flat_driver_pay ?? "0",
    driver_rate_per_mile: initialInputs?.driver_rate_per_mile ?? "",
    tolls: initialInputs?.tolls ?? initialTolls ?? "0",
    other_direct_costs: initialInputs?.other_direct_costs ?? "0",
  }));

  // Helper converters for metric entries
  const [metricKm, setMetricKm] = useState("");
  const [fuelPerLitre, setFuelPerLitre] = useState("");
  const [lPer100Km, setLPer100Km] = useState("");
  const previousLoadedMiles = useRef(initialLoadedMiles);

  useEffect(() => {
    if (!loadCompanySettings) return undefined;
    let active = true;
    axios
      .get(`${BASE_URL}api/company-profitability-settings`, { withCredentials: true })
      .then((res) => {
        if (!active || !res.data?.status || !res.data?.settings) return;
        const s = res.data.settings;
        setSettings(s);
        setInputs((prev) => ({
          ...prev,
          driver_rate_per_mile:
            prev.driver_rate_per_mile !== "" ? prev.driver_rate_per_mile : String(s.default_driver_pay_per_mile ?? 0.6),
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loadCompanySettings]);

  // Sync dynamic revenue / routed miles / tolls from parent Createtrips or Distancepopup
  useEffect(() => {
    if (initialRevenue !== "" && initialRevenue !== null && initialRevenue !== undefined) {
      setInputs((prev) => ({ ...prev, rate_confirmation_total: String(initialRevenue) }));
    }
  }, [initialRevenue]);

  useEffect(() => {
    if (previousLoadedMiles.current === initialLoadedMiles) return;
    previousLoadedMiles.current = initialLoadedMiles;
    if (initialLoadedMiles !== "" && initialLoadedMiles !== null && initialLoadedMiles !== undefined) {
      setInputs((prev) => {
        const emptyVal = Number(prev.empty_miles || 0);
        const tot = Number(initialLoadedMiles) + (Number.isFinite(emptyVal) ? emptyVal : 0);
        return {
          ...prev,
          loaded_miles: String(initialLoadedMiles),
          driver_payable_miles: tot > 0 ? String(tot.toFixed(2)) : prev.driver_payable_miles,
        };
      });
    }
  }, [initialLoadedMiles]);

  useEffect(() => {
    if (initialTolls !== "" && initialTolls !== null && initialTolls !== undefined) {
      setInputs((prev) => ({ ...prev, tolls: String(initialTolls) }));
    }
  }, [initialTolls]);

  const effectiveInputs = useMemo(
    () => ({
      ...inputs,
      driver_rate_per_mile:
        inputs.driver_rate_per_mile !== "" ? inputs.driver_rate_per_mile : settings.default_driver_pay_per_mile,
    }),
    [inputs, settings.default_driver_pay_per_mile]
  );

  const result = useMemo(
    () => calculateWorkbookProfitability(effectiveInputs, settings),
    [effectiveInputs, settings]
  );

  useEffect(() => {
    if (typeof onEstimateChange === "function") {
      onEstimateChange({ inputs: effectiveInputs, settings, result });
    }
  }, [effectiveInputs, settings, result, onEstimateChange]);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await axios.post(`${BASE_URL}api/company-profitability-settings`, settings, {
        withCredentials: true,
      });
      if (res.data?.status && res.data?.settings) {
        setSettings(res.data.settings);
        setStatusMsg("Company cost profile saved.");
      } else {
        setErrorMsg(res.data?.message || "Failed to save company cost settings.");
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save company cost settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!tmsTripId) return;
    setSavingSnapshot(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await axios.post(
        `${BASE_URL}api/dispatch/trip-estimate`,
        {
          save: true,
          tms_trip_id: tmsTripId,
          order_id: orderId || null,
          inputs: effectiveInputs,
          distance_source: "Profitability Calculator",
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        setStatusMsg("Trip estimate snapshot saved (separate from actuals).");
      } else {
        setErrorMsg(res.data?.message || "Failed to save estimate snapshot.");
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save estimate snapshot.");
    } finally {
      setSavingSnapshot(false);
    }
  };

  const curr = result.reporting_currency || settings.reporting_currency || "CAD";
  const requiredInputs = [
    ['Rate-confirmation total', inputs.rate_confirmation_total], ['Loaded miles', inputs.loaded_miles],
    ['Empty miles', inputs.empty_miles], ['Fuel price', inputs.fuel_price_per_us_gallon],
    ['Tolls', inputs.tolls], ['Other direct costs', inputs.other_direct_costs],
    ...(inputs.driver_pay_method === 'Flat'
      ? [['Flat driver pay', inputs.flat_driver_pay]]
      : [['Driver payable miles', inputs.driver_payable_miles], ['Driver rate per mile', effectiveInputs.driver_rate_per_mile]]),
  ];
  const missingInputs = requiredInputs.filter(([, value]) => value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) || Number(value) < 0).map(([label]) => label);

  return (
    <div className="card mt-3" style={{ borderColor: "#cbd5e1", maxWidth: "88rem", margin: "0 auto", width: "100%" }}>
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light">
        <div>
          <strong>ISOVIA Trip Profitability Estimator</strong>
          <span className="text-muted small ms-2">
            ({settings.company_name || companyName || "Company Profile"} · {curr})
          </span>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => setShowSettings((v) => !v)}
          >
            {showSettings ? "Hide Company Settings" : "Company Cost Settings"}
          </button>
          {tmsTripId && allowSave && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={savingSnapshot}
              onClick={handleSaveSnapshot}
            >
              {savingSnapshot ? "Saving..." : "Save Estimate Snapshot"}
            </button>
          )}
        </div>
      </div>

      <div className="card-body">
        {errorMsg && <div className="alert alert-danger py-2 small">{errorMsg}</div>}
        {statusMsg && <div className="alert alert-success py-2 small">{statusMsg}</div>}
        {missingInputs.length > 0 && <div className="alert alert-warning py-2 small" role="status">Enter or correct: {missingInputs.join(', ')}. Use an explicit zero for costs that do not apply.</div>}
        {missingInputs.length === 0 && result.total_estimated_cost === null && <div className="alert alert-warning py-2 small" role="status">Check Company Cost Settings. Fuel economy and expected monthly miles must be positive, and every cost allocation needs a valid amount.</div>}

        {/* KPI Cards Row matching Workbook Estimated Results */}
        <div
          className="mb-3"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))",
            gap: "0.625rem",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Estimated trip profit</div>
              <div
                className={`fw-bold fs-6 ${
                  result.estimated_trip_profit === null
                    ? "text-muted"
                    : result.estimated_trip_profit >= 0
                    ? "text-success"
                    : "text-danger"
                }`}
              >
                {fmtMoney(result.estimated_trip_profit, curr)}
              </div>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Profit Margin</div>
              <div className="fw-bold fs-6">{fmtPct(result.profit_margin)}</div>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Surplus after equipment payments</div>
              <div className="fw-bold fs-6">{fmtMoney(result.surplus_after_equipment_payments, curr)}</div>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Break-even total revenue</div>
              <div className="fw-bold fs-6">{fmtMoney(result.break_even_total_revenue, curr)}</div>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Revenue for target margin</div>
              <div className="fw-bold fs-6">{fmtMoney(result.revenue_for_target_margin, curr)}</div>
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="p-2 border rounded bg-white h-100">
              <div className="small text-muted">Profit / cost per total mile</div>
              <div className="fw-bold small">
                {fmtMoney(result.profit_per_total_mile, curr)} / {fmtMoney(result.cost_per_total_mile, curr)}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Company Settings Editor */}
        {showSettings && (
          <div className="p-3 mb-3 border rounded bg-light">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <strong>Company &amp; Unit Cost Settings (Isolated per Company)</strong>
              {allowSave && <button
                type="button"
                className="btn btn-sm btn-success"
                disabled={savingSettings}
                onClick={handleSaveSettings}
              >
                {savingSettings ? "Saving..." : "Save Company Settings"}
              </button>}
            </div>
            <div className="row g-2">
              <div className="col-md-3">
                <label className="small fw-semibold" htmlFor="profit-company-name">Company name</label>
                <input id="profit-company-name" className="form-control form-control-sm" value={settings.company_name} onChange={event => setSettings({ ...settings, company_name: event.target.value })} />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Reporting Currency</label>
                <select aria-label="Reporting Currency"
                  className="form-select form-select-sm"
                  value={settings.reporting_currency}
                  onChange={(e) => setSettings({ ...settings, reporting_currency: e.target.value })}
                >
                  <option value="CAD">CAD</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Expected Monthly Miles/Unit</label>
                <input aria-label="Expected Monthly Miles/Unit"
                  type="number"
                  className="form-control form-control-sm"
                  value={settings.expected_monthly_miles}
                  onChange={(e) => setSettings({ ...settings, expected_monthly_miles: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Fuel Economy (US MPG)</label>
                <input aria-label="Fuel Economy (US MPG)"
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  value={settings.fuel_economy_mpg}
                  onChange={(e) => setSettings({ ...settings, fuel_economy_mpg: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Maint. Reserve / Mi</label>
                <input aria-label="Maint. Reserve / Mi"
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  value={settings.maintenance_reserve_per_mile}
                  onChange={(e) => setSettings({ ...settings, maintenance_reserve_per_mile: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Tire Reserve / Mi</label>
                <input aria-label="Tire Reserve / Mi"
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  value={settings.tire_reserve_per_mile}
                  onChange={(e) => setSettings({ ...settings, tire_reserve_per_mile: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Monthly Insurance / Unit</label>
                <input aria-label="Monthly Insurance / Unit"
                  type="number"
                  step="1"
                  className="form-control form-control-sm"
                  value={settings.monthly_insurance_per_unit}
                  onChange={(e) => setSettings({ ...settings, monthly_insurance_per_unit: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Monthly Equip. Expense / Unit</label>
                <input aria-label="Monthly Equip. Expense / Unit"
                  type="number"
                  step="1"
                  className="form-control form-control-sm"
                  value={settings.monthly_equipment_expense_per_unit}
                  onChange={(e) =>
                    setSettings({ ...settings, monthly_equipment_expense_per_unit: e.target.value })
                  }
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Monthly Equip. Payments / Unit</label>
                <input aria-label="Monthly Equip. Payments / Unit"
                  type="number"
                  step="1"
                  className="form-control form-control-sm"
                  value={settings.monthly_equipment_payments_per_unit}
                  onChange={(e) =>
                    setSettings({ ...settings, monthly_equipment_payments_per_unit: e.target.value })
                  }
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Monthly Other Overhead / Unit</label>
                <input aria-label="Monthly Other Overhead / Unit"
                  type="number"
                  step="1"
                  className="form-control form-control-sm"
                  value={settings.monthly_other_overhead_per_unit}
                  onChange={(e) =>
                    setSettings({ ...settings, monthly_other_overhead_per_unit: e.target.value })
                  }
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Default Driver Pay / Mi</label>
                <input aria-label="Default Driver Pay / Mi"
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  value={settings.default_driver_pay_per_mile}
                  onChange={(e) => setSettings({ ...settings, default_driver_pay_per_mile: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Employer Burden (%)</label>
                <input aria-label="Employer Burden (%)"
                  type="number"
                  step="0.5"
                  className="form-control form-control-sm"
                  value={settings.employer_cost_pct === '' ? '' : Number(((settings.employer_cost_pct || 0) * 100).toFixed(2))}
                  onChange={(e) => setSettings({ ...settings, employer_cost_pct: e.target.value === "" ? "" : Number(e.target.value) / 100 })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Target Profit Margin (%)</label>
                <input aria-label="Target Profit Margin (%)"
                  type="number"
                  step="0.5"
                  className="form-control form-control-sm"
                  value={settings.target_margin_pct === '' ? '' : Number(((settings.target_margin_pct || 0) * 100).toFixed(2))}
                  onChange={(e) => setSettings({ ...settings, target_margin_pct: e.target.value === "" ? "" : Number(e.target.value) / 100 })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Trip Calculator Inputs */}
        <div className="row g-2">
          <div className="col-md-3">
            <label className="small fw-semibold">Rate-Confirmation Total</label>
            <input aria-label="Rate-Confirmation Total"
              type="number"
              step="0.01"
              className="form-control form-control-sm"
              value={inputs.rate_confirmation_total}
              onChange={(e) => setInputs({ ...inputs, rate_confirmation_total: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Additional Revenue</label>
            <input aria-label="Additional Revenue"
              type="number"
              step="0.01"
              className="form-control form-control-sm"
              value={inputs.additional_revenue}
              onChange={(e) => setInputs({ ...inputs, additional_revenue: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Loaded Miles</label>
            <input aria-label="Loaded Miles"
              type="number"
              step="0.1"
              className="form-control form-control-sm"
              value={inputs.loaded_miles}
              onChange={(e) => setInputs({ ...inputs, loaded_miles: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Empty / Deadhead Miles</label>
            <input aria-label="Empty / Deadhead Miles"
              type="number"
              step="0.1"
              className="form-control form-control-sm"
              value={inputs.empty_miles}
              onChange={(e) => setInputs({ ...inputs, empty_miles: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Fuel Price / US Gal ({curr})</label>
            <input aria-label="Fuel Price / US Gal"
              type="number"
              step="0.01"
              className="form-control form-control-sm"
              value={inputs.fuel_price_per_us_gallon}
              onChange={(e) => setInputs({ ...inputs, fuel_price_per_us_gallon: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Driver Pay Method</label>
            <select aria-label="Driver Pay Method"
              className="form-select form-select-sm"
              value={inputs.driver_pay_method}
              onChange={(e) => setInputs({ ...inputs, driver_pay_method: e.target.value })}
            >
              <option value="Per mile">Per mile</option>
              <option value="Flat">Flat</option>
            </select>
          </div>
          {inputs.driver_pay_method === "Flat" ? (
            <div className="col-md-3">
              <label className="small fw-semibold">Flat Driver Pay</label>
              <input aria-label="Flat Driver Pay"
                type="number"
                step="0.01"
                className="form-control form-control-sm"
                value={inputs.flat_driver_pay}
                onChange={(e) => setInputs({ ...inputs, flat_driver_pay: e.target.value })}
              />
            </div>
          ) : (
            <>
              <div className="col-md-3">
                <label className="small fw-semibold">Driver Payable Miles</label>
                <input aria-label="Driver Payable Miles"
                  type="number"
                  step="0.1"
                  className="form-control form-control-sm"
                  value={inputs.driver_payable_miles}
                  onChange={(e) => setInputs({ ...inputs, driver_payable_miles: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="small fw-semibold">Driver Rate / Mile</label>
                <input aria-label="Driver Rate / Mile"
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  value={effectiveInputs.driver_rate_per_mile}
                  onChange={(e) => setInputs({ ...inputs, driver_rate_per_mile: e.target.value })}
                />
              </div>
            </>
          )}
          <div className="col-md-3">
            <label className="small fw-semibold">Tolls</label>
            <input aria-label="Tolls"
              type="number"
              step="0.01"
              className="form-control form-control-sm"
              value={inputs.tolls}
              onChange={(e) => setInputs({ ...inputs, tolls: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-semibold">Other Direct Costs</label>
            <input aria-label="Other Direct Costs"
              type="number"
              step="0.01"
              className="form-control form-control-sm"
              value={inputs.other_direct_costs}
              onChange={(e) => setInputs({ ...inputs, other_direct_costs: e.target.value })}
            />
          </div>
        </div>

        {/* Canadian Metric Quick Converters */}
        <div className="row g-2 mt-2 pt-2 border-top small align-items-end">
          <div className="col-md-4">
            <label className="text-muted">Quick Convert: Kilometres -&gt; Loaded Miles</label>
            <div className="input-group input-group-sm">
              <input
                type="number"
                className="form-control"
                placeholder="km"
                value={metricKm}
                onChange={(e) => setMetricKm(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => {
                  const mi = kmToMiles(metricKm);
                  if (mi !== null) setInputs((p) => ({ ...p, loaded_miles: mi.toFixed(2) }));
                }}
              >
                Apply mi
              </button>
            </div>
          </div>
          <div className="col-md-4">
            <label className="text-muted">Quick Convert: $/Litre -&gt; $/US Gallon</label>
            <div className="input-group input-group-sm">
              <input
                type="number"
                step="0.01"
                className="form-control"
                placeholder="$/L"
                value={fuelPerLitre}
                onChange={(e) => setFuelPerLitre(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => {
                  const gal = pricePerLitreToUsGallon(fuelPerLitre);
                  if (gal !== null) setInputs((p) => ({ ...p, fuel_price_per_us_gallon: gal.toFixed(2) }));
                }}
              >
                Apply $/gal
              </button>
            </div>
          </div>
          <div className="col-md-4">
            <label className="text-muted">Quick Convert: L/100km -&gt; US MPG</label>
            <div className="input-group input-group-sm">
              <input
                type="number"
                step="0.1"
                className="form-control"
                placeholder="L/100km"
                value={lPer100Km}
                onChange={(e) => setLPer100Km(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => {
                  const mpg = lPer100KmToUsMpg(lPer100Km);
                  if (mpg !== null) setSettings((s) => ({ ...s, fuel_economy_mpg: Number(mpg.toFixed(2)) }));
                }}
              >
                Apply MPG
              </button>
            </div>
          </div>
        </div>

        {/* Full Cost Breakdown Table */}
        <div className="table-responsive mt-3" style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", maxWidth: "100%" }}>
          <table className="table table-sm table-bordered mb-0" style={{ minWidth: "36rem" }}>
            <tbody>
              <tr>
                <td>Total Trip Revenue</td>
                <td className="text-end fw-semibold">{fmtMoney(result.total_trip_revenue, curr)}</td>
                <td>Total Trip Miles (Loaded + Empty)</td>
                <td className="text-end fw-semibold">{fmtNum(result.total_trip_miles, 1)} mi</td>
              </tr>
              <tr>
                <td>Gallons Needed ({fmtNum(settings.fuel_economy_mpg, 2)} MPG)</td>
                <td className="text-end">{fmtNum(result.gallons_needed, 2)} gal</td>
                <td>Estimated Fuel Cost</td>
                <td className="text-end">{fmtMoney(result.fuel_cost, curr)}</td>
              </tr>
              <tr>
                <td>Driver Base Pay / With Employer Burden</td>
                <td className="text-end">
                  {fmtMoney(result.driver_base_pay, curr)} / {fmtMoney(result.driver_pay_including_employer_costs, curr)}
                </td>
                <td>Maintenance &amp; Tire Reserves</td>
                <td className="text-end">{fmtMoney(result.maintenance_and_tire_reserves, curr)}</td>
              </tr>
              <tr>
                <td>Revenue Less Direct Costs</td>
                <td className="text-end fw-semibold">{fmtMoney(result.revenue_less_direct_costs, curr)}</td>
                <td>Allocated Insurance / Equip Exp / Overhead</td>
                <td className="text-end">
                  {fmtMoney(result.allocated_insurance, curr)} / {fmtMoney(result.allocated_equipment_expense, curr)} /{" "}
                  {fmtMoney(result.allocated_other_overhead, curr)}
                </td>
              </tr>
              <tr className="table-light">
                <td className="fw-semibold">Total Allocated Expenses</td>
                <td className="text-end fw-semibold">{fmtMoney(result.total_allocated_expenses, curr)}</td>
                <td className="fw-semibold">Total Estimated Cost (Equip. Expense Basis)</td>
                <td className="text-end fw-semibold">{fmtMoney(result.total_estimated_cost, curr)}</td>
              </tr>
              <tr>
                <td>Allocated equipment payments</td>
                <td className="text-end">{fmtMoney(result.allocated_equipment_payments, curr)}</td>
                <td>Cost per total mile</td>
                <td className="text-end">{fmtMoney(result.cost_per_total_mile, curr)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="small text-muted mt-2">
          Profit uses monthly equipment expense ({fmtMoney(settings.monthly_equipment_expense_per_unit, curr)}/mo).
          Surplus after equipment payments substitutes payments ({fmtMoney(settings.monthly_equipment_payments_per_unit, curr)}/mo);
          neither subtracts both.
        </div>
        <details className="mt-3">
          <summary>Formula guide and input notes</summary>
          <p className="small">Total miles = loaded miles + empty miles. Fuel gallons = total miles ÷ US MPG. Fuel cost = gallons × price per US gallon.</p>
          <p className="small">Driver pay = flat pay or payable miles × rate per mile, plus employer costs. Reserves = total miles × maintenance and tire reserve rates.</p>
          <p className="small">Each monthly cost is allocated as monthly cost ÷ expected monthly miles × total trip miles. Profit = revenue − direct costs − allocated expenses. Margin = profit ÷ revenue.</p>
          <p className="small">Break-even revenue equals total estimated cost. Revenue for target margin = cost ÷ (1 − target margin).</p>
          <p className="small">Include fuel surcharge once in the rate-confirmation total and exclude collected sales tax. Additional revenue covers charges outside that total. Use routed road miles and include assigned deadhead. All money inputs must use the reporting currency.</p>
        </details>
      </div>
    </div>
  );
}
