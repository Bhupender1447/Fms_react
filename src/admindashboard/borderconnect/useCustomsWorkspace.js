import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useSearchParams } from 'react-router-dom';
import { BASE_URL } from '../../config';
import { customsRequest, customsError, newCustomsKey } from './customsApi';

export function useCustomsAccount() {
  const [query, setQuery] = useSearchParams();
  const [accounts, setAccounts] = useState([]), [account, setSelectedAccount] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve(axios.get(`${BASE_URL}api/account-contexts`, { withCredentials: true, signal: controller.signal })).then(({ data }) => {
      if (data?.status !== true || !Array.isArray(data.accounts)) throw new Error('Authorized company accounts are unavailable.');
      if (controller.signal.aborted) return;
      setAccounts(data.accounts);
      const requested = query.get('account_id');
      setSelectedAccount(data.accounts.some(row => String(row.account_id) === requested) ? requested : data.accounts.length === 1 ? String(data.accounts[0].account_id) : '');
    }).catch(failure => { if (!controller.signal.aborted) setError(customsError(failure)); });
    return () => controller.abort();
  }, [query]);
  const setAccount = value => {
    setSelectedAccount(value);
    const next = new URLSearchParams(query);
    if (value) next.set('account_id', value); else next.delete('account_id');
    if (value !== account) ['manifest', 'order_id', 'trip_id'].forEach(key => next.delete(key));
    setQuery(next, { replace: true });
  };
  return { accounts, account, setAccount, error };
}

export function useManifestEditor(type, defaults) {
  const workspace = useCustomsAccount();
  const [query, setQuery] = useSearchParams();
  const [formData, setFormData] = useState(defaults), [record, setRecord] = useState(null), [sources, setSources] = useState(null);
  const [orderId, setOrderId] = useState(''), [tripId, setTripId] = useState(''), [number, setNumber] = useState(''), [documentIds, setDocumentIds] = useState([]);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const gate = useRef(false), receipt = useRef(null), generation = useRef(0);
  const id = query.get('manifest');
  useEffect(() => {
    const controller = new AbortController(); generation.current++;
    setSources(null); setRecord(null); setOrderId(''); setTripId(''); setNumber(''); setDocumentIds([]); setFormData(defaults); setError(''); setNotice('');
    if (!workspace.account) return () => controller.abort();
    customsRequest('sources', { accountId: workspace.account, signal: controller.signal }).then(data => { if (!controller.signal.aborted) setSources(data); }).catch(failure => { if (!controller.signal.aborted) setError(customsError(failure)); });
    if (id) customsRequest(`manifests/${encodeURIComponent(id)}`, { accountId: workspace.account, signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      if (data.manifest.manifest_type !== type) throw new Error(`Open this manifest in its ${data.manifest.manifest_type} workspace.`);
      setRecord(data.manifest); setOrderId(data.manifest.order_id); setTripId(data.manifest.trip_id); setNumber(data.manifest.manifest_number); setFormData({ ...defaults, ...data.manifest.fields }); setDocumentIds(data.manifest.document_ids.map(String));
    }).catch(failure => { if (!controller.signal.aborted) setError(customsError(failure)); });
    return () => controller.abort();
  }, [workspace.account, id, type, defaults]);

  async function autofill() {
    if (gate.current || !workspace.account || !orderId || !tripId) return;
    gate.current = true; setBusy(true); setError(''); const version = generation.current;
    try {
      const response = await axios.get(`${BASE_URL}api/customs/sources`, { withCredentials: true, params: { account_id: workspace.account, order_id: orderId, trip_id: tripId } });
      if (response.data.status !== true || String(response.data.account_id) !== workspace.account || !response.data.source) throw new Error('The linked IFM source could not be verified.');
      if (version !== generation.current) return;
      setFormData(current => ({ ...current, ...response.data.source.fields })); setNotice('Available IFM values loaded. Review every field against the original documents.');
    } catch (failure) { if (version === generation.current) setError(customsError(failure)); }
    finally { gate.current = false; setBusy(false); }
  }
  async function save() {
    if (gate.current || !sources?.can_write) return;
    gate.current = true; setBusy(true); setError(''); const version = generation.current;
    const body = { order_id: orderId, trip_id: tripId, manifest_type: type, manifest_number: number, fields: formData, document_ids: documentIds, expected_revision: record?.revision || 0 };
    const signature = JSON.stringify(body);
    if (receipt.current?.signature !== signature) receipt.current = { signature, key: newCustomsKey() };
    try {
      const data = await customsRequest(record ? `manifests/${record.id}/save` : 'manifests', { accountId: workspace.account, body: { ...body, request_key: receipt.current.key } });
      if (version !== generation.current) return;
      setRecord(data.manifest); receipt.current = null; setNotice('Draft saved. Source review and approval are separate from filing.');
      if (!id) setQuery({ account_id: workspace.account, manifest: data.manifest.id }, { replace: true });
    } catch (failure) { if (version === generation.current) setError(customsError(failure)); }
    finally { gate.current = false; setBusy(false); }
  }
  return { ...workspace, contextError: workspace.error, error, notice, formData, setFormData, record, sources, orderId, setOrderId, tripId, setTripId, number, setNumber, documentIds, setDocumentIds, busy, autofill, save };
}
