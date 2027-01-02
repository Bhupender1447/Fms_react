import { useSearchParams } from 'react-router-dom';
import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Alert, Button, EmptyState, Input, Select } from '../../design-system/components';
import { BASE_URL } from '../../config';
import CustomsPageHeader from './CustomsPageHeader';
import { useCustomsAccount } from './useCustomsWorkspace';
import { customsError, customsRequest, newCustomsKey } from './customsApi';

const fields = [['brokerName', 'Customs broker'], ['brokerPhone', 'Broker phone'], ['brokerEmail', 'Broker email'], ['carrierName', 'Carrier'], ['carrierContact', 'Carrier contact'], ['carrierEmail', 'Carrier email'], ['driverFirstName', 'Driver first name'], ['driverLastName', 'Driver last name'], ['driverPhone', 'Driver phone'], ['dispatchPhone', 'Dispatch phone'], ['truckNumber', 'Truck'], ['trailerNumber', 'Trailer'], ['tripNumber', 'Trip number'], ['estimatedArrivalDateTime', 'Estimated border arrival'], ['shipmentControlNumber', 'PARS / PAPS reference'], ['shipperName', 'Shipper'], ['shipperAddress', 'Pickup address'], ['consigneeName', 'Consignee'], ['consigneeAddress', 'Delivery address'], ['notes', 'Notes']];
export default function CoverSheetWorkspace() {
  const context = useCustomsAccount();
  const [query] = useSearchParams();
  const requestedOrder = query.get('order_id') || '', requestedTrip = query.get('trip_id') || '';
  const [rows, setRows] = useState([]), [sources, setSources] = useState(null), [selected, setSelected] = useState(null), [values, setValues] = useState({}), [order, setOrder] = useState(''), [trip, setTrip] = useState(''), [direction, setDirection] = useState('CA_US');
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [refresh, setRefresh] = useState(0), [preview, setPreview] = useState(''), [recipient, setRecipient] = useState(''), [draft, setDraft] = useState('');
  const gate = useRef(false), receipt = useRef(null), generation = useRef(0), iframe = useRef(null);
  useEffect(() => {
    const controller = new AbortController(); generation.current++;
    setRows([]); setSelected(null); setValues({}); setOrder(''); setTrip(''); setPreview(''); setRecipient(''); setDraft(''); setError(''); setSources(null);
    if (!context.account) return () => controller.abort();
    Promise.all([customsRequest('covers', { accountId: context.account, signal: controller.signal }), customsRequest('sources', { accountId: context.account, signal: controller.signal })]).then(([covers, source]) => { if (!controller.signal.aborted) { setRows(covers.covers); setSources(source); setOrder(source.orders.some(row => String(row.id) === requestedOrder) ? requestedOrder : ''); setTrip(source.trips.some(row => String(row.id) === requestedTrip) ? requestedTrip : ''); } }).catch(failure => { if (!controller.signal.aborted) setError(customsError(failure)); });
    return () => controller.abort();
  }, [context.account, refresh, requestedOrder, requestedTrip]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const choose = row => {
    generation.current++; setSelected(row); setOrder(row ? String(row.order_id) : ''); setTrip(row ? String(row.trip_id) : ''); setDirection(row?.direction || 'CA_US'); setValues(row ? JSON.parse(row.fields_json) : {}); setPreview(''); setDraft(''); setRecipient(row ? JSON.parse(row.fields_json).brokerEmail || '' : ''); setNotice('');
  };
  async function run(action) {
    if (gate.current || !context.account) return;
    gate.current = true; setBusy(true); setError(''); const version = generation.current;
    try {
      if (action === 'load') {
        const response = await axios.get(`${BASE_URL}api/customs/sources`, { withCredentials: true, params: { account_id: context.account, order_id: order, trip_id: trip } });
        if (response.data.status !== true || String(response.data.account_id) !== context.account || !response.data.source) throw new Error('The cover-sheet source could not be verified.');
        if (version === generation.current) {
          const contacts = response.data.routing_contacts;
          const brokers = Array.isArray(contacts?.customs_brokers) ? contacts.customs_brokers : [];
          const broker = brokers.find(row => row.direction === direction && (row.emails?.length || row.paps_emails?.length || row.pars_emails?.length))
            || brokers.find(row => row.emails?.length || row.paps_emails?.length || row.pars_emails?.length)
            || brokers[0];
          const email = direction === 'CA_US'
            ? broker?.paps_emails?.[0] || broker?.emails?.[0] || ''
            : broker?.pars_emails?.[0] || broker?.emails?.[0] || '';
          setValues(current => ({
            ...current,
            ...response.data.source.fields,
            ...(broker?.name ? { brokerName: broker.name } : {}),
            ...(broker?.phone ? { brokerPhone: broker.phone } : {}),
            ...(email ? { brokerEmail: email } : {}),
          }));
          if (email) setRecipient(email);
          setNotice(contacts?.document_id ? 'Shipment information loaded. OCR customs contacts require human review before drafting email.' : 'Shipment information loaded.');
        }
      } else if (action === 'pdf') {
        const response = await axios.get(`${BASE_URL}api/customs/covers/${selected.id}/pdf`, { withCredentials: true, params: { account_id: context.account }, responseType: 'blob' });
        if (!response.headers?.['content-type']?.includes('application/pdf')) throw new Error('The server did not return a PDF.');
        if (version === generation.current) setPreview(URL.createObjectURL(response.data));
      } else {
        const body = action === 'email' ? { to: recipient, expected_revision: selected.revision } : { fields: values, order_id: order, trip_id: trip, direction, expected_revision: selected?.revision || 0 };
        const signature = JSON.stringify([context.account, selected?.id, action, body]);
        if (receipt.current?.signature !== signature) receipt.current = { signature, key: newCustomsKey() };
        const path = action === 'email' ? `covers/${selected.id}/email-draft` : selected ? `covers/${selected.id}` : 'covers';
        const response = await customsRequest(path, { accountId: context.account, body: { ...body, request_key: receipt.current.key } });
        if (version !== generation.current) return;
        receipt.current = null;
        if (action === 'email') { setDraft(response.draft_id); setNotice('Cover PDF prepared as a draft in your connected Gmail mailbox. Nothing was sent. Review it in Email & Messaging.'); }
        else { setSelected(response.cover); setRows(current => [response.cover, ...current.filter(row => row.id !== response.cover.id)]); setPreview(''); setDraft(''); setNotice('Cover sheet saved. Preview and email use this saved revision.'); }
      }
    } catch (failure) { if (version === generation.current) setError(customsError(failure)); }
    finally { gate.current = false; setBusy(false); }
  }
  const dirty = Boolean(selected) && (JSON.stringify(values) !== JSON.stringify(JSON.parse(selected.fields_json)) || String(order) !== String(selected.order_id) || String(trip) !== String(selected.trip_id) || direction !== selected.direction);
  return <main className="content-wrapper iso-ui customs-workspace">
    <CustomsPageHeader title="Cover Sheet">Prepare supporting paperwork from saved IFM records for Canadian and US customs workflows.</CustomsPageHeader>
    {(error || context.error) && <Alert tone="danger" title="Cover sheet unavailable">{error || context.error}</Alert>}{notice && <p role="status">{notice}</p>}
    <div className="customs-toolbar"><Select label="Company account" value={context.account} disabled={busy} onChange={event => context.setAccount(event.target.value)}><option value="">Choose a company</option>{context.accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</Select><Select label="Saved cover sheet" value={selected?.id || ''} disabled={busy} onChange={event => choose(rows.find(row => String(row.id) === event.target.value) || null)}><option value="">New cover sheet</option>{rows.map(row => <option key={row.id} value={row.id}>Cover #{row.id} / order {row.order_id} / revision {row.revision}</option>)}</Select><Button variant="secondary" disabled={busy || !context.account} onClick={() => setRefresh(value => value + 1)}>Reload cover sheets</Button></div>
    {!context.account && <EmptyState title="Choose a company">Only authorized company records can be used.</EmptyState>}
    {sources && <>
      <div className="customs-form-grid"><Select label="Customs direction" value={direction} disabled={busy} onChange={event => setDirection(event.target.value)}><option value="CA_US">Canada to United States / PAPS</option><option value="US_CA">United States to Canada / PARS</option></Select><Select label="Linked IFM order" value={order} disabled={busy} onChange={event => setOrder(event.target.value)}><option value="">Choose an order</option>{sources.orders.map(row => <option key={row.id} value={row.id}>{row.customer_orderno || row.id} / {row.tmsTriptId}</option>)}</Select><Select label="Linked IFM trip" value={trip} disabled={busy} onChange={event => setTrip(event.target.value)}><option value="">Choose a trip</option>{sources.trips.map(row => <option key={row.id} value={row.id}>{row.tmsTriptId}</option>)}</Select></div>
      <div className="customs-actions"><Button variant="secondary" disabled={busy || !order || !trip} onClick={() => run('load')}>Load IFM shipment information</Button></div>
      <div className="customs-form-grid">{fields.map(([key, title]) => <Input key={key} label={title} value={values[key] || ''} maxLength={2000} disabled={busy || !sources.can_write} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} />)}<Input label="Border crossing" value={values[direction === 'CA_US' ? 'usPortOfArrival' : 'caPortOfEntry'] || ''} disabled={busy || !sources.can_write} onChange={event => setValues(current => ({ ...current, [direction === 'CA_US' ? 'usPortOfArrival' : 'caPortOfEntry']: event.target.value }))} /></div>
      {dirty && <p role="status">Unsaved corrections must be saved before PDF preview or email preparation.</p>}
      <div className="customs-actions"><Button disabled={busy || !sources.can_write || !order || !trip} onClick={() => run('save')}>Save cover sheet</Button><Button variant="secondary" disabled={busy || !selected || dirty} onClick={() => run('pdf')}>Preview PDF</Button>{preview && <><a className="iso-button iso-button--secondary" href={preview} download={`IFM-customs-cover-${selected?.id}.pdf`}>Download PDF</a><Button variant="secondary" onClick={() => { try { iframe.current.contentWindow.focus(); iframe.current.contentWindow.print(); } catch { setNotice('Use the print control in the PDF preview or open the downloaded PDF to print.'); } }}>Print cover sheet</Button></>}</div>
      {selected && <div className="customs-toolbar"><Input label="Cover sheet email recipient" type="email" value={recipient} disabled={busy} onChange={event => setRecipient(event.target.value)} /><Button disabled={busy || dirty || !sources.can_write || !recipient} onClick={() => run('email')}>Prepare email draft with saved PDF</Button>{draft && <a href={`/workspace/email?account_id=${context.account}&open_draft=${encodeURIComponent(draft)}`}>Review email draft</a>}</div>}
      {preview && <iframe title="Customs cover sheet PDF preview" ref={iframe} src={preview} style={{ width: '100%', height: 650, border: '1px solid #d0d5dd' }} />}
      <p>Saved covers are supporting documentation. They do not constitute an ACE/ACI submission, customs acceptance or release.</p>
    </>}
  </main>;
}
