import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { BASE_URL } from "../../config";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
} from "../../design-system/components";

const fmt = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ProfitAndLoss() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pnl, setPnl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPnl = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/accounting/profit-loss`, {
        params: { from_date: fromDate, to_date: toDate },
        withCredentials: true,
      });
      if (res.data?.status === false) {
        setError(res.data?.message || "Failed to load Profit & Loss statement.");
      } else {
        setPnl(res.data?.profit_and_loss || null);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load Profit & Loss statement.");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadPnl();
  }, [loadPnl]);

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 540, padding: "20px" }}>
      <PageHeader
        eyebrow="Finance & Reporting"
        title="Profit & Loss Statement"
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/accounting" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Accounting Overview
            </Link>
            <Link to="/accounting/balance-sheet" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Balance Sheet
            </Link>
            <Link to="/accounting/general-ledger" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              General Ledger
            </Link>
          </div>
        }
      >
        Consolidated income statement uniting Freight Revenue, IFTA Fuel, Driver Payroll Settlements, Maintenance &amp; Repairs, and Operating Expenses without duplicate counting.
      </PageHeader>

      <Card style={{ padding: "16px", marginBottom: "18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-end" }}>
          <Input label="From Date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input label="To Date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Button onClick={loadPnl} disabled={loading}>
            {loading ? "Loading..." : "Apply Period"}
          </Button>
          {fromDate && (
            <Button variant="secondary" onClick={() => setFromDate("")}>
              Clear Start Date
            </Button>
          )}
        </div>
      </Card>

      {error && <Alert tone="danger" title="Profit & Loss Error">{error}</Alert>}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Calculating Profit & Loss Statement..." />
        </Card>
      ) : !pnl ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState title="No income or expense records found" />
        </Card>
      ) : (
        <div style={{ display: "grid", gap: "18px" }}>
          <div className="iso-workspace-summary">
            <Card as="article">
              <span>Total Revenue</span>
              <strong>{fmt(pnl.revenue?.total_revenue)}</strong>
            </Card>
            <Card as="article">
              <span>Total Operating Expenses</span>
              <strong>{fmt(pnl.expenses?.total_expenses)}</strong>
            </Card>
            <Card as="article">
              <span>Net Operating Income</span>
              <strong style={{ color: Number(pnl.net_income) >= 0 ? "#15803d" : "#b91c1c" }}>
                {fmt(pnl.net_income)}
              </strong>
            </Card>
            <Card as="article">
              <span>Net Margin</span>
              <strong>{pnl.profit_margin_pct ?? 0}%</strong>
            </Card>
          </div>

          <Card style={{ padding: "18px" }}>
            <table className="table table-bordered mb-0">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Category / Line Item</th>
                  <th className="text-end">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="table-light">
                  <td colSpan={3}><strong>Revenue</strong></td>
                </tr>
                <tr>
                  <td><code>4000</code></td>
                  <td>Freight &amp; Linehaul Revenue (Invoiced + Unbilled Earned Trips)</td>
                  <td className="text-end fw-semibold">{fmt(pnl.revenue?.freight_revenue)}</td>
                </tr>

                <tr className="table-light">
                  <td colSpan={3}><strong>Operating Expenses</strong></td>
                </tr>
                <tr>
                  <td><code>5100</code></td>
                  <td>IFTA &amp; Fleet Fuel Expense</td>
                  <td className="text-end">{fmt(pnl.expenses?.fuel)}</td>
                </tr>
                <tr>
                  <td><code>5200</code></td>
                  <td>Driver Payroll &amp; Settlement Expense</td>
                  <td className="text-end">{fmt(pnl.expenses?.driver_payroll)}</td>
                </tr>
                <tr>
                  <td><code>5300</code></td>
                  <td>Fleet Maintenance, Repairs &amp; Tires</td>
                  <td className="text-end">{fmt(pnl.expenses?.maintenance_repairs)}</td>
                </tr>
                <tr>
                  <td><code>5400</code></td>
                  <td>General Operating &amp; Dispatch Expense</td>
                  <td className="text-end">{fmt(pnl.expenses?.general_operating)}</td>
                </tr>
                <tr className="table-secondary fw-semibold">
                  <td colSpan={2}>Total Operating Expenses</td>
                  <td className="text-end">{fmt(pnl.expenses?.total_expenses)}</td>
                </tr>

                <tr className={Number(pnl.net_income) >= 0 ? "table-success fw-bold" : "table-danger fw-bold"}>
                  <td colSpan={2}>
                    Net Profit / (Loss) <Badge tone={Number(pnl.net_income) >= 0 ? "success" : "danger"}>{pnl.profit_margin_pct ?? 0}% margin</Badge>
                  </td>
                  <td className="text-end">{fmt(pnl.net_income)}</td>
                </tr>
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
