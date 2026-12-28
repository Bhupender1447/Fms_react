import InvoiceEmailPanel from './InvoiceEmailPanel';
import axios from 'axios';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Input, Select } from '../../design-system/components';
import { BASE_URL } from '../../config';
import { formatMoney, invoiceBalance, todayDate } from './invoiceReadModel';

function newRequestKey() {
  return window.crypto?.randomUUID?.() || `ifm-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
const errorMessage = error => error.response?.data?.message || error.message || 'Could not save invoice changes.';
function defaultDueDate() { const date = new Date(`${todayDate()}T12:00:00`); date.setDate(date.getDate() + 30); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }

export default function InvoiceWorkflowPanel({ records, readyOrders = [], readyError = '', initialOrderId = '', initialTripKey = '', capabilities, selectedId, onSelect, onRefresh }) {
  const [orderId, setOrderId] = useState(initialOrderId);
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayDate);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showTplManager, setShowTplManager] = useState(false);
  const [tplDraft, setTplDraft] = useState({
    name: '',
    layout_style: 'classic',
    accent_color: '#1e3a8a',
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    logo_url: '',
    payment_terms: 'Net 30 days. Reference Invoice # when remitting.',
    footer_text: 'Thank you for your business.',
    show_carrier_info: true,
    show_trip_details: true,
    show_load_description: true,
    is_default: false,
  });
  const manageHeading = useRef(null);
  const requestKey = useRef(newRequestKey());
  const inFlight = useRef(false);
  const choices = initialTripKey ? readyOrders.filter(order => order.tripId === initialTripKey) : readyOrders;
  useEffect(() => {
    if (initialOrderId) setOrderId(initialOrderId);
    else if (initialTripKey) { const linked = readyOrders.filter(order => order.tripId === initialTripKey); setOrderId(linked.length === 1 ? linked[0].id : ''); }
  }, [initialOrderId, initialTripKey, readyOrders]);
  const loadTemplates = () => {
    axios.get(`${BASE_URL}api/invoice-templates`, { withCredentials: true })
      .then(({ data }) => {
        if (data?.status && Array.isArray(data.templates)) {
          setTemplates(data.templates);
        }
      })
      .catch(() => {});
  };
  useEffect(() => {
    loadTemplates();
  }, []);
  const selected = records?.find(row => row.id === selectedId);
  useEffect(() => {
    if (selected?.templateId) {
      setSelectedTemplateId(String(selected.templateId));
    } else if (templates.length) {
      const def = templates.find(t => Number(t.is_default) === 1) || templates[0];
      setSelectedTemplateId(def ? String(def.id) : '');
    }
  }, [selected, templates]);
  useEffect(() => { if (selectedId) { manageHeading.current?.focus({ preventScroll: true }); manageHeading.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' }); } }, [selectedId]);
  useEffect(() => { requestKey.current = newRequestKey(); setAmount(''); setReference(''); setReason(''); setError(''); setDueDate(defaultDueDate()); setPaymentDate(todayDate()); }, [selectedId]);
  useEffect(() => {
    if (!selectedId) { setHistory(null); return undefined; }
    const controller = new AbortController(); setHistory(null); setHistoryError('');
    axios.get(`${BASE_URL}api/invoices/${encodeURIComponent(selectedId)}`, { withCredentials: true, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) { if (data.status !== true || !Array.isArray(data.payments)) throw new Error('Payment history is unavailable.'); setHistory(data); } })
      .catch(failure => { if (!controller.signal.aborted) setHistoryError(errorMessage(failure)); });
    return () => controller.abort();
  }, [selectedId, records]);
  const save = async (path, body, message, afterSave) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await axios.post(`${BASE_URL}api/invoices/${path}`, body, { withCredentials: true });
      if (data.status !== true || !data.invoice) throw new Error(data.message || 'Invoice change was not confirmed.');
      setNotice(data.duplicate ? 'This request was already saved. No duplicate was created.' : message);
      afterSave?.(); if (path === 'draft') onSelect(data.invoice.id); onRefresh();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const download = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const tplQuery = selectedTemplateId ? `?template_id=${encodeURIComponent(selectedTemplateId)}` : '';
      const response = await axios.get(`${BASE_URL}api/invoices/${encodeURIComponent(selected.id)}/pdf${tplQuery}`, { withCredentials: true, responseType: 'blob' });
      if (!response.headers?.['content-type']?.includes('application/pdf')) throw new Error('The server did not return an invoice PDF.');
      const url = URL.createObjectURL(response.data); const link = document.createElement('a'); link.href = url; link.download = `${selected.number}.pdf`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const assignInvoiceTemplate = async (tplId) => {
    setSelectedTemplateId(tplId);
    if (!selected) return;
    try {
      const { data } = await axios.post(`${BASE_URL}api/invoices/${encodeURIComponent(selected.id)}/template`, { template_id: Number(tplId) }, { withCredentials: true });
      if (data?.status) {
        setNotice(`Invoice template saved for ${selected.number}.`);
        onRefresh();
      }
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };
  const setCompanyDefaultTemplate = async (tplId) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await axios.post(`${BASE_URL}api/invoice-templates/${encodeURIComponent(tplId)}/default`, {}, { withCredentials: true });
      if (data?.status) {
        setNotice(data.message || 'Default invoice template updated.');
        loadTemplates();
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally { setBusy(false); }
  };
  const saveNewTemplate = async (event) => {
    event.preventDefault();
    if (!tplDraft.name.trim()) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await axios.post(`${BASE_URL}api/invoice-templates`, tplDraft, { withCredentials: true });
      if (data?.status) {
        setNotice(data.message || 'Invoice template saved.');
        setTplDraft((p) => ({ ...p, name: '' }));
        loadTemplates();
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally { setBusy(false); }
  };
  return <section className="billing-ledger billing-workflow" aria-label="Invoice workflow" aria-busy={busy}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
      <h2>Prepare & manage invoices</h2>
      <Button variant="secondary" type="button" onClick={() => setShowTplManager(v => !v)}>
        {showTplManager ? 'Hide Invoice Templates Settings' : `Invoice Templates (${templates.length})`}
      </Button>
    </div>
    {showTplManager && (
      <div className="billing-action-form" style={{ background: '#f8fafc', padding: 14, borderRadius: 8, marginBottom: 14 }}>
        <h3>Company Invoice Formats &amp; Default Template</h3>
        <p>Select the company default format or add custom branded invoice templates.</p>
        {templates.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 12 }}>
            {templates.map(tpl => (
              <div key={tpl.id} style={{ background: '#fff', border: Number(tpl.is_default) === 1 ? `2px solid ${tpl.accent_color || '#1e3a8a'}` : '1px solid #cbd5e1', borderRadius: 8, padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{tpl.name}</strong>
                  <span style={{ fontSize: 11, background: tpl.accent_color || '#1e3a8a', color: '#fff', padding: '2px 6px', borderRadius: 999 }}>{tpl.layout_style}</span>
                </div>
                <div style={{ fontSize: 12, color: '#475569', margin: '4px 0 8px' }}>{tpl.description || tpl.company_name || 'Custom template'}</div>
                {Number(tpl.is_default) === 1 ? (
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>Company Default</span>
                ) : (
                  <Button type="button" variant="secondary" disabled={busy} onClick={() => setCompanyDefaultTemplate(tpl.id)}>Set Default</Button>
                )}
              </div>
            ))}
          </div>
        )}
        <form onSubmit={saveNewTemplate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, alignItems: 'end' }}>
          <Input label="New template name" value={tplDraft.name} onChange={e => setTplDraft(p => ({ ...p, name: e.target.value }))} placeholder="Client Custom Format" required />
          <Select label="Layout style" value={tplDraft.layout_style} onChange={e => setTplDraft(p => ({ ...p, layout_style: e.target.value }))}>
            <option value="classic">Executive Classic</option>
            <option value="modern">Modern Freight</option>
            <option value="detailed">Detailed Logistics</option>
          </Select>
          <Input label="Company header name" value={tplDraft.company_name} onChange={e => setTplDraft(p => ({ ...p, company_name: e.target.value }))} placeholder="Isovia Freight" />
          <Input label="Accent hex color" value={tplDraft.accent_color} onChange={e => setTplDraft(p => ({ ...p, accent_color: e.target.value }))} />
          <Input label="Logo image URL (optional)" value={tplDraft.logo_url} onChange={e => setTplDraft(p => ({ ...p, logo_url: e.target.value }))} placeholder="https://..." />
          <Input label="Payment terms" value={tplDraft.payment_terms} onChange={e => setTplDraft(p => ({ ...p, payment_terms: e.target.value }))} />
          <Button type="submit" disabled={busy || !tplDraft.name.trim()}>Save New Template</Button>
        </form>
      </div>
    )}
    {error && <Alert tone="danger" title="Invoice action failed">{error}</Alert>}
    {notice && <p role="status" className="billing-success">{notice}</p>}
    {capabilities.canDraft && <form className="billing-action-form" onSubmit={event => { event.preventDefault(); save('draft', { order_id: orderId }, 'Draft prepared. Review it before issuing.', () => setOrderId('')); }}>
      <h3>Invoice-ready orders and trips</h3>
      <p>Billing amounts are copied from the saved order. A draft does not create a receivable until you issue it.</p>
      {initialTripKey && <p>Billing review for trip {initialTripKey}. Select its linked order; no document is issued automatically.</p>}
      {readyError && <Alert tone="warning" title="Invoice-ready list unavailable">{readyError} You can enter a known order ID below.</Alert>}
      {choices.length > 0 && <Select label="Invoice-ready work" value={choices.some(order => order.id === orderId) ? orderId : ''} onChange={event => setOrderId(event.target.value)}><option value="">Choose a finished order or trip</option>{choices.map(order => <option key={order.id} value={order.id}>Order {order.id} - {order.customer} - {order.currency} {order.total}{order.completionSource === 'TRIP' ? ' - Trip completed' : ' - Order completed'}</option>)}</Select>}
      {!readyError && !choices.length && <p>No unbilled finished orders or linked trips were found in the latest 100 candidates.</p>}
      <Input id="billing-draft-order" label="Order ID to invoice" inputMode="numeric" pattern="[0-9]+" value={orderId} onChange={event => setOrderId(event.target.value)} required />
      <Button type="submit" disabled={busy || !orderId}>Prepare draft</Button>
    </form>}
    {selected && <div className="billing-manage" aria-label={`Manage ${selected.number}`}>
      <div className="billing-manage-heading"><h3 ref={manageHeading} tabIndex={-1}>{selected.number}</h3><Button variant="secondary" disabled={busy} onClick={() => onSelect(null)}>Close invoice</Button></div>
      <p>{selected.customer} - {selected.currency} - {selected.documentStatus === 'issued' ? `Balance ${formatMoney(invoiceBalance(selected).toString(), selected.currency)}` : selected.documentStatus}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', marginBottom: 10 }}>
        {templates.length > 0 && (
          <Select label="Invoice PDF Template" value={selectedTemplateId} onChange={e => assignInvoiceTemplate(e.target.value)}>
            {templates.map(t => (
              <option key={t.id} value={String(t.id)}>{t.name}{Number(t.is_default) === 1 ? ' (Default)' : ''}</option>
            ))}
          </Select>
        )}
        {capabilities.canDownloadPdf && (
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setPreviewOpen(v => !v)}>{previewOpen ? 'Hide PDF Preview' : 'Preview PDF'}</Button>
            <Button variant="secondary" disabled={busy} onClick={download}>Download PDF</Button>
          </>
        )}
      </div>
      {previewOpen && capabilities.canDownloadPdf && (
        <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden', marginBottom: 12 }}>
          <iframe
            title={`Preview ${selected.number}`}
            src={`${BASE_URL}api/invoices/${encodeURIComponent(selected.id)}/pdf?preview=1${selectedTemplateId ? `&template_id=${encodeURIComponent(selectedTemplateId)}` : ''}`}
            style={{ width: '100%', height: 520, border: 0 }}
          />
        </div>
      )}
      {capabilities.canIssue && ['draft', 'approved'].includes(selected.documentStatus) && <form className="billing-action-form" onSubmit={event => { event.preventDefault(); save(`${selected.id}/issue`, { due_date: dueDate }, 'Invoice issued.'); }}>
        <h4>Review and issue</h4><p>Issuing confirms the saved billing total of {formatMoney(selected.totalMinor, selected.currency)}.</p>
        <Input label="Invoice due date" type="date" value={dueDate} min={todayDate()} required onChange={event => setDueDate(event.target.value)} />
        <Button type="submit" disabled={busy}>Issue invoice</Button>
      </form>}
      {capabilities.canRecordPayment && selected.documentStatus === 'issued' && !selected.disputed && invoiceBalance(selected) > 0n && <form className="billing-action-form" onSubmit={event => { event.preventDefault(); save(`${selected.id}/payment`, { amount, payment_date: paymentDate, reference, request_key: requestKey.current }, 'Payment recorded.', () => { requestKey.current = newRequestKey(); setAmount(''); setReference(''); }); }}>
        <h4>Record a received payment</h4><p>Record money already received. This action does not charge a bank account or card.</p>
        <Input label="Payment amount" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required value={amount} onChange={event => { setAmount(event.target.value); requestKey.current = newRequestKey(); }} />
        <Input label="Payment date" type="date" min={selected.invoiceDate} max={todayDate()} required value={paymentDate} onChange={event => { setPaymentDate(event.target.value); requestKey.current = newRequestKey(); }} />
        <Input label="Payment reference" maxLength={120} value={reference} onChange={event => { setReference(event.target.value); requestKey.current = newRequestKey(); }} />
        <Button type="submit" disabled={busy}>Record payment</Button>
      </form>}
      <InvoiceEmailPanel invoiceId={selected.id}/>
      {history?.accessorial_lines?.length > 0 && <section role="region" aria-label="Approved accessorial invoice lines"><h4>Approved accessorial invoice lines</h4><ul>{history.accessorial_lines.map(line=><li key={line.id}>{line.quantity_label} - {formatMoney(String(line.amount_minor),line.currency)} + tax {formatMoney(String(line.tax_minor),line.currency)}</li>)}</ul></section>}
      <h4>Recorded payment history</h4>
      {historyError ? <Alert tone="warning" title="History unavailable">{historyError}</Alert> : history ? (history.payments.length ? <ul>{history.payments.map(payment => <li key={payment.id}>{payment.payment_date} - {formatMoney(String(payment.amount_minor), selected.currency)}{payment.reference ? ` - ${payment.reference}` : ''}</li>)}</ul> : <p>No payment entries recorded in this ledger.</p>) : <p role="status">Loading payment history...</p>}
      {capabilities.canVoid && selected.documentStatus !== 'voided' && selected.paidMinor === '0' && selected.creditsMinor === '0' && <form className="billing-action-form" onSubmit={event => { event.preventDefault(); save(`${selected.id}/void`, { reason }, 'Invoice voided.'); }}>
        <h4>Void an unpaid invoice</h4><Input label="Void reason" required maxLength={250} value={reason} onChange={event => setReason(event.target.value)} /><Button type="submit" variant="secondary" disabled={busy || !reason.trim()}>Void invoice</Button>
      </form>}
    </div>}
  </section>;
}
