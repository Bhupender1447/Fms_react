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

export default function BalanceSheet() {
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBalanceSheet = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/accounting/balance-sheet`, {
        params: { as_of_date: asOfDate },
        withCredentials: true,
      });
      if (res.data?.status === false) {
        setError(res.data?.message || "Failed to load Balance Sheet.");
      } else {
        setData(res.data?.balance_sheet || null);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load Balance Sheet data.");
    } finally {
      setLoading(false);
    }
  }, [asOfDate]);

  useEffect(() => {
    loadBalanceSheet();
  }, [loadBalanceSheet]);

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 540, padding: "20px" }}>
      <PageHeader
        eyebrow="Finance & Reporting"
        title="Balance Sheet"
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <Link to="/accounting" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Accounting Overview
            </Link>
            <Link to="/accounting/profit-loss" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Profit &amp; Loss
            </Link>
            <Link to="/accounting/general-ledger" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              General Ledger
            </Link>
          </div>
        }
      >
        Statement of financial position reconciling Cash &amp; Bank, Accounts Receivable, Unbilled Earned Trips, Accounts Payable, Payroll Payable, and Retained Earnings.
      </PageHeader>

      <Card style={{ padding: "16px", marginBottom: "18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-end" }}>
          <div style={{ maxWidth: "220px" }}>
            <Input
              label="Reporting As-Of Date"
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
            />
          </div>
          <Button onClick={loadBalanceSheet} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh Balance Sheet"}
          </Button>
          {data && (
            <Badge tone={data.is_balanced ? "success" : "danger"}>
              {data.is_balanced
                ? "Balanced: Assets = Liabilities + Equity"
                : `Variance Detected: ${fmt(data.variance)}`}
            </Badge>
          )}
        </div>
      </Card>

      {error && (
        <Alert tone="danger" title="Balance Sheet Error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Computing Balance Sheet...">
            Aggregating invoices, payments, fuel expenses, driver settlements, and AP ledgers.
          </EmptyState>
        </Card>
      ) : !data ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState title="No accounting data available">
            Record trips, invoices, or expenses to populate the Balance Sheet.
          </EmptyState>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: "18px" }}>
          <div className="iso-workspace-summary">
            <Card as="article">
              <span>Total Assets</span>
              <strong>{fmt(data.total_assets)}</strong>
            </Card>
            <Card as="article">
              <span>Total Liabilities</span>
              <strong>{fmt(data.total_liabilities)}</strong>
            </Card>
            <Card as="article">
              <span>Total Equity</span>
              <strong>{fmt(data.total_equity)}</strong>
            </Card>
            <Card as="article">
              <span>Liabilities + Equity</span>
              <strong>{fmt(data.liabilities_plus_equity)}</strong>
            </Card>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "18px",
            }}
          >
            <Card style={{ padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                <strong style={{ fontSize: "16px" }}>Assets</strong>
                <Badge tone="info">As of {data.as_of_date}</Badge>
              </div>
              <table className="table table-sm mb-0">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Description</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.assets || []).map((row) => (
                    <tr key={row.code}>
                      <td><code>{row.code}</code></td>
                      <td>{row.name}</td>
                      <td className="text-end fw-semibold">{fmt(row.amount)}</td>
                    </tr>
                  ))}
                  <tr className="table-light fw-bold">
                    <td colSpan={2}>Total Assets</td>
                    <td className="text-end">{fmt(data.total_assets)}</td>
                  </tr>
                </tbody>
              </table>
            </Card>

            <Card style={{ padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                <strong style={{ fontSize: "16px" }}>Liabilities &amp; Equity</strong>
                <Badge tone={data.is_balanced ? "success" : "warning"}>
                  {data.is_balanced ? "Equation Verified" : "Check Entries"}
                </Badge>
              </div>
              <table className="table table-sm mb-0">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Description</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="table-secondary">
                    <td colSpan={3}><strong>Liabilities</strong></td>
                  </tr>
                  {(data.liabilities || []).map((row) => (
                    <tr key={row.code}>
                      <td><code>{row.code}</code></td>
                      <td>{row.name}</td>
                      <td className="text-end fw-semibold">{fmt(row.amount)}</td>
                    </tr>
                  ))}
                  <tr className="table-light fw-semibold">
                    <td colSpan={2}>Total Liabilities</td>
                    <td className="text-end">{fmt(data.total_liabilities)}</td>
                  </tr>

                  <tr className="table-secondary">
                    <td colSpan={3}><strong>Equity</strong></td>
                  </tr>
                  {(data.equity || []).map((row) => (
                    <tr key={row.code}>
                      <td><code>{row.code}</code></td>
                      <td>{row.name}</td>
                      <td className="text-end fw-semibold">{fmt(row.amount)}</td>
                    </tr>
                  ))}
                  <tr className="table-light fw-semibold">
                    <td colSpan={2}>Total Equity</td>
                    <td className="text-end">{fmt(data.total_equity)}</td>
                  </tr>

                  <tr className="table-primary fw-bold">
                    <td colSpan={2}>Total Liabilities &amp; Equity</td>
                    <td className="text-end">{fmt(data.liabilities_plus_equity)}</td>
                  </tr>
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
