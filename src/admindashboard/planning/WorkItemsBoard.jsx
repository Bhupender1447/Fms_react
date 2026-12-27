import React, { useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { usePlanningRequest } from './planningData';

export function WorkItemsContent({ account, domain }) {
  const [selected, setSelected] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(null);
  const list = usePlanningRequest(`work-items/${domain}`, { account_id: account.account_id }, true, refresh);
  const context = usePlanningRequest('work-items/context', { account_id: account.account_id });
  const detail = usePlanningRequest(`work-items/${domain}/${selected?.id || ''}`, { account_id: account.account_id }, Boolean(selected), 0);
  const permissions = context.data?.permissions || {};
  const writable = permissions[`${domain}_write`];
  async function save() {
    setError('');
    try {
      const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
      await axios.post(`${BASE_URL}api/work-items/${domain}/save`, {...detail.data.item,...draft}, {
        params: { account_id: account.account_id },
        headers: { 'X-IFM-CSRF': csrf.data.token },
      });
      setSelected(null);
      setRefresh(value => value + 1);
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    }
  }
  const item = detail.data?.item;
  return <section>
    {error && <div role="alert">{error}</div>}
    {(list.data?.items || []).map(row => <article key={row.id}><strong>{row.title}</strong><span>{row.status}</span><button onClick={() => setSelected(row)}>Open case</button></article>)}
    {selected && <div role="dialog" aria-label="Case details">
      <button onClick={() => setSelected(null)}>Close</button>
      {item ? <>
        <label>Status<select value={(draft||item).status} onChange={event => setDraft({...item,...draft,status:event.target.value})}>{['OPEN','IN_PROGRESS','RESOLVED'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Review / resolution note<textarea value={(draft||item).notes || ''} onChange={event => setDraft({...item,...draft,notes:event.target.value})} /></label>
        {writable && <button onClick={save}>Save case</button>}
        <h3>History</h3>
        {(detail.data.history || []).map(entry => <p key={entry.id}>{entry.snapshot?.notes}</p>)}
      </> : <p>Loading case…</p>}
    </div>}
  </section>;
}
