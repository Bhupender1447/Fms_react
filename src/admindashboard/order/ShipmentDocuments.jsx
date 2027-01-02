import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { Alert, Button, Input } from '../../design-system/components';
import OcrRoutingContacts from '../../components/OcrRoutingContacts';
import { flattenOcrFields } from '../../components/OcrExtractionReview';

export default function ShipmentDocuments(props) {
  return <SourceDocumentsContent key={props.orderId} {...props} />;
}

function SourceDocumentsContent({ orderId, initialFile = null, initialOcr = null }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [file, setFile] = useState(initialFile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [notes, setNotes] = useState({});
  const gate = useRef(false);
  const controller = useRef(null);
  const base = `${BASE_URL}api/orders/${encodeURIComponent(orderId)}/documents`;

  useEffect(() => { setFile(initialFile); }, [initialFile]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!open || !orderId) return undefined;
    const abort = new AbortController();
    axios.get(base, { withCredentials: true, signal: abort.signal }).then(({ data: reply }) => {
      if (!reply.status || !Array.isArray(reply.confirmations)) throw new Error(reply.message || 'Source documents unavailable.');
      if (!abort.signal.aborted) setData(reply);
    }).catch(failure => { if (!abort.signal.aborted) setError(failure.response?.data?.message || failure.message); });
    return () => abort.abort();
  }, [open, base, orderId, reload]);

  const action = async (name, body, success) => {
    if (gate.current) return;
    const abort = new AbortController(); controller.current = abort;
    gate.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true, signal: abort.signal });
      const { data: reply } = await axios.post(`${base}/${name}`, body, { withCredentials: true, signal: abort.signal, headers: { 'X-IFM-CSRF': csrf.data.token } });
      if (!reply.status) throw new Error(reply.message || reply.error || 'Document action failed.');
      if (!abort.signal.aborted) { setNotice(success); setReload(value => value + 1); }
    } catch (failure) {
      if (!abort.signal.aborted) setError(failure.response?.data?.message || failure.response?.data?.error || failure.message);
    } finally {
      if (!abort.signal.aborted) { gate.current = false; setBusy(false); }
    }
  };
  const store = () => {
    const body = new FormData();
    body.append('document', file);
    if (file === initialFile && initialOcr) {
      body.append('ocr_result_json', JSON.stringify({
        document_ai: initialOcr.document_ai || initialOcr.data,
        gpt_response: { structured_json: initialOcr.gpt_response?.structured_json || {} },
        source_sha256: initialOcr.source_sha256,
        warnings: initialOcr.warnings || [],
      }));
    }
    action('confirmation', body, 'Original confirmation and available OCR details saved.');
  };
  if (!orderId) return null;
  return <section className="workflow-card billing-email-section" aria-label="Order source documents">
    <h3>Dispatch confirmation & source documents</h3>
    <p>Store the original confirmation and extracted contacts on order {orderId} for invoice and customs paperwork review.</p>
    <p className="text-muted">Document review records evidence only; saved order/trip charges determine invoice amounts.</p>
    <Button variant="secondary" disabled={busy} onClick={() => setOpen(value => !value)}>{open ? 'Hide source documents' : 'Open source documents'}</Button>
    {error && <Alert tone="danger" title="Source document action failed">{error}</Alert>}
    {notice && <p role="status">{notice}</p>}
    {open && <>
      <div className="workflow-form billing-action-form">
        <Input label="Original load confirmation" type="file" accept="application/pdf,image/jpeg,image/png,image/gif,image/tiff" disabled={busy} onChange={event => setFile(event.target.files[0] || null)} />
        {file && <p>Selected original · {file.name}</p>}
        <Button disabled={busy || !file} onClick={store}>Store dispatch confirmation</Button>
      </div>
      {!data ? <p role="status">Loading stored source documents...</p> : <>
        <ul>{data.confirmations.map(row => {
          let ocr = null;
          try { ocr = row.ocr_result_json ? JSON.parse(row.ocr_result_json) : null; } catch { /* Show the source for a fresh extraction. */ }
          const fields = flattenOcrFields(ocr?.normalized || ocr?.structured_json || {});
          return <li key={row.id}>
            <a href={`${BASE_URL}${row.download_url}`} target="_blank" rel="noreferrer">{row.original_name}</a>
            <p>Dispatch upload / {row.review_status} / OCR · {row.ocr_status}</p>
            <Button variant="secondary" disabled={busy} onClick={() => action('ocr', { attachment_id: row.id }, 'Stored confirmation scanned. Review the extracted contacts and complete text.')}>Run OCR on stored confirmation {row.id}</Button>
            {ocr && <details><summary>Review extracted text and fields</summary>
              {(ocr.warnings || []).map((warning, index) => <p role="alert" key={index}>{warning}</p>)}
              <OcrRoutingContacts normalized={ocr.normalized} />
              <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>{ocr.text}</pre>
              <dl className="ocr-review__fields">{fields.map((field, index) => <div key={index}><dt>{field.label}</dt><dd>{Array.isArray(field.value) ? field.value.join(', ') : String(field.value)}</dd></div>)}</dl>
            </details>}
            <Input label={`Confirmation review note ${row.id}`} value={notes[row.id] || ''} disabled={busy} onChange={event => setNotes(current => ({ ...current, [row.id]: event.target.value }))} />
            {['APPROVED', 'NEEDS_CORRECTION', 'REJECTED'].map(decision => <Button key={decision} variant="secondary" disabled={busy || !notes[row.id]?.trim()} onClick={() => action('review', { attachment_id: row.id, decision, note: notes[row.id] }, 'Dispatch confirmation review saved.')}>{decision.replaceAll('_', ' ')} confirmation {row.id}</Button>)}
          </li>;
        })}</ul>
        {!data.confirmations.length && <p>No stored dispatch confirmation for this order.</p>}
      </>}
    </>}
  </section>;
}
