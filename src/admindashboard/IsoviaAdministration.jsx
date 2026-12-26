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

  async function load() {
    const reply = await axios.get(`${BASE_URL}api/isovia-admin/companies`, { withCredentials: true });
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

  async function save(event) {
    event.preventDefault();
    if (!form || !password || reason.trim().length < 10) {
      setError('Select a company, enter your password, and provide a 10-character audit reason.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
      await axios.post(`${BASE_URL}api/isovia-admin/companies/update`, {
        ...form,
        reauth_password: password,
        reason: reason.trim(),
        feature_flags: JSON.parse(featureFlags || '{}'),
      }, {
        withCredentials: true,
        headers: { 'X-IFM-CSRF': csrf.data.token },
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
    <Card style={{ padding: 20 }}>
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
          <p>{row.cost?.message}</p>
        </div>;
      })()}
    </Card>
  </main>;
}
