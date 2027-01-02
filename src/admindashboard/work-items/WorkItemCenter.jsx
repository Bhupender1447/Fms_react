import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '../../design-system/components';
import './work-items.css';
import RecordInsights from '../../design-system/RecordInsights';

const statuses = ['all', 'OPEN', 'IN_PROGRESS', 'RESOLVED'];
const priorities = ['urgent', 'warning', 'review'];
const categories = {
  operations: ['unassigned', 'overdue_pickup', 'overdue_delivery', 'acceptance', 'evidence', 'pod'],
  safety: ['qualification', 'expiry', 'accident', 'violation', 'cvor', 'csa', 'training', 'audit', 'corrective_action', 'inspection'],
};

export default function WorkItemCenter() {
  const initialDomain = new URLSearchParams(window.location.search).get('domain');
  const [domain, setDomain] = useState(initialDomain === 'safety' ? 'safety' : 'operations');
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [due, setDue] = useState('all');
  const [context, setContext] = useState(null);
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setAccounts([]);
    setAccount('');
    axios.get(`${BASE_URL}api/work-items/accounts`, {
      params: { domain },
      withCredentials: true,
      signal: controller.signal,
    }).then(({ data }) => {
      if (!active) return;
      if (data?.status !== true || !Array.isArray(data.accounts)) throw new Error('Authorized company accounts are unavailable.');
      setAccounts(data.accounts);
      if (data.accounts.length === 1) setAccount(String(data.accounts[0].account_id));
    }).catch(failure => {
      if (active && !controller.signal.aborted) setError(failure.response?.data?.message || failure.message);
    }).finally(() => {
      if (active && !controller.signal.aborted) setLoading(false);
    });
    return () => { active = false; controller.abort(); };
  }, [domain]);

  const load = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    setError('');
    try {
      const [ctxReply, itemsReply] = await Promise.all([
        axios.get(`${BASE_URL}api/work-items/context`, { params: { account_id: account }, withCredentials: true }),
        axios.get(`${BASE_URL}api/work-items/${domain}`, { params: { status, account_id: account }, withCredentials: true }),
      ]);
      setContext(ctxReply.data);
      setItems(itemsReply.data.items || []);
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    } finally {
      setLoading(false);
    }
  }, [account, domain, status]);

  useEffect(() => { load(); }, [domain, status, load]);

  const today = new Date().toISOString().slice(0, 10);
  const visible = useMemo(() => items.filter(item => {
    const matchesSearch = !search || `${item.title} ${item.notes || ''} ${item.category}`.toLowerCase().includes(search.toLowerCase());
    const matchesDue = due === 'all' || (due === 'overdue' ? item.status !== 'RESOLVED' && item.due_on && item.due_on < today : due === 'today' ? item.due_on === today : !item.due_on);
    return matchesSearch && matchesDue;
  }), [items, search, due, today]);

  async function open(item) {
    setError('');
    try {
      const reply = await axios.get(`${BASE_URL}api/work-items/${domain}/${item.id}`, { params: { account_id: account }, withCredentials: true });
      setSelected(reply.data.item);
      setHistory(reply.data.history || []);
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    }
  }

  async function save() {
    if (!selected) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
      const reply = await axios.post(`${BASE_URL}api/work-items/${domain}/save`, selected, {
        params: { account_id: account },
        withCredentials: true,
        headers: { 'X-IFM-CSRF': csrf.data.token },
      });
      setNotice(reply.data.existing ? 'Existing source case reused.' : 'Case saved with immutable history.');
      setSelected(null);
      setHistory([]);
      await load();
    } catch (failure) {
      setError(failure.response?.status === 409 ? 'This case changed in another session. Reload the case before saving.' : (failure.response?.data?.message || failure.message));
    } finally {
      setSaving(false);
    }
  }

  function createSafetyCase() {
    setNotice('');
    setError('');
    setHistory([]);
    setSelected({
      title: '',
      category: 'qualification',
      priority: 'review',
      status: 'OPEN',
      owner_user_id: null,
      due_on: '',
      notes: '',
      version: 0,
    });
  }

  function exportCsv() {
    const header = ['id','title','category','priority','status','owner_user_id','due_on','version'];
    const rows = visible.map(item => header.map(key => JSON.stringify(item[key] ?? '')).join(','));
    const url = URL.createObjectURL(new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${domain}-work-items.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const overdue = items.filter(item => item.status !== 'RESOLVED' && item.due_on && item.due_on < today).length;
  const urgent = items.filter(item => item.status !== 'RESOLVED' && item.priority === 'urgent').length;
  const unassigned = items.filter(item => item.status !== 'RESOLVED' && !item.owner_user_id).length;

  return <main className="content-wrapper iso-workspace work-items-center">
    <PageHeader eyebrow="Operations Control" title="Exception queue">Prioritized account-scoped work with ownership, deadlines, conflict-aware updates and immutable history.</PageHeader>
    {error && <Alert tone="danger" title="Work item unavailable">{error}</Alert>}
    {notice && <Alert tone="success" title="Saved">{notice}</Alert>}
    <div className="work-items-kpis">
      <Card><span>Open cases</span><strong>{items.filter(item => item.status !== 'RESOLVED').length}</strong></Card>
      <Card><span>Urgent</span><strong>{urgent}</strong></Card>
      <Card><span>Overdue</span><strong>{overdue}</strong></Card>
      <Card><span>Unassigned</span><strong>{unassigned}</strong></Card>
    </div>
    <div className="work-items-toolbar">
      <Select label="Work area" value={domain} onChange={event => { setDomain(event.target.value); setSelected(null); }}><option value="operations">Operations</option><option value="safety">Safety</option></Select>
      <Select label="Company" value={account} onChange={event => { setAccount(event.target.value); setSelected(null); setItems([]); }}><option value="">Choose authorized company</option>{accounts.map(item => <option key={item.account_id} value={item.account_id}>{item.account_name}</option>)}</Select>
      <Select label="Status" value={status} onChange={event => setStatus(event.target.value)}>{statuses.map(value => <option key={value}>{value}</option>)}</Select>
      <Select label="Due" value={due} onChange={event => setDue(event.target.value)}><option value="all">All deadlines</option><option value="overdue">Overdue</option><option value="today">Due today</option><option value="none">No deadline</option></Select>
      <Input label="Search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Title, category, notes" />
      <Button variant="secondary" onClick={exportCsv} disabled={!visible.length}>Export queue</Button>
      {domain === 'safety' && <Button variant="secondary" onClick={createSafetyCase} disabled={!account || !context?.permissions?.safety_write}>New safety case</Button>}
    </div>
    <RecordInsights title="Case workload analytics" rows={visible} loading={loading} unavailable={!!error} secondaryLabel="Recorded priority" getSecondary={row=>row.priority} getDate={row=>row.due_on} dateLabel="Case deadlines by date" scope="Filtered loaded cases only. Deadline counts are not completed-work or employee performance scores."/>
    <div className="work-items-layout">
      <Card>
        {loading ? <EmptyState loading title="Loading cases" /> : visible.length ? <div className="work-items-list">{visible.map(item => <button key={item.id} className={selected?.id === item.id ? 'selected' : ''} onClick={() => open(item)}>
          <span><Badge tone={item.priority === 'urgent' ? 'danger' : item.priority === 'warning' ? 'warning' : 'neutral'}>{item.priority}</Badge><Badge tone={item.status === 'RESOLVED' ? 'success' : 'neutral'}>{item.status}</Badge></span>
          <strong>{item.title}</strong>
          <small>{item.category} · {item.due_on || 'No deadline'} · {item.owner_user_id ? `Owner ${item.owner_user_id}` : 'Unassigned'}</small>
        </button>)}</div> : <EmptyState title="No matching cases">Adjust the status, deadline, or search filters.</EmptyState>}
      </Card>
      <Card>
        {!selected ? <EmptyState title={account ? 'Choose a case' : 'Choose a company'}>{account ? 'Select a case or create a new safety case.' : 'Select an authorized company before viewing cases.'}</EmptyState> : <div className="work-items-editor">
          {domain === 'safety' && <Alert tone="warning" title="Safety case boundary">Record only operational review facts and references. Do not place medical, drug/alcohol test, identity-document, credential-secret, or other restricted details in notes.</Alert>}
          <Input label="Title" value={selected.title || ''} onChange={event => setSelected({ ...selected, title: event.target.value })} />
          <Select label="Category" value={selected.category || ''} onChange={event => setSelected({ ...selected, category: event.target.value })}>{categories[domain].map(value => <option key={value}>{value}</option>)}</Select>
          <div className="work-items-editor-grid">
            <Select label="Priority" value={selected.priority || 'review'} onChange={event => setSelected({ ...selected, priority: event.target.value })}>{priorities.map(value => <option key={value}>{value}</option>)}</Select>
            <Select label="Status" value={selected.status || 'OPEN'} onChange={event => setSelected({ ...selected, status: event.target.value })}>{statuses.filter(value => value !== 'all').map(value => <option key={value}>{value}</option>)}</Select>
            <Select label="Owner" value={selected.owner_user_id || ''} onChange={event => setSelected({ ...selected, owner_user_id: event.target.value || null })}><option value="">Unassigned</option>{(context?.employees || []).map(employee => <option key={employee.id} value={employee.id}>{employee.email}</option>)}</Select>
            <Input label="Deadline" type="date" value={selected.due_on || ''} onChange={event => setSelected({ ...selected, due_on: event.target.value })} />
          </div>
          <label className="work-items-notes">Notes / resolution reason<textarea rows={5} value={selected.notes || ''} onChange={event => setSelected({ ...selected, notes: event.target.value })} /></label>
          <Button onClick={save} disabled={saving || !context?.permissions?.[`${domain}_write`]}>{saving ? 'Saving…' : 'Save case'}</Button>
          <section><h3>Immutable history</h3>{history.length ? <ol>{history.map(entry => <li key={entry.id}><strong>{entry.action}</strong> · v{entry.version} · {entry.created_at}<p>{entry.snapshot?.status} / {entry.snapshot?.priority} / {entry.snapshot?.notes}</p></li>)}</ol> : <p>No history loaded.</p>}</section>
        </div>}
      </Card>
    </div>
  </main>;
}
