import axios from 'axios';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiFileText, FiLock, FiRefreshCw } from 'react-icons/fi';
import { Alert, Badge, Button, EmptyState, Input, Select } from '../../design-system/components';
import { BASE_URL } from '../../config';
import { formatMoney, invoiceBalance, invoiceFilters, invoiceSourceReference, invoiceStatus, invoiceViews, isDate, matchesView, summarizeInvoices, todayDate, validateInvoices } from './invoiceReadModel';
import InvoiceReadyQueue from './InvoiceReadyQueue';
import InvoiceWorkflowPanel from './InvoiceWorkflowPanel';
import './invoices.css';
import RecordInsights from '../../design-system/RecordInsights';

const statusNames = { draft: 'Draft', approved: 'Approved', issued: 'Issued', pending: 'Pending', partial: 'Partially Paid', overdue: 'Overdue', paid: 'Paid', disputed: 'Disputed', voided: 'Voided' };
const statusTones = { paid: 'success', overdue: 'danger', disputed: 'warning', partial: 'warning' };
const pageSize = 12;

function CurrencyAmounts({ currencies, field }) {
  const entries = Object.entries(currencies);
  return entries.length ? entries.map(([currency, totals]) => <span key={currency}>{formatMoney(totals[field].toString(), currency)}</span>) : <span>No issued balances</span>;
}

