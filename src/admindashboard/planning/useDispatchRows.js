import { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { errorMessage } from './planningData';
/** Fetch all bounded server pages; never call the first page the whole calendar. */
export default function useDispatchRows(path, params, collection, enabled, refresh) {
  const signature = JSON.stringify(params);
  const [state, setState] = useState({ signature: '', rows: [], total: 0, complete: false, loading: false, error: '' });
  useEffect(() => {
    if (!enabled) return undefined; const controller = new AbortController(); let active = true;
    setState(previous => ({ signature, rows: previous.signature === signature ? previous.rows : [], total: previous.signature === signature ? previous.total : 0, complete: false, loading: true, error: '' }));
    (async () => { try {
      const values = JSON.parse(signature), rows = new Map(); let offset = 0, total = null;
      do {
        const { data } = await axios.get(`${BASE_URL}api/${path}`, { params: { ...values, limit: 200, offset }, withCredentials: true, signal: controller.signal, timeout: 30000 });
        if (!active || controller.signal.aborted) return;
        if (data.status !== true || String(data.account_id) !== String(values.account_id) || !Array.isArray(data[collection]) || !Number.isSafeInteger(data.page?.total) || data.page.total < 0) throw new Error('The dispatch data scope or page count could not be verified.');
        total = data.page.total; for (const row of data[collection]) { if (row.id === null || row.id === undefined) throw new Error('A dispatch record has no canonical identifier.'); rows.set(String(row.id), row); }
        offset += data[collection].length;
        if (!data[collection].length && rows.size < total) throw new Error('The server returned an incomplete dispatch page. Refresh the planner.');
        setState({ signature, rows: [...rows.values()], total, complete: offset >= total && rows.size === total, loading: offset < total && rows.size < 5000, error: '' });
      } while (offset < total && rows.size < 5000 && offset < 10000);
      if (rows.size < total) setState({ signature, rows: [...rows.values()], total, complete: false, loading: false, error: 'More than 5,000 records match or the dataset changed while loading. Narrow the date range or filters.' });
    } catch (failure) { if (active && !controller.signal.aborted) setState({ signature, rows: [], total: 0, complete: false, loading: false, error: errorMessage(failure) }); } })();
    return () => { active = false; controller.abort(); };
  }, [path, signature, collection, enabled, refresh]);
  return enabled && state.signature === signature ? state : { rows: [], total: 0, complete: false, loading: enabled, error: '' };
}
