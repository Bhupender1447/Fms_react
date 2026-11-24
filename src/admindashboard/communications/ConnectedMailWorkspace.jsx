import React, {useEffect, useMemo, useRef, useState} from 'react';
import axios from 'axios';
import {Link, useLocation} from 'react-router-dom';
import {
  FiAlertCircle, FiCheck, FiChevronDown, FiExternalLink, FiInbox, FiMail, FiPaperclip,
  FiRefreshCw, FiSearch, FiSend, FiSettings, FiShield, FiStar, FiUser, FiX
} from 'react-icons/fi';
import {BASE_URL} from '../../config';
import './communications.css';

const errorOf = error => error.response?.data?.message || error.message || 'The mailbox action failed.';
const requestKey = () => `mail-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const folders = [
  ['inbox', 'Inbox', FiInbox], ['starred', 'Starred', FiStar], ['sent', 'Sent', FiSend],
  ['drafts', 'Drafts', FiMail], ['attachments', 'Attachments', FiPaperclip]
];

export default function ConnectedMailWorkspace({onAuthorizeNavigate = url => window.location.assign(url)}) {
  const location = useLocation();
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${BASE_URL}api/account-contexts`, {withCredentials: true, signal: controller.signal})
      .then(({data: reply}) => {
        if (reply.status !== true || !Array.isArray(reply.accounts)) {
          throw new Error('Authorized company accounts are unavailable.');
        }
        if (!controller.signal.aborted) {
          setAccounts(reply.accounts);
          const wanted = new URLSearchParams(location.search).get('account_id');
          setAccount(reply.accounts.some(item => String(item.account_id) === wanted)
            ? wanted
            : reply.accounts.length === 1 ? String(reply.accounts[0].account_id) : '');
        }
      })
      .catch(failure => { if (!controller.signal.aborted) setError(errorOf(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [location.search]);

  const outcome = new URLSearchParams(location.search).get('oauth');
  return <main className="content-wrapper ifm-comms ifm-mail-workspace">
    <header className="ifm-mail-topbar">
      <div className="ifm-mail-title">
        <span className="ifm-mail-logo"><FiMail /></span>
        <div><p className="ifm-comms-eyebrow">ISOVIA COMMUNICATIONS</p><h1>Email &amp; Messaging</h1></div>
      </div>
      <div className="ifm-mail-top-actions">
        <Link to="/invoices"><FiExternalLink /> Invoice emails</Link>
        <label className="ifm-mail-company compact">
          <span>Company</span>
          <select value={account} onChange={event => setAccount(event.target.value)} disabled={loading} aria-label="Company account">
            <option value="">Choose company</option>
            {accounts.map(item => <option key={item.account_id} value={item.account_id}>{item.account_name}</option>)}
          </select>
        </label>
      </div>
    </header>
    {outcome === 'declined' && <div className="ifm-mail-banner warning" role="status"><FiAlertCircle /> Google authorization was not completed. Review the connection status below and try again.</div>}
    {outcome === 'connected' && <div className="ifm-mail-banner success" role="status"><FiCheck /> Google authorization returned to IFM. Your mailbox status is being verified.</div>}
    {error && <div className="ifm-mail-banner danger" role="alert"><FiAlertCircle /> {error}</div>}
    {loading && <div className="ifm-mail-loading" role="status"><span /> Loading your authorized companies...</div>}
    {!loading && !accounts.length && <section className="ifm-mail-welcome"><FiUser /><h2>No company workspace is available</h2><p>Ask an IFM administrator to grant you an active company membership.</p></section>}
    {!loading && accounts.length > 1 && !account && <section className="ifm-mail-welcome"><FiMail /><h2>Choose a company workspace</h2><p>Select the company whose mailbox and conversations you want to manage.</p></section>}
    {account && <MailboxWorkspace key={account} account={account} onAuthorizeNavigate={onAuthorizeNavigate}
      openSettings={location.pathname.endsWith('/accounts')} />}
  </main>;
}

function MailboxWorkspace({account, onAuthorizeNavigate, openSettings = false}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [approved, setApproved] = useState(false);
  const [selected, setSelected] = useState('');
  const [disconnect, setDisconnect] = useState('');
  const [folder, setFolder] = useState('inbox');
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState(null);
  const [mailLoading, setMailLoading] = useState(false);
  const [verified, setVerified] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(openSettings);
  const gate = useRef(false);
  const alive = useRef(true);
  const testKey = useRef(requestKey());
  const base = `${BASE_URL}api/invoice-mail/accounts/${account}`;
  const rows = data?.connections.filter(row => row.provider === 'GMAIL') || [];
  const connection = rows.find(row => String(row.id) === selected);
  const canConfigure = !!data?.can_configure;
  const redirectReady = data?.setup.redirect_registered !== false;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(base, {withCredentials: true, signal: controller.signal})
      .then(({data: reply}) => {
        if (reply.status !== true || !Array.isArray(reply.connections) || !reply.setup) throw new Error('Mailbox configuration is unavailable.');
        if (!controller.signal.aborted) {
          setData(reply);
          const gmail = reply.connections.filter(row => row.provider === 'GMAIL' && row.status === 'CONNECTED');
          setSelected(old => gmail.some(row => String(row.id) === old) ? old : gmail.length ? String(gmail[0].id) : '');
        }
      })
      .catch(failure => { if (!controller.signal.aborted) { setData(null); setError(errorOf(failure)); } });
    return () => controller.abort();
  }, [base, reload]);

  useEffect(() => {
    if (!connection) { setMessages([]); setMessage(null); return; }
    const controller = new AbortController();
    setMailLoading(true);
    axios.get(`${base}/messages`, {
      withCredentials: true,
      signal: controller.signal,
      params: {connection_id: connection.id, folder, search}
    }).then(({data: reply}) => {
      if (reply.status !== true || !Array.isArray(reply.messages)) throw new Error('Mailbox messages are unavailable.');
      if (!controller.signal.aborted) {
        setMessages(reply.messages);
        setMessage(current => reply.messages.find(item => item.id === current?.id) || null);
      }
    }).catch(failure => {
      if (!controller.signal.aborted) setError(errorOf(failure));
    }).finally(() => { if (!controller.signal.aborted) setMailLoading(false); });
    return () => controller.abort();
  }, [base, connection, folder, reload, search]);

  const run = async (action, body, done) => {
    if (gate.current) return;
    gate.current = true;
    setBusy(true); setError(''); setNotice('');
    try {
      const {data: reply} = await axios.post(`${base}/${action}`, body, {withCredentials: true});
      if (reply.status !== true) throw new Error(reply.message || 'Mailbox action was not confirmed.');
      if (alive.current) { done?.(reply); if (action !== 'connect') setReload(value => value + 1); }
      return reply;
    } catch (failure) {
      if (alive.current) setError(errorOf(failure));
      return null;
    } finally {
      gate.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const connect = () => run('connect', {}, reply => {
    if (!reply.authorization_url?.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')) {
      throw new Error('The server returned an invalid Google authorization address.');
    }
    onAuthorizeNavigate(reply.authorization_url);
  });
  const visibleMessages = useMemo(() => messages || [], [messages]);

  if (!data && !error) return <div className="ifm-mail-loading" role="status"><span /> Loading company mailbox...</div>;

  return <>
    {error && <div className="ifm-mail-banner danger" role="alert"><FiAlertCircle /> {error}<button type="button" aria-label="Dismiss mailbox error" onClick={() => setError('')}><FiX /></button></div>}
    {notice && <div className="ifm-mail-banner success" role="status"><FiCheck /> {notice}</div>}
    {data?.setup && data.setup.redirect_registered === false && <div className="ifm-mail-oauth-warning" role="alert">
      <div className="ifm-mail-warning-icon"><FiAlertCircle /></div>
      <div><strong>Google sign-in needs one setup fix</strong><p>The app will not launch an invalid OAuth request. Register the callback below in Google Cloud, then replace the server-private OAuth client JSON.</p>
        <label>Google OAuth callback<input readOnly value={data.setup.redirect_uri} onFocus={event => event.target.select()} /></label>
      </div>
      <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Open Google Cloud <FiExternalLink /></a>
    </div>}

    <section className="ifm-mail-app" aria-label="Email messenger">
      <aside className="ifm-mail-sidebar">
        <div className="ifm-mail-account-picker">
          <span className="gmail-avatar">G</span>
          <label>Active mailbox<select value={selected} onChange={event => { setSelected(event.target.value); setApproved(false); setVerified(null); testKey.current = requestKey(); }} aria-label="Company Gmail mailbox">
            <option value="">Choose mailbox</option>
            {rows.map(row => <option key={row.id} value={row.id}>{row.sender_email}</option>)}
          </select></label>
          <FiChevronDown />
        </div>
        <button type="button" className="ifm-mail-compose" disabled title="New outbound email remains managed through approved invoice workflows.">Compose <FiMail /></button>
        <nav aria-label="Mailbox folders">
          {folders.map(([id, label, Icon]) => <button key={id} type="button" className={folder === id ? 'active' : ''} onClick={() => { setFolder(id); setMessage(null); }}>
            <Icon /><span>{label}</span>{folder === id && connection && <small>{visibleMessages.length}</small>}
          </button>)}
        </nav>
        <div className="ifm-mail-sidebar-bottom">
          <button type="button" onClick={() => setSettingsOpen(true)}><FiSettings /> Connection settings</button>
          <span><span className={`connection-dot ${connection ? '' : 'offline'}`} />{connection ? 'Gmail connected' : 'Not connected'}</span>
        </div>
      </aside>

      <section className="ifm-mail-inbox" aria-label="Message list">
        <header><div><p className="ifm-comms-eyebrow">MAILBOX</p><h2>{folders.find(([id]) => id === folder)?.[1] || 'Inbox'}</h2></div>
          <button type="button" className="icon-button" aria-label="Refresh messages" disabled={!connection || mailLoading} onClick={() => setReload(value => value + 1)}><FiRefreshCw className={mailLoading ? 'spinning' : ''} /></button>
        </header>
        <label className="ifm-mail-search"><FiSearch /><input aria-label="Search messages" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search mail" /></label>
        {!connection ? <div className="ifm-mail-empty"><span className="empty-envelope"><FiMail /></span><h3>Bring your Gmail conversations here</h3><p>Connect an authorized company mailbox to read messages in a focused, secure workspace.</p><button type="button" className="ifm-comms-primary" disabled={busy || !canConfigure || !data.setup.configured || !redirectReady} onClick={connect}>Connect Gmail / Google Workspace</button></div>
          : mailLoading ? <div className="ifm-mail-skeletons" aria-label="Loading messages">{[1, 2, 3, 4].map(value => <span key={value} />)}</div>
          : visibleMessages.length ? <div className="ifm-mail-message-list">{visibleMessages.map(item => <button key={item.id} type="button" className={message?.id === item.id ? 'selected' : ''} onClick={() => setMessage(item)}>
            <span className="sender-avatar">{(item.from.match(/[A-Z0-9]/i)?.[0] || '?').toUpperCase()}</span>
            <span className="message-copy"><span className="message-line"><strong className={item.unread ? 'unread' : ''}>{item.from}</strong><time>{new Date(item.received_at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}</time></span>
              <span className="message-subject">{item.subject}</span><span className="message-snippet">{item.snippet || item.body_text}</span>
              <span className="message-flags">{item.starred && <FiStar className="starred" />}{item.has_attachments && <FiPaperclip />}{item.unread && <i>New</i>}</span></span>
          </button>)}</div>
          : <div className="ifm-mail-empty small"><FiInbox /><h3>No messages here</h3><p>Try another folder or a different search.</p></div>}
      </section>

      <article className="ifm-mail-reader" aria-label="Conversation reader">
        {message ? <>
          <header><span className="reader-folder">{folders.find(([id]) => id === folder)?.[1]}</span><div><button type="button" disabled title="Marking provider messages is not enabled."><FiStar /></button><button type="button" disabled title="Reply remains managed through approved workflows."><FiSend /></button></div></header>
          <div className="reader-content"><h2>{message.subject}</h2><div className="reader-person"><span className="sender-avatar large">{(message.from.match(/[A-Z0-9]/i)?.[0] || '?').toUpperCase()}</span><div><strong>{message.from}</strong><span>to {message.to}</span></div><time>{new Date(message.received_at).toLocaleString()}</time></div>
            <div className="ifm-mail-body">{message.body_text || message.snippet || 'This message has no readable text content.'}</div>
            <div className="reader-hint"><FiShield /><span>Message content is read-only. Invoice and operational replies still require the existing reviewed workflows.</span></div>
          </div>
        </> : <div className="ifm-mail-reader-placeholder"><div className="reader-orbit"><FiMail /></div><h2>{connection ? 'Select a conversation' : 'Your conversations, in context'}</h2><p>{connection ? 'Choose a message to read it without leaving IFM.' : 'A calm, complete inbox experience for Gmail and Google Workspace.'}</p><div className="reader-benefits"><span><FiShield /> Private OAuth</span><span><FiMail /> Gmail-native sync</span><span><FiPaperclip /> Attachment awareness</span></div></div>}
      </article>
    </section>

    {settingsOpen && <div className="ifm-mail-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }}>
      <section className="ifm-mail-settings" role="dialog" aria-modal="true" aria-labelledby="mail-settings-title">
        <header><div><p className="ifm-comms-eyebrow">ACCOUNT SETTINGS</p><h2 id="mail-settings-title">Mailbox connections</h2></div><button type="button" className="icon-button" aria-label="Close mailbox settings" onClick={() => setSettingsOpen(false)}><FiX /></button></header>
        <div className="ifm-mail-grid">
          <section className="ifm-mail-card"><p className="ifm-comms-eyebrow">1 / CONNECT</p><h2>Gmail / Google Workspace</h2><p>Sign in through Google. IFM never receives your Google password.</p>
            <p><strong>OAuth client:</strong> {data.setup.configured ? 'Configured on the server' : 'Not configured'}</p>
            <p><strong>Live invoice delivery:</strong> {data.setup.send_enabled ? 'Enabled for approved sends' : 'Disabled on the server'}</p>
            <button type="button" className="ifm-comms-primary" disabled={busy || !canConfigure || !data.setup.configured || !redirectReady} onClick={connect}>Connect Gmail / Google Workspace</button>
            {!canConfigure && <p>Ask a company administrator to connect or test this company's mailbox.</p>}
            <details><summary>Google setup / redirect troubleshooting</summary><ol><li>Enable Gmail API in the Google Cloud project.</li><li>Add this exact authorized redirect URI to the web OAuth client.</li><li>Replace the server-private client JSON when the registration changes.</li><li>Add the mailbox as a test user while the app is in testing mode.</li></ol>
              <label>Google OAuth callback<input readOnly value={data.setup.redirect_uri} onFocus={event => event.target.select()} /></label><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Open Google Cloud credentials</a>
            </details>
          </section>
          <section className="ifm-mail-card"><p className="ifm-comms-eyebrow">2 / VERIFY</p><h2>Connected company mailboxes</h2>
            {!rows.length ? <p>No Gmail mailbox is connected to this company yet.</p> : <><label>Company Gmail mailbox<select value={selected} onChange={event => setSelected(event.target.value)}><option value="">Choose a mailbox</option>{rows.map(row => <option key={row.id} value={row.id}>{row.sender_email} / {row.status}</option>)}</select></label>
              {connection && <><p><strong>{connection.sender_email}</strong><br />Status: {connection.status}</p><button type="button" disabled={busy || !canConfigure || connection.status !== 'CONNECTED'} onClick={() => run('verify', {connection_id: connection.id}, reply => { setVerified(reply); setNotice('Google verified the connected mailbox identity.'); })}>Verify Gmail connection</button>
                {verified && <p role="status">Verified {verified.sender_email} at {verified.checked_at} UTC.</p>}
                <details><summary>Disconnect this company mailbox</summary><p>This removes IFM's token. It does not delete Gmail messages.</p><label><input type="checkbox" checked={disconnect === selected} disabled={busy || !canConfigure} onChange={event => setDisconnect(event.target.checked ? selected : '')} />Disconnect {connection.sender_email}</label><button type="button" disabled={busy || disconnect !== selected || !canConfigure} onClick={() => run('disconnect', {connection_id: connection.id}, () => { setDisconnect(''); setVerified(null); setApproved(false); setNotice('Company mailbox disconnected from IFM.'); })}>Disconnect mailbox</button></details>
              </>}
            </>}
          </section>
        </div>
        <section className="ifm-mail-card"><p className="ifm-comms-eyebrow">3 / TEST</p><h2>Send a test email to your mailbox</h2><p>The test is sent only to the selected mailbox and contains no invoices, customer data or attachments.</p>
          <p><strong>Recipient:</strong> {connection?.sender_email || 'Choose a connected Gmail mailbox'}</p>
          <label className="ifm-mail-check"><input type="checkbox" checked={approved} disabled={busy || !canConfigure || connection?.status !== 'CONNECTED' || !data.setup.send_enabled} onChange={event => setApproved(event.target.checked)} />I approve sending one test message to this connected mailbox.</label>
          <button type="button" className="ifm-comms-primary" disabled={busy || !approved || !connection || connection.status !== 'CONNECTED' || !canConfigure || !data.setup.send_enabled} onClick={() => run('test', {connection_id: connection.id, approve: true, request_key: testKey.current}, reply => { setApproved(false); testKey.current = requestKey(); setNotice(reply.test.status === 'SENT' ? 'Gmail accepted the test email. Open your mailbox to confirm receipt.' : reply.test.status === 'LOCAL_CAPTURED' ? 'Local test capture only; no email was delivered.' : `Test status: ${reply.test.status}. Check the result below.`); })}>{busy ? 'Working...' : 'Send test email to my mailbox'}</button>
          <div className="ifm-mail-table"><table><thead><tr><th>Mailbox</th><th>Status</th><th>Requested (UTC)</th><th>Result</th></tr></thead><tbody>{(data.tests || []).map(test => <tr key={test.id}><td>{rows.find(row => String(row.id) === String(test.connection_id))?.sender_email || 'Connection test'}</td><td>{test.status}</td><td>{test.created_at}</td><td>{test.error_message || (test.status === 'SENT' ? 'Provider accepted; receipt not confirmed' : '')}</td></tr>)}{!data.tests?.length && <tr><td colSpan={4}>No connection tests recorded for this company.</td></tr>}</tbody></table></div>
        </section>
      </section>
    </div>}
  </>;
}
