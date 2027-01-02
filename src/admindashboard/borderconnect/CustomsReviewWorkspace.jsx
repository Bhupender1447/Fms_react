import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, EmptyState, Input, Select } from '../../design-system/components';
import { BASE_URL } from '../../config';
import CustomsManifestReview from './CustomsManifestReview';
import CustomsPageHeader from './CustomsPageHeader';
import { useCustomsAccount } from './useCustomsWorkspace';
import { customsError, customsRequest, newCustomsKey } from './customsApi';

export default function CustomsReviewWorkspace() {
  const context = useCustomsAccount(); const [query, setQuery] = useSearchParams(); const id = query.get('manifest');
  const [data, setData] = useState(null), [records, setRecords] = useState([]), [error, setError] = useState(''), [notice, setNotice] = useState(''), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [revision, setRevision] = useState(0);
  const gate = useRef(false), receipt = useRef(null), generation = useRef(0);
  useEffect(() => {
    const c = new AbortController(); generation.current++; setData(null); setRecords([]); setError(''); setReason(''); setConfirmed(false);
    if (!context.account) return () => c.abort();
    customsRequest(id ? `manifests/${encodeURIComponent(id)}` : 'manifests', { accountId: context.account, signal: c.signal }).then(reply => { if (!c.signal.aborted) { if (id) setData(reply); else setRecords(reply.manifests); } }).catch(failure => { if (!c.signal.aborted) setError(customsError(failure)); });
    return () => c.abort();
  }, [context.account, id, revision]);
  async function mutate(action, fields) {
    if (gate.current || !data?.can_write) return;
    gate.current = true; setBusy(true); setError(''); const version = generation.current;
    const record = data.manifest;
    const body = action === 'save' ? { manifest_type: record.manifest_type, manifest_number: record.manifest_number, order_id: record.order_id, trip_id: record.trip_id, document_ids: record.document_ids, fields, expected_revision: record.revision, review_note: reason } : { expected_revision: record.revision, reason, confirm_review: confirmed, confirmed };
    const signature = JSON.stringify([record.id, action, body]);
    if (receipt.current?.signature !== signature) receipt.current = { signature, key: newCustomsKey() };
    try {
      await customsRequest(`manifests/${record.id}/${action}`, { accountId: context.account, body: { ...body, request_key: receipt.current.key } });
      if (version !== generation.current) return;
      receipt.current = null; setNotice(action === 'submit' ? 'ACE/ACI submission package prepared for the verified provider handoff. No live filing was sent.' : action === 'approve' ? 'Human review recorded. The manifest has not been filed.' : action === 'cancel' ? 'Local manifest cancelled. No provider cancellation was implied.' : 'Corrections saved. Previous approval was invalidated.'); setRevision(value => value + 1);
    } catch (failure) { if (version === generation.current) setError(customsError(failure)); }
    finally { gate.current = false; setBusy(false); }
  }
  const workflow = { busy, reason, confirmed, save: fields => mutate('save', fields), approve: () => mutate('approve'), documentUrl: documentId => `${BASE_URL}api/custompaper/${encodeURIComponent(documentId)}/file?account_id=${encodeURIComponent(context.account)}` };
  return <>
    <div className="content-wrapper iso-ui customs-workspace" style={{ paddingBottom: 0 }}>
      {!data && <CustomsPageHeader title="Customs Manifest Review">Choose a saved company-owned manifest.</CustomsPageHeader>}
      <div className="customs-toolbar"><Select label="Company account" value={context.account} disabled={busy} onChange={event => { setData(null); context.setAccount(event.target.value); setQuery({ account_id: event.target.value }); }}><option value="">Choose a company</option>{context.accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</Select>
        {!id && <Select label="Saved manifest" value="" onChange={event => setQuery({ account_id: context.account, manifest: event.target.value })}><option value="">Choose a saved manifest</option>{records.map(row => <option key={row.id} value={row.id}>{row.manifest_type} / {row.manifest_number} / {row.state}</option>)}</Select>}
        <Link to={`/customs/submissions${context.account ? `?account_id=${context.account}` : ''}`}>All submissions</Link>
      </div>
      {(error || context.error) && <Alert tone="danger" title="Review unavailable">{error || context.error}</Alert>}
      {notice && <p role="status">{notice}</p>}
      {data && <><div className="customs-form-grid"><Input label="Review or correction reason" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} disabled={busy || !data.can_write} /><label><input type="checkbox" checked={confirmed} disabled={busy || !data.can_write} onChange={event => setConfirmed(event.target.checked)} />I compared the original documents and current IFM shipment information.</label></div>
        <div className="customs-actions"><Button variant="secondary" disabled={busy} onClick={() => setRevision(value => value + 1)}>Reload saved review</Button><Link to={`/borderconnect/${data.manifest.manifest_type === 'ACE' ? 'acetripform' : 'acitripform'}?account_id=${context.account}&manifest=${id}`}>Edit draft and document links</Link><Button variant="secondary" disabled={busy || !data.can_write || !['DRAFT', 'PENDING', 'REJECTED'].includes(data.manifest.state) || reason.trim().length < 10} onClick={() => mutate('cancel')}>Cancel local draft</Button><Button disabled={busy || !data.can_prepare || !confirmed || reason.trim().length < 10} onClick={() => mutate('submit')}>Prepare ACE/ACI submission</Button></div>
        <p>Last human review: {data.manifest.reviewed_at || 'Not reviewed'} / reviewer {data.manifest.reviewed_by || 'Not recorded'} / local preparation: {data.manifest.preparation_status || 'NOT_PREPARED'} / provider status: {data.manifest.provider_status || 'No provider outcome'}. Live transmission is disabled.</p>
        {data.history?.length > 0 && <details><summary>Immutable review and correction history</summary><ul>{data.history.map((row, index) => <li key={index}>{row.created_at} / {row.action} / user {row.actor_user_id} / {row.reason}</li>)}</ul></details>}
      </>}
    </div>
    {data && (data.review.snapshot.documents.length ? <CustomsManifestReview review={data.review} canReview={data.can_write} workflow={workflow} /> : <div className="content-wrapper customs-workspace"><EmptyState title="Link readable original documents before review">Open the draft to select originals from Customs Paperwork. Draft editing remains available; approval and filing are blocked.</EmptyState></div>)}
  </>;
}
