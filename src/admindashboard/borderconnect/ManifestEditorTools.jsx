import React from 'react';
import { Alert, Button, Input, Select } from '../../design-system/components';

export default function ManifestEditorTools({ editor }) {
  const e = editor;
  const trip = e.sources?.trips.find(row => String(row.id) === e.tripId);
  const documents = (e.sources?.documents || []).filter(row => String(row.order_id) === e.orderId || (trip && [String(trip.id), trip.tmsTriptId].includes(String(row.trip_id))));
  return <section aria-label="Manifest source and saved draft">
    {(e.contextError || e.error) && <Alert tone="danger" title="Manifest unavailable">{e.contextError || e.error}</Alert>}
    {e.notice && <p role="status">{e.notice}</p>}
    <div className="customs-form-grid">
      <Select label="Company account" value={e.account} disabled={e.busy} onChange={event => e.setAccount(event.target.value)}><option value="">Choose a company</option>{e.accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</Select>
      <Input label="Manifest number" value={e.number} maxLength={100} disabled={e.busy} onChange={event => e.setNumber(event.target.value)} />
      <Select label="IFM order" value={e.orderId} disabled={e.busy} onChange={event => e.setOrderId(event.target.value)}><option value="">Choose an owned order</option>{e.sources?.orders.map(row => <option key={row.id} value={row.id}>{row.customer_orderno || `Order ${row.id}`} / {row.tmsTriptId || 'No linked trip'}</option>)}</Select>
      <Select label="IFM trip" value={e.tripId} disabled={e.busy} onChange={event => e.setTripId(event.target.value)}><option value="">Choose an owned trip</option>{e.sources?.trips.map(row => <option key={row.id} value={row.id}>{row.tmsTriptId}</option>)}</Select>
    </div>
    <div className="customs-actions"><Button variant="secondary" disabled={e.busy || !e.orderId || !e.tripId} onClick={e.autofill}>Load available IFM information</Button><Button disabled={e.busy || !e.sources?.can_write || !e.number || !e.orderId || !e.tripId} onClick={e.save}>{e.busy ? 'Saving…' : 'Save manifest draft'}</Button>
      {e.record && <a className="iso-button iso-button--secondary" href={`/customs/review?account_id=${encodeURIComponent(e.account)}&manifest=${e.record.id}`}>Review saved manifest</a>}
    </div>
    <h3>Linked original customs documents</h3>
    <ul className="customs-document-list">{documents.map(row => <li key={row.id}><label><input type="checkbox" checked={e.documentIds.includes(String(row.id))} disabled={e.busy} onChange={event => e.setDocumentIds(current => event.target.checked ? [...current, String(row.id)] : current.filter(id => id !== String(row.id)))} />{row.original_name} / {row.type} / OCR {row.ocr_status}</label></li>)}</ul>
    {!documents.length && <p>Upload and link originals in <a href="/custompage">Customs Paperwork</a>, then reload this page.</p>}
    <p>Only confirmed company-owned records are selectable. The most recent {e.sources?.selection_limit || 500} records are offered. Unresolved legacy ownership is never assigned automatically.</p>
    {e.record && <p>Saved manifest #{e.record.id} / revision {e.record.revision} / {e.record.state}. Acceptance is not customs clearance.</p>}
  </section>;
}
