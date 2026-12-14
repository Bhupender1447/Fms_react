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

export default function GeneralLedger({ defaultTab = "ledger" }) {
  const [tab, setTab] = useState(defaultTab);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountFilter, setAccountFilter] = useState("");
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/accounting/ledger`, {
        params: { from_date: fromDate, to_date: toDate },
        withCredentials: true,
      });
      if (res.data?.status === false) {
        setError(res.data?.message || "Failed to load General Ledger.");
      } else {
        setPayload(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load General Ledger & Trial Balance.");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const coa = payload?.chart_of_accounts || [];
  const tb = payload?.trial_balance || { rows: [], total_debits: 0, total_credits: 0, is_balanced: true };
  const entries = (payload?.general_ledger || []).filter((e) => {
    if (!accountFilter) return true;
    return e.debit_account === accountFilter || e.credit_account === accountFilter;
  });

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 540, padding: "20px" }}>
      <PageHeader
        eyebrow="Finance & Reporting"
        title="General Ledger, Trial Balance & Chart of Accounts"
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/accounting" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Overview
            </Link>
            <Link to="/accounting/balance-sheet" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Balance Sheet
            </Link>
            <Link to="/accounting/profit-loss" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Profit &amp; Loss
            </Link>
          </div>
        }
      >
        Double-entry journal postings synchronized across Customer Invoices, Payments, Fuel Purchases, Maintenance Bills, and Driver Settlements.
      </PageHeader>

      <Card style={{ padding: "16px", marginBottom: "18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-end" }}>
          <Input label="From Date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input label="To Date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Button onClick={loadLedger} disabled={loading}>
            {loading ? "Loading..." : "Refresh Ledger"}
          </Button>
          <Badge tone={tb.is_balanced ? "success" : "danger"}>
            Trial Balance: Debits {fmt(tb.total_debits)} / Credits {fmt(tb.total_credits)}
          </Badge>
        </div>
      </Card>

      <div className="btn-group mb-3">
        <button type="button" className={`btn ${tab === "ledger" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("ledger")}>
          General Ledger ({entries.length})
        </button>
        <button type="button" className={`btn ${tab === "trial" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("trial")}>
          Trial Balance ({(tb.rows || []).length})
        </button>
        <button type="button" className={`btn ${tab === "coa" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("coa")}>
          Chart of Accounts ({coa.length})
        </button>
      </div>

      {error && <Alert tone="danger" title="Ledger Error">{error}</Alert>}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Loading general ledger & accounts..." />
        </Card>
      ) : tab === "trial" ? (
        <Card style={{ padding: "18px" }}>
          <div className="table-responsive">
            <table className="table table-sm table-bordered mb-0">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Account Name</th>
                  <th>Type</th>
                  <th className="text-end">Total Debits</th>
                  <th className="text-end">Total Credits</th>
                  <th className="text-end">Net Balance</th>
                </tr>
              </thead>
              <tbody>
                {(tb.rows || []).map((r) => (
                  <tr key={r.code}>
                    <td><code>{r.code}</code></td>
                    <td>{r.name}</td>
                    <td><Badge tone="neutral">{r.type}</Badge></td>
                    <td className="text-end">{fmt(r.debit)}</td>
                    <td className="text-end">{fmt(r.credit)}</td>
                    <td className="text-end fw-semibold">{fmt(r.net_balance)}</td>
                  </tr>
                ))}
                <tr className="table-primary fw-bold">
                  <td colSpan={3}>Totals ({tb.is_balanced ? "Balanced" : "Out of Balance"})</td>
                  <td className="text-end">{fmt(tb.total_debits)}</td>
                  <td className="text-end">{fmt(tb.total_credits)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === "coa" ? (
        <Card style={{ padding: "18px" }}>
          <div className="table-responsive">
            <table className="table table-sm table-bordered mb-0">
              <thead>
                <tr>
                  <th>Account Code</th>
                  <th>Account Title</th>
                  <th>Category</th>
                  <th>Normal Balance</th>
                  <th className="text-end">Current Balance</th>
                </tr>
              </thead>
              <tbody>
                {coa.map((acc) => (
                  <tr key={acc.code}>
                    <td><code>{acc.code}</code></td>
                    <td className="fw-semibold">{acc.name}</td>
                    <td><Badge tone="info">{acc.type}</Badge></td>
                    <td>{acc.normal_balance}</td>
                    <td className="text-end fw-semibold">{fmt(acc.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card style={{ padding: "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
            <strong>Journal Postings</strong>
            <select
              className="form-select form-select-sm"
              style={{ maxWidth: 300 }}
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
            >
              <option value="">All Accounts</option>
              {coa.map((acc) => (
                <option key={acc.code} value={acc.code}>
                  {acc.code} — {acc.name}
                </option>
              ))}
            </select>
          </div>
          {entries.length === 0 ? (
            <EmptyState title="No ledger transactions in selected period" />
          ) : (
            <div className="table-responsive">
              <table className="table table-sm table-striped mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Description</th>
                    <th>Debit Account</th>
                    <th>Credit Account</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, idx) => (
                    <tr key={`${entry.source_type}-${entry.source_id}-${idx}`}>
                      <td>{entry.date}</td>
                      <td><Badge tone="neutral">{entry.source_type}</Badge></td>
                      <td>{entry.description}</td>
                      <td><code>{entry.debit_account}</code> {entry.debit_account_name}</td>
                      <td><code>{entry.credit_account}</code> {entry.credit_account_name}</td>
                      <td className="text-end fw-semibold">{fmt(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
