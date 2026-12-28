import { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../config';
import { Alert, Button, Card, PageHeader, Select } from '../design-system/components';

const options = {
  company_type: ['CARRIER', 'BROKER', 'ENTERPRISE'],
  subscription_status: ['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'],
  review_status: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'],
  status: ['ACTIVE', 'SUSPENDED'],
};

export default function IsoviaAdministration() {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [featureFlags, setFeatureFlags] = useState('{}');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [supportTicket, setSupportTicket] = useState('');
  const [security, setSecurity] = useState(null);
  const [setup, setSetup] = useState(null);
  const [authenticatorCode, setAuthenticatorCode] = useState('');

  async function load() {
    const status = await axios.get(`${BASE_URL}api/isovia-admin/mfa-status`, { withCredentials: true });
    if (status.data.status !== true || typeof status.data.mfa?.verified !== 'boolean') throw new Error('Platform security status is unavailable.');
    setSecurity(status.data.mfa);
    if (!status.data.mfa.verified) { setRows([]); setSelected(''); setForm(null); return; }
    const reply = await axios.get(`${BASE_URL}api/isovia-admin/companies`, { withCredentials: true });
    if (reply.data.status !== true || !Array.isArray(reply.data.companies)) throw new Error('Company administration is unavailable.');
    setRows(reply.data.companies || []);
  }

  useEffect(() => {
    load().catch(failure => setError(failure.response?.data?.message || failure.message));
  }, []);

  function choose(value) {
    setSelected(value);
    const row = rows.find(item => String(item.account_id) === String(value));
    setForm(row ? {
      account_id: row.account_id,
      company_type: row.company_type || 'CARRIER',
      subscription_status: row.subscription_status || 'TRIAL',
      review_status: row.review_status || 'PENDING_REVIEW',
      account_status: row.status || 'ACTIVE',
    } : null);
    setMessage('');
    setError('');
    setFeatureFlags(JSON.stringify(row?.feature_flags_json || {}, null, 2));
  }

    async function securePost(url, payload) {
      const csrf = await axios.get(`${BASE_URL}api/isovia-admin/csrf-token`, { withCredentials: true });
      try {
        return await axios.post(url, payload, {
          withCredentials: true,
          headers: { 'X-IFM-CSRF': csrf.data.token },
        });
      } catch (failure) {
        if (failure.response?.status === 403) {
          try { await load(); } catch { setSecurity(null); setRows([]); }
        }
        throw failure;
      }
    }

    async function authenticate(action) {
      if (busy) return;
      setBusy(true); setError('');
      try {
        const reply = await securePost(`${BASE_URL}api/isovia-admin/mfa/${action}`, action === 'begin' ? { reauth_password: password } : { code: authenticatorCode });
        if (reply.data.status !== true) throw new Error(reply.data.message || 'Authenticator verification failed.');
        setPassword(''); setAuthenticatorCode('');
        if (action === 'begin') setSetup(reply.data.setup);
        else { setSetup(null); await load(); setMessage('Platform authenticator verified for ten minutes.'); }
      } catch (failure) { setError(failure.response?.data?.message || failure.message); }
      finally { setBusy(false); }
    }

    async function grantSupport() {
      if (!selected || !password || reason.trim().length < 10 || !supportTicket.trim()) {
        setError('Support access requires a company, password, ticket reference and 10-character reason.');
        return;
      }
      setBusy(true);
      try {
        await securePost(`${BASE_URL}api/isovia-admin/support-access`, {
          account_id: selected,
          reauth_password: password,
          reason: reason.trim(),
          ticket_reference: supportTicket.trim(),
        });
        setMessage('One-hour support access granted and audited.');
        setSupportTicket('');
        setPassword('');
        setReason('');
        await load();
      } catch (failure) {
        setError(failure.response?.data?.message || failure.message);
      } finally {
        setBusy(false);
      }
    }

    async function revokeSupport(grantId) {
      if (!password || reason.trim().length < 10) {
        setError('Enter your password and a 10-character audit reason to revoke support access.');
        return;
      }
      setBusy(true);
      try {
        await securePost(`${BASE_URL}api/isovia-admin/support-access/${grantId}/revoke`, {
          reauth_password: password,
          reason: reason.trim(),
        });
        setMessage('Support access revoked.');
        setPassword('');
        setReason('');
        await load();
      } catch (failure) {
        setError(failure.response?.data?.message || failure.message);
      } finally {
        setBusy(false);
      }
    }

    function exportUsage() {
      const header = ['account_id','account_name','status','subscription_status','review_status','eld_sync_30d','ocr_jobs_30d','routing_30d','emails_30d','storage_bytes','alerts'];
      const lines = [header.join(',')].concat(rows.map(row => [
        row.account_id,
        row.account_name || '',
        row.status || '',
        row.subscription_status || '',
        row.review_status || '',
        row.usage_30d?.eld_sync_runs || 0,
        row.usage_30d?.ocr_jobs || 0,
        row.usage_30d?.routing || 0,
        row.usage_30d?.emails || 0,
        row.usage?.private_storage_bytes || 0,
        (row.alerts || []).map(alert => alert.code).join(';'),
      ].map(value => {
        const text = String(value ?? '');
        const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
        return `"${safe.replaceAll('"', '""')}"`;
      }).join(',')));
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ifm-company-usage.csv';
      link.click();
      URL.revokeObjectURL(url);
    }

  async function save(event) {
    event.preventDefault();
    if (busy || !form || !password || reason.trim().length < 10) {
      setError('Select a company, enter your password, and provide a 10-character audit reason.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await securePost(`${BASE_URL}api/isovia-admin/companies/update`, {
        ...form,
        reauth_password: password,
        reason: reason.trim(),
        feature_flags: JSON.parse(featureFlags || '{}'),
      });
      setPassword('');
      setReason('');
      setMessage('Company policy updated and audited.');
      await load();
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="content-wrapper iso-workspace">
    <PageHeader eyebrow="Isovia Platform" title="Company administration">Platform-only company approval, suspension and subscription controls. Every mutation requires password reauthentication and an audit reason.</PageHeader>
    {error && <Alert tone="danger" title="Administration unavailable">{error}</Alert>}
    {message && <Alert tone="success" title="Saved">{message}</Alert>}
    {!security && !error && <p role="status">Checking platform security…</p>}
    {security && !security.verified && <Card style={{ padding: 20 }}>
      <h2>Platform authenticator</h2>
      {!security.enrolled && !setup && <form onSubmit={event => { event.preventDefault(); authenticate('begin'); }}>
        <p>Confirm your password to enroll an authenticator before opening company administration.</p>
        <label>Platform password<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <Button type="submit" disabled={busy || !password}>Set up authenticator</Button>
      </form>}
      {(security.enrolled || setup) && <form onSubmit={event => { event.preventDefault(); authenticate(setup ? 'confirm' : 'verify'); }}>
        {setup && <><p>Add this setup key to your authenticator app. Enrollment expires after five minutes.</p><label>Authenticator setup key<input readOnly value={setup.secret} autoComplete="off" /></label></>}
        <label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} value={authenticatorCode} onChange={event => setAuthenticatorCode(event.target.value.replace(/\D/g, ''))} /></label>
        <Button type="submit" disabled={busy || authenticatorCode.length !== 6}>Verify authenticator</Button>
      </form>}
    </Card>}
    {security?.verified && <>
    <Card style={{ padding: 20 }}>
      <Button variant="secondary" onClick={exportUsage} disabled={!rows.length}>Export company usage CSV</Button>
      <Select label="Company" value={selected} onChange={event => choose(event.target.value)}>
        <option value="">Choose a company</option>
        {rows.map(row => <option key={row.account_id} value={row.account_id}>{row.account_id} / {row.account_name} / {row.review_status || 'UNREVIEWED'}</option>)}
      </Select>
      {form && <form onSubmit={save} style={{ display: 'grid', gap: 16, marginTop: 20 }}>
        {Object.keys(options).map(key => <Select key={key} label={key.replaceAll('_', ' ')} value={form[key === 'status' ? 'account_status' : key]} onChange={event => setForm({ ...form, [key === 'status' ? 'account_status' : key]: event.target.value })}>
          {options[key].map(value => <option key={value}>{value}</option>)}
        </Select>)}
        <label>Audit reason<input minLength={10} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <label>Feature flags JSON<textarea rows={6} value={featureFlags} onChange={event => setFeatureFlags(event.target.value)} /></label>
        <label>Confirm platform password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update company policy'}</Button>
      </form>}
      {selected && (() => {
        const row = rows.find(item => String(item.account_id) === String(selected));
        if (!row) return null;
        return <div style={{ marginTop: 20 }}>
          <h3>Observed provider connections</h3>
          <p>{row.provider_connections?.length ? row.provider_connections.map(item => `${item.provider}: ${item.status}`).join(' · ') : 'No provider connections recorded.'}</p>
          <h3>Usage</h3>
          <p>{Object.entries(row.usage || {}).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(' · ')}</p>
          <p><strong>Last 30 days:</strong> {Object.entries(row.usage_30d || {}).filter(([key]) => key !== 'window_days').map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(' · ')}</p>
          {row.alerts?.length > 0 && <div><h3>Operational alerts</h3><ul>{row.alerts.map((alert, index) => <li key={`${alert.code}-${index}`}><strong>{alert.severity}:</strong> {alert.message}</li>)}</ul></div>}
          <p>{row.cost?.message}</p>
          <h3>Time-limited support access</h3>
          <div style={{ display: 'grid', gap: 12, maxWidth: 620 }}>
            <label>Ticket reference<input maxLength={120} value={supportTicket} onChange={event => setSupportTicket(event.target.value)} /></label>
            <p>Use the audit reason and platform password fields above. Grants expire after one hour.</p>
            <Button variant="secondary" disabled={busy || !supportTicket.trim()} onClick={grantSupport}>Grant audited support access</Button>
          </div>
          {row.support_access?.length > 0 && <ul>{row.support_access.map(grant => <li key={grant.id}>{grant.ticket_reference} · expires {grant.expires_at} <Button variant="secondary" disabled={busy} onClick={() => revokeSupport(grant.id)}>Revoke</Button></li>)}</ul>}
        </div>;
      })()}
    </Card>
    </>}
  </main>;
}