// Only persisted invoice projections are accepted; order/trip arrays are not invoices.
export function InvoiceDashboard({ records = null, shipments = null, accountId = null, loading = false, error = '', onRefresh, capabilities = null, readyOrders = [], readyError = '', recordedPayments = null, averageDaysToPayment = null, asOf = todayDate() }) {
  const [params, setParams] = useSearchParams();
  const requestedView = params.get('status') || 'all';
  const knownView = invoiceFilters.some(([value]) => value === requestedView);
  const [search, setSearch] = useState('');
  const [customer, setCustomer] = useState('');
  const [type, setType] = useState('all');
  const [currency, setCurrency] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const requestedOrderId = params.get('order_id') || '';
  const requestedTripKey = params.get('trip_key') || '';
  const projection = useMemo(() => {
    if (records === null) return { rows: [], error: '' };
    try {
      if (!isDate(asOf)) throw new Error('A valid financial assessment date is required.');
      return { rows: validateInvoices(records), error: '' };
    } catch (projectionError) {
      return { rows: [], error: projectionError.message };
    }
  }, [records, asOf]);
  useEffect(() => {
    if (!requestedOrderId && !requestedTripKey) return;
    const existing = projection.rows.find(row => row.documentStatus !== 'voided' && ((requestedOrderId && row.sourceIds?.orderIds?.includes(requestedOrderId)) || (requestedTripKey && row.sourceIds?.tripIds?.includes(requestedTripKey))));
    if (existing) setSelectedId(existing.id);
  }, [requestedOrderId, requestedTripKey, projection.rows]);
  const hasData = records !== null && !loading && !error && !projection.error;
  const rows = hasData ? projection.rows : [];
  const rangeError = (from && !isDate(from)) || (to && !isDate(to)) ? 'Enter valid invoice dates.' : from && to && from > to ? 'From date must not follow To date.' : '';
  const filtered = rows.filter(row => knownView && !rangeError && matchesView(row, requestedView, asOf)
    && `${row.number} ${row.customer} ${row.sourceReference || ''} ${invoiceSourceReference(row)}`.toLowerCase().includes(search.trim().toLowerCase())
    && row.customer.toLowerCase().includes(customer.trim().toLowerCase())
    && (type === 'all' || row.type === type) && (currency === 'all' || row.currency === currency)
    && (!from || (row.invoiceDate && row.invoiceDate >= from)) && (!to || (row.invoiceDate && row.invoiceDate <= to)));
  const summary = summarizeInvoices(rows, asOf);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  useEffect(() => { setPage(0); }, [requestedView]);
  const updateFilter = (setter, value) => { setter(value); setPage(0); };
  const changeView = value => {
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete('status'); else next.set('status', value);
    setParams(next);
  };

  return <main className="content-wrapper iso-ui ifm-invoices" data-iso-theme="light">
    <header className="billing-header"><div><p className="billing-eyebrow">IFM / Billing & accounts receivable</p><h1>Invoices</h1><p>One place for controlled billing. Orders and trips are sources, not issued invoices.</p></div><div className="billing-actions">
      <Button variant="secondary" disabled={loading || !onRefresh} onClick={onRefresh}><FiRefreshCw aria-hidden="true" />{loading ? 'Refreshing...' : 'Refresh'}</Button>
      <Button disabled={!hasData || !capabilities?.canDraft} onClick={() => document.getElementById('billing-draft-order')?.focus()} title="Prepare a draft from completed work."><FiFileText aria-hidden="true" />Prepare draft</Button>
    </div></header>
    <div className="billing-boundary"><FiLock aria-hidden="true" /><div><strong>{hasData && capabilities ? 'Account-scoped billing connected' : 'Financial actions locked'}</strong><p>{hasData && capabilities ? 'Prepare a draft, review and issue it, then record received payments. Every saved action is checked against your account and permissions. CAD and USD remain separate.' : 'No authorized invoice ledger is connected. Operational records are never converted into issued invoices or payment evidence.'}</p></div></div>
    <section className="billing-summary" aria-label="Invoice summary">
      {[
        ['Total Outstanding', hasData ? <CurrencyAmounts currencies={summary.currencies} field="outstanding" /> : 'Unavailable', 'Issued AR balances, separated by currency'],
        ['Overdue Amount', hasData ? <CurrencyAmounts currencies={summary.currencies} field="overdue" /> : 'Unavailable', `Past due with an unpaid balance as of ${asOf}`],
        ['Pending Invoices', hasData ? String(summary.pending) : 'Unavailable', 'Issued invoices with an outstanding balance'],
        ['Recorded Payments This Month', recordedPayments === null ? 'Unavailable' : Object.keys(recordedPayments).length ? Object.entries(recordedPayments).map(([currency, total]) => <span key={currency}>{formatMoney(total, currency)}</span>) : 'No recorded payments', 'Dated IFM payment entries; legacy opening balances excluded'],
        ['Draft Invoices', hasData ? String(summary.drafts) : 'Unavailable', 'Prepared, not issued'],
        ['Average Days to Payment', averageDaysToPayment === null ? 'Not measurable' : `${averageDaysToPayment} days`, averageDaysToPayment === null ? 'Complete issue and payment dates required' : 'Average of fully paid invoices in the loaded ledger'],
      ].map(([label, value, help]) => <div className="billing-stat" key={label} aria-label={label}><span>{label}</span><strong>{value}</strong><small>{help}</small></div>)}
    </section>
    {hasData && capabilities && <InvoiceWorkflowPanel records={rows} capabilities={capabilities} readyOrders={readyOrders} readyError={readyError} initialOrderId={requestedOrderId} initialTripKey={requestedTripKey} selectedId={selectedId} onSelect={setSelectedId} onRefresh={onRefresh} />}
    {(!capabilities || shipments !== null) && <InvoiceReadyQueue shipments={loading || error ? null : shipments} accountId={accountId} />}
    {(error || projection.error) && <Alert tone="danger" title="Invoice data unavailable">{error || projection.error}</Alert>}
    <RecordInsights title="Invoice analytics" getDate={row=>row.invoice_date} dateLabel="Invoice documents by recorded date" rows={filtered} unavailable={!hasData || !knownView || Boolean(rangeError)} loading={loading} getCategory={row => statusNames[invoiceStatus(row, asOf)] || invoiceStatus(row, asOf)} secondaryLabel="Invoice currency · document counts" getSecondary={row => row.currency} scope="Filtered documents from the loaded authorized ledger. Charts show document counts; currencies and balances are never added together." workflow={['Draft','Approval','Issue invoice','Payment reconciliation','Balance review']} />
    {!knownView && <Alert tone="danger" title="Unknown invoice view">Choose a supported invoice view. No status is inferred from an invalid link.</Alert>}
    <nav className="billing-views" aria-label="Invoice views">{invoiceViews.map(([value, label]) => <Link key={value} to={value === 'all' ? '/invoices' : `/invoices?status=${value}`} aria-current={requestedView === value ? 'page' : undefined}>{label}</Link>)}</nav>
    <section className="billing-ledger" aria-labelledby="invoice-ledger-title">
      <div className="billing-ledger-header"><div><p className="billing-eyebrow">Controlled receivables</p><h2 id="invoice-ledger-title">{invoiceFilters.find(([value]) => value === requestedView)?.[1] || 'Select an invoice view'}</h2></div><p>CAD and USD are never combined. Credit notes are separate documents.</p></div>
      <div className="billing-filters">
        <Input label="Search invoices" type="search" value={search} placeholder="Invoice, customer or source reference" onChange={event => updateFilter(setSearch, event.target.value)} />
        <Input label="Customer filter" value={customer} onChange={event => updateFilter(setCustomer, event.target.value)} />
        <Select label="Invoice type" value={type} onChange={event => updateFilter(setType, event.target.value)}><option value="all">All types</option><option value="broker_order">Broker Order</option><option value="carrier_trip">Carrier Trip</option></Select>
        <Select label="Invoice status" value={knownView ? requestedView : ''} onChange={event => changeView(event.target.value)}>{!knownView && <option value="" disabled>Unknown view</option>}{invoiceFilters.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</Select>
        <Select label="Currency" value={currency} onChange={event => updateFilter(setCurrency, event.target.value)}><option value="all">All currencies (separate totals)</option><option value="CAD">CAD</option><option value="USD">USD</option></Select>
        <Input type="date" label="From invoice date" value={from} onChange={event => updateFilter(setFrom, event.target.value)} />
        <Input type="date" label="To invoice date" value={to} onChange={event => updateFilter(setTo, event.target.value)} />
      </div>
      {rangeError && <Alert tone="danger" title="Date range">{rangeError}</Alert>}
      <p className="billing-count" role="status">{loading ? 'Verifying invoice access...' : hasData ? `${filtered.length} matching documents / ${rows.length} loaded. Summary covers the loaded authorized ledger, not this filtered page.` : 'No verified invoice records loaded. Totals are unavailable, not zero.'}</p>
      <div className="billing-table-wrap"><table className="billing-table"><caption className="billing-sr-only">Invoice documents with separate currency, payment balance and lifecycle labels</caption><thead><tr>{['Invoice #', 'Type', 'Customer', 'OrderID / TripID / RouteID', 'Invoice Date', 'Due Date', 'Amount', 'Paid', 'Credits', 'Balance', 'Status', 'Actions'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>
        {visible.map(row => {
          const status = invoiceStatus(row, asOf);
          const receivable = row.documentKind === 'invoice' && row.documentStatus === 'issued';
          return <tr key={row.id}><th scope="row">{row.number}{row.documentKind === 'credit_note' && <small>Credit note</small>}</th><td>{row.type === 'broker_order' ? 'Broker Order' : 'Carrier Trip'}</td><td>{row.customer || 'Unavailable'}</td><td>{invoiceSourceReference(row)}</td><td>{row.invoiceDate || 'Not issued'}</td><td>{row.dueDate || 'Unavailable'}</td><td>{formatMoney(row.totalMinor, row.currency)}</td><td>{receivable ? formatMoney(row.paidMinor, row.currency) : 'Not applicable'}</td><td>{receivable ? formatMoney(row.creditsMinor, row.currency) : 'Not applicable'}</td><td>{receivable ? formatMoney(invoiceBalance(row).toString(), row.currency) : 'Not a receivable'}</td><td><Badge tone={statusTones[status] || 'neutral'}>{statusNames[status]}</Badge>{row.disputed && status !== 'disputed' && <small>Disputed</small>}</td><td><Button variant="secondary" disabled={!capabilities} aria-label={capabilities ? `Manage ${row.number}` : undefined} onClick={() => setSelectedId(row.id)}>{capabilities ? 'Manage' : 'View / Edit / PDF / Payment'}</Button></td></tr>;
        })}
        {!visible.length && <tr><td colSpan={12}>{loading ? <EmptyState loading title="Loading invoice access" /> : <EmptyState title={hasData ? 'No matching invoices' : 'Invoice ledger not connected'}>{hasData ? 'Adjust the selected view or filters.' : 'No order or trip is automatically issued, marked paid or presented as an invoice.'}</EmptyState>}</td></tr>}
      </tbody></table></div>
      {hasData && <nav className="billing-pagination" aria-label="Invoice pages"><Button variant="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous page</Button><span>Page {currentPage + 1} of {pages}</span><Button variant="secondary" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Next page</Button></nav>}
    </section>
    <section className="billing-foundations" aria-label="Billing boundaries"><article><h2>Broker order / Carrier trip</h2><p>Each receivable needs a verified source, bill-to party and approved charges. A shared shipment must not create duplicate customer revenue. Carrier bills remain accounts payable.</p></article><article><h2>Route evidence, not billing authority</h2><p>PTV planned mileage, actual distance and contractual billable miles are different. Tolls and estimated operating costs are never automatically invoiced.</p></article><article><h2>SIS Billing & Collections</h2><p>Future functionality. No autonomous invoice issuance, payment adjustment, reminder email or collection action is enabled.</p></article></section>
  </main>;
}

export default function Invoices() {
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState({ loading: true, error: '', records: null, capabilities: null, readyOrders: [], readyError: '' });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, error: '', records: null, capabilities: null, readyOrders: [], readyError: '' });
    async function load() {
      try {
        const { data } = await axios.get(`${BASE_URL}api/invoices`, { withCredentials: true, signal: controller.signal });
        if (data?.status !== true || !Array.isArray(data.invoices)) throw new Error('An authorized invoice ledger projection is unavailable. Operational rows are withheld.');
        validateInvoices(data.invoices);
        const capabilities = data.capabilities && ['canDraft','canIssue','canRecordPayment','canVoid','canDownloadPdf'].every(key => typeof data.capabilities[key] === 'boolean') ? data.capabilities : null;
        if (controller.signal.aborted) return;
        setState({ loading: false, error: '', records: data.invoices, capabilities, recordedPayments: data.recordedPaymentsThisMonth || null, averageDaysToPayment: Number.isInteger(data.averageDaysToPayment) ? data.averageDaysToPayment : null, readyOrders: [], readyError: '' });
        if (capabilities?.canDraft) {
          try {
            const ready = await axios.get(`${BASE_URL}api/invoices/ready-orders`, { withCredentials: true, signal: controller.signal });
            if (ready.data.status !== true || !Array.isArray(ready.data.orders)) throw new Error('Completed order list is unavailable.');
            if (!controller.signal.aborted) setState(current => ({ ...current, readyOrders: ready.data.orders }));
          } catch (readyFailure) {
            if (!controller.signal.aborted) setState(current => ({ ...current, readyError: readyFailure.response?.data?.message || readyFailure.message }));
          }
        }
      } catch (failure) {
        if (!controller.signal.aborted) setState({ loading: false, error: failure.response?.data?.message || failure.message || 'Could not load invoices.', records: null, capabilities: null, readyOrders: [], readyError: '' });
      }
    }
    load();
    return () => controller.abort();
  }, [refresh]);
  return <InvoiceDashboard {...state} onRefresh={() => setRefresh(value => value + 1)} />;
}
