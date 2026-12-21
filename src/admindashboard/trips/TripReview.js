import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link, useParams } from "react-router-dom";
import { BASE_URL } from "../../config";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from "../../design-system/components";
import TripProfitabilityCalculator from "./TripProfitabilityCalculator";
import { DeadheadSummary } from './DeadheadMileage';

const fmtMoney = (val, curr = "CAD") => {
  if (val === null || val === undefined) {
    return <span className="text-danger fw-semibold">Missing Data</span>;
  }
  const num = Number(val);
  return `${curr} $${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const fmtNum = (val, suffix = "") => {
  if (val === null || val === undefined) {
    return <span className="text-danger fw-semibold">Missing Data</span>;
  }
  return `${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${suffix}`;
};

export default function TripReview() {
  const { tripId } = useParams();
  const [pnl, setPnl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPnl = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/dispatch/trip-pnl/${encodeURIComponent(tripId || "")}`, {
        withCredentials: true,
      });
      if (res.data?.status && res.data?.data) {
        setPnl(res.data.data);
      } else {
        setError(res.data?.message || "Failed to calculate trip profitability.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load Trip Review Profit & Loss data.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadPnl();
  }, [loadPnl]);

  const est = pnl?.estimated || {};
  const act = pnl?.actual || {};
  const vr = pnl?.variance || {};
  const trip = pnl?.trip || {};
  const curr = pnl?.currency || "CAD";

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 540, padding: "20px" }}>
      <PageHeader
        eyebrow="Trip Financial Review"
        title={`Trip Review · Profit & Loss (${trip.tms_trip_id || tripId})`}
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Button onClick={loadPnl} disabled={loading}>
              {loading ? "Recalculating..." : "Recalculate P&L"}
            </Button>
            {trip.tms_trip_id && (
              <Link to={`/tripviewer/${trip.tms_trip_id}`} className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
                Route Planner
              </Link>
            )}
            <Link to="/triplist" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Back to Manage Trips
            </Link>
          </div>
        }
      >
        Side-by-side Estimated (Planned Route &amp; Rate) vs Actual (IFTA Mileage, Verified Fuel, Settlements, Tolls &amp; Invoiced Revenue) trip profitability.
      </PageHeader>

      {error && (
        <Alert tone="danger" title="Trip P&L Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Calculating trip profit & loss...">
            Pulling trip revenue, saved planned miles, IFTA mileage, deduplicated fuel purchases, tolls, and driver settlement records.
          </EmptyState>
        </Card>
      ) : pnl ? (
        <div style={{ display: "grid", gap: "18px" }}>
          {pnl.deadhead && <DeadheadSummary data={pnl.deadhead} />}
          {pnl.has_missing_data && (
            <Alert tone="warning" title="Incomplete Financial Data Identified (Not Treated as Verified $0)">
              Missing inputs: <strong>{(pnl.missing_fields || []).map((m) => m.label).join(" · ")}</strong>. Update Mileage Calculation, Fuel Expenses, Driver Payroll, or Order Rate to complete actual profitability.
            </Alert>
          )}

          {/* KPI Summary Strip */}
          <div className="iso-workspace-summary">
            <Card as="article">
              <span>Actual Trip Revenue</span>
              <strong>{fmtMoney(act.revenue, curr)}</strong>
            </Card>
            <Card as="article">
              <span>Total Known Expenses</span>
              <strong>{fmtMoney(act.total_expenses, curr)}</strong>
            </Card>
            <Card as="article">
              <span>Actual Net Profit / (Loss)</span>
              <strong style={{ color: Number(act.profit_or_loss ?? 0) >= 0 ? "#15803d" : "#b91c1c" }}>
                {fmtMoney(act.profit_or_loss, curr)}
              </strong>
            </Card>
            <Card as="article">
              <span>Profit Margin %</span>
              <strong>{act.profit_margin_pct !== null && act.profit_margin_pct !== undefined ? `${act.profit_margin_pct}%` : "Missing"}</strong>
            </Card>
          </div>

          {/* Route & Billing Snapshot */}
          <Card style={{ padding: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
              <strong>Trip #{trip.tms_trip_id || tripId} · Load {trip.loadno || "—"}</strong>
              <div style={{ display: "flex", gap: "8px" }}>
                <Badge tone="info">{trip.status || "ACTIVE"}</Badge>
                {trip.invoiced_amount > 0 && <Badge tone="success">Invoiced: {curr} ${trip.invoiced_amount.toFixed(2)}</Badge>}
                {trip.paid_amount > 0 && <Badge tone="success">Collected: {curr} ${trip.paid_amount.toFixed(2)}</Badge>}
              </div>
            </div>
            <div className="row g-2 small text-muted">
              <div className="col-md-6"><strong>Pickup:</strong> {trip.pickup_address || "—"} ({trip.pickup_date || "—"})</div>
              <div className="col-md-6"><strong>Delivery:</strong> {trip.delivery_address || "—"} ({trip.deliver_date || "—"})</div>
            </div>
          </Card>

          {/* Estimated vs Actual Breakdown Table */}
          <Card style={{ padding: "18px" }}>
            <h3 style={{ fontSize: "16px", marginBottom: "12px" }}>Estimated vs Actual Trip P&amp;L Statement</h3>
            <div className="table-responsive">
              <table className="table table-bordered table-striped mb-0">
                <thead>
                  <tr>
                    <th>Line Item</th>
                    <th className="text-end">Estimated (Planned)</th>
                    <th className="text-end">Actual (Recorded)</th>
                    <th className="text-end">Variance (Actual - Est.)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="fw-semibold">Total Trip Revenue</td>
                    <td className="text-end">{fmtMoney(est.revenue, curr)}</td>
                    <td className="text-end fw-semibold">{fmtMoney(act.revenue, curr)}</td>
                    <td className="text-end">{vr.revenue !== null ? fmtMoney(vr.revenue, curr) : "—"}</td>
                  </tr>
                  <tr>
                    <td>Loaded Mileage</td>
                    <td className="text-end">{fmtNum(est.loaded_miles, " mi")}</td>
                    <td className="text-end">{fmtNum(act.loaded_miles, " mi")}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Empty / Deadhead Mileage</td>
                    <td className="text-end">{fmtNum(est.empty_miles, " mi")}</td>
                    <td className="text-end">{fmtNum(act.empty_miles, " mi")}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr className="table-light fw-semibold">
                    <td>Total Trip Mileage</td>
                    <td className="text-end">{fmtNum(est.total_miles, " mi")}</td>
                    <td className="text-end">{fmtNum(act.total_miles, " mi")}</td>
                    <td className="text-end">{vr.total_miles !== null ? fmtNum(vr.total_miles, " mi") : "—"}</td>
                  </tr>
                  <tr>
                    <td>Fuel Consumption (US Gal / Litres)</td>
                    <td className="text-end">
                      {est.fuel_consumption_gallons !== null ? `${est.fuel_consumption_gallons} gal (${est.fuel_consumption_litres} L)` : <span className="text-danger">Missing Data</span>}
                    </td>
                    <td className="text-end">
                      {act.fuel_consumption_gallons !== null ? `${act.fuel_consumption_gallons} gal (${act.fuel_consumption_litres} L)` : <span className="text-danger">Missing Data</span>}
                    </td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Fuel Expense</td>
                    <td className="text-end">{fmtMoney(est.fuel_expense, curr)}</td>
                    <td className="text-end">{fmtMoney(act.fuel_expense, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Toll Expense</td>
                    <td className="text-end">{fmtMoney(est.toll_expense, curr)}</td>
                    <td className="text-end">{fmtMoney(act.toll_expense, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Driver Pay / Settlement</td>
                    <td className="text-end">{fmtMoney(est.driver_pay, curr)}</td>
                    <td className="text-end">{fmtMoney(act.driver_pay, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Other Applicable Trip Expenses</td>
                    <td className="text-end">{fmtMoney(est.other_expenses, curr)}</td>
                    <td className="text-end">{fmtMoney(act.other_expenses, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr className="table-secondary fw-semibold">
                    <td>Total Known Expenses</td>
                    <td className="text-end">{fmtMoney(est.total_expenses, curr)}</td>
                    <td className="text-end">{fmtMoney(act.total_expenses, curr)}</td>
                    <td className="text-end">{fmtMoney(vr.total_expenses, curr)}</td>
                  </tr>
                  <tr className={Number(act.profit_or_loss ?? 0) >= 0 ? "table-success fw-bold" : "table-danger fw-bold"}>
                    <td>Trip Net Profit / (Loss)</td>
                    <td className="text-end">{fmtMoney(est.profit_or_loss, curr)}</td>
                    <td className="text-end">{fmtMoney(act.profit_or_loss, curr)}</td>
                    <td className="text-end">{vr.profit_or_loss !== null ? fmtMoney(vr.profit_or_loss, curr) : "—"}</td>
                  </tr>
                  <tr>
                    <td>Profit Margin Percentage</td>
                    <td className="text-end">{est.profit_margin_pct !== null ? `${est.profit_margin_pct}%` : "Missing Data"}</td>
                    <td className="text-end fw-semibold">{act.profit_margin_pct !== null ? `${act.profit_margin_pct}%` : "Missing Data"}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Revenue per Mile</td>
                    <td className="text-end">{fmtMoney(est.revenue_per_mile, curr)}</td>
                    <td className="text-end">{fmtMoney(act.revenue_per_mile, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Cost per Mile</td>
                    <td className="text-end">{fmtMoney(est.cost_per_mile, curr)}</td>
                    <td className="text-end">{fmtMoney(act.cost_per_mile, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                  <tr>
                    <td>Profit per Mile</td>
                    <td className="text-end">{fmtMoney(est.profit_per_mile, curr)}</td>
                    <td className="text-end fw-semibold">{fmtMoney(act.profit_per_mile, curr)}</td>
                    <td className="text-end">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          {/* Workbook Estimated Profitability & Company Settings */}
          <TripProfitabilityCalculator
            initialRevenue={est.revenue ?? ""}
            initialLoadedMiles={est.loaded_miles ?? ""}
            initialTolls={est.toll_expense ?? "0"}
            initialCurrency={curr}
            tmsTripId={trip.tms_trip_id || ""}
            orderId={trip.order_id || ""}
            initialInputs={pnl.workbook_inputs || null}
            initialSettings={pnl.company_settings || null}
          />

          {/* Deduplicated Expense Breakdown */}
          <Card style={{ padding: "18px" }}>
            <h3 style={{ fontSize: "16px", marginBottom: "10px" }}>
              Associated Trip Expense Ledger ({(pnl.expense_breakdown || []).length} non-duplicate item(s))
            </h3>
            {(pnl.expense_breakdown || []).length === 0 ? (
              <p className="text-muted small mb-0">No additional trip-linked invoice or legacy expense rows beyond IFTA fuel / settlement records.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm table-bordered mb-0">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Vendor / Description</th>
                      <th className="text-end">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pnl.expense_breakdown.map((ex, idx) => (
                      <tr key={`${ex.source}-${ex.id}-${idx}`}>
                        <td><Badge tone="neutral">{ex.source}</Badge></td>
                        <td>{ex.date || "—"}</td>
                        <td>{ex.category}</td>
                        <td>{ex.vendor || "—"}</td>
                        <td className="text-end fw-semibold">{fmtMoney(ex.amount, curr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
