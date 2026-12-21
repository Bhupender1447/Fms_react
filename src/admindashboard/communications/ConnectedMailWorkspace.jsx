import React, {useEffect, useMemo, useRef, useState} from 'react';
import axios from 'axios';
import {Link, useLocation} from 'react-router-dom';
import {
  FiAlertCircle, FiCheck, FiChevronDown, FiExternalLink, FiInbox, FiMail, FiPaperclip,
  FiRefreshCw, FiSearch, FiSend, FiSettings, FiShield, FiStar, FiUser, FiX,
  FiArrowLeft, FiArrowRight, FiMessageSquare, FiSliders, FiCopy
} from 'react-icons/fi';
import {BASE_URL} from '../../config';
import './communications.css';

const errorOf = error => error.response?.data?.message || error.message || 'The mailbox action failed.';
const requestKey = () => `mail-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const folders = [
  ['sent', 'Sent', FiSend], ['inbox', 'Inbox', FiInbox], ['starred', 'Starred', FiStar],
  ['drafts', 'Drafts', FiMail], ['attachments', 'Attachments', FiPaperclip]
];
const dateLabel = (value,full=false) => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString(undefined,full?{dateStyle:'medium',timeStyle:'short'}:{month:'short',day:'numeric'}) : 'Date unavailable';

function SettingsDialog({children,onClose}) {
  const ref=useRef(null);
  useEffect(()=>{const previous=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow='hidden';ref.current?.showModal();return()=>{document.body.style.overflow=overflow;previous?.focus?.();};},[]);
  return <dialog ref={ref} className="ifm-mail-settings-dialog" aria-labelledby="mail-settings-title" onCancel={event=>{event.preventDefault();onClose();}}>{children}</dialog>;
}

export default function ConnectedMailWorkspace({onAuthorizeNavigate = url => window.location.assign(url)}) {
  const location = useLocation();
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [channel,setChannel]=useState('email');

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
        <div><p className="ifm-comms-eyebrow">ISOVIA COMMUNICATIONS</p><h1>Email &amp; Messaging</h1><p className="ifm-mail-subtitle">Keep your business conversations close to the freight they move.</p></div>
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
    <nav className="ifm-mail-channel-tabs" aria-label="Communication channels"><button type="button" aria-pressed={channel==='email'} className={channel==='email'?'active':''} onClick={()=>setChannel('email')}><FiMail/> Email workspace</button><button type="button" aria-pressed={channel==='messaging'} className={channel==='messaging'?'active':''} onClick={()=>setChannel('messaging')}><FiMessageSquare/> Messaging channels</button><span>Company-scoped conversations</span></nav>
    {outcome === 'declined' && <div className="ifm-mail-banner warning" role="status"><FiAlertCircle /> Google authorization was not completed. Review the connection status below and try again.</div>}
    {outcome === 'connected' && <div className="ifm-mail-banner success" role="status"><FiCheck /> Google authorization returned to IFM. Your mailbox status is being verified.</div>}
    {error && <div className="ifm-mail-banner danger" role="alert"><FiAlertCircle /> {error}<Link to="/admin-login?returnTo=%2Fworkspace%2Femail">Sign in to your workspace</Link></div>}
    {loading && <div className="ifm-mail-loading" role="status"><span /> Loading your authorized companies...</div>}
    {!loading && !error && !accounts.length && <section className="ifm-mail-welcome"><FiUser /><h2>No company workspace is available</h2><p>Ask an IFM administrator to grant you an active company membership.</p></section>}
    {!loading && accounts.length > 1 && !account && <section className="ifm-mail-welcome"><FiMail /><h2>Choose a company workspace</h2><p>Select the company whose mailbox and conversations you want to manage.</p></section>}
    {account && channel==='messaging' && <section className="ifm-channel-hub"><div><p className="ifm-comms-eyebrow">YOUR CHANNELS</p><h2>One place to keep the conversation moving.</h2><p>Email delivery history is available in the email workspace. Additional messaging channels will appear here when your company connects them.</p></div><div className="ifm-channel-grid">{['WhatsApp Business','Microsoft Teams','Internal team messaging'].map(name=><article key={name}><FiMessageSquare/><span>Not connected</span><h3>{name}</h3><p>No conversations or messages are being imported from this channel.</p></article>)}</div><button type="button" onClick={()=>setChannel('email')}>Return to email <FiArrowRight/></button></section>}
    {account && channel==='email' && <MailboxWorkspace key={account} account={account} onAuthorizeNavigate={onAuthorizeNavigate}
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
  const [folder, setFolder] = useState('sent');
  const [search, setSearch] = useState('');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const [sort,setSort]=useState('newest');
  const [compact,setCompact]=useState(false);
  const [updated,setUpdated]=useState(null);
  const [messageError,setMessageError]=useState('');
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState(null);
  const [mailLoading, setMailLoading] = useState(false);
  const [verified, setVerified] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(openSettings);
  const gate = useRef(false);
  const alive = useRef(true);
  const testKey = useRef(requestKey());
  const searchRef=useRef(null);
  const base = `${BASE_URL}api/invoice-mail/accounts/${account}`;
  const rows = data?.connections.filter(row => ['GMAIL','SMTP'].includes(row.provider)) || [];
  const connection = rows.find(row => String(row.id) === selected && row.status==='CONNECTED');
  const connectionId=connection?.id;
  const configurationLoaded=!!data;
  const canConfigure = !!data?.can_configure;
  const redirectReady = data?.setup.redirect_registered !== false;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(()=>{const timer=setTimeout(()=>setQuery(search.trim()),300);return()=>clearTimeout(timer);},[search]);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(base, {withCredentials: true, signal: controller.signal})
      .then(({data: reply}) => {
        if (reply.status !== true || !Array.isArray(reply.connections) || !reply.setup) throw new Error('Mailbox configuration is unavailable.');
        if (!controller.signal.aborted) {
          setData(reply);
          const gmail = reply.connections.filter(row => ['GMAIL','SMTP'].includes(row.provider) && row.status === 'CONNECTED');
          setSelected(old => gmail.some(row => String(row.id) === old) ? old : gmail.length ? String(gmail[0].id) : '');
        }
      })
      .catch(failure => { if (!controller.signal.aborted) { setData(null); setError(errorOf(failure)); } });
    return () => controller.abort();
  }, [base, reload]);

  useEffect(() => {
    if (!configurationLoaded) { setMessages([]); setMessage(null); setMailLoading(false); return; }
    const controller = new AbortController();
    setMailLoading(true);setMessages([]);setMessage(null);setMessageError('');
    axios.get(`${base}/messages`, {
      withCredentials: true,
      signal: controller.signal,
      params: {connection_id: connectionId, folder, search:query}
    }).then(({data: reply}) => {
        if (reply.status !== true || !Array.isArray(reply.messages) || (reply.account_id!==undefined&&String(reply.account_id)!==String(account))) throw new Error('Mailbox messages are unavailable.');
      if (!controller.signal.aborted) {
        setMessages(reply.messages);
        setUpdated(new Date());
      }
    }).catch(failure => {
      if (!controller.signal.aborted) setMessageError(errorOf(failure));
    }).finally(() => { if (!controller.signal.aborted) setMailLoading(false); });
    return () => controller.abort();
  }, [base, account, connectionId, configurationLoaded, folder, reload, query]);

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
  const visibleMessages = useMemo(() => messages.filter(item=>filter==='attachments'?item.has_attachments:filter==='unread'?item.unread:true).slice().sort((a,b)=>(sort==='oldest'?1:-1)*((Date.parse(a.received_at)||0)-(Date.parse(b.received_at)||0))), [messages,filter,sort]);
  const selectedIndex=visibleMessages.findIndex(item=>item.id===message?.id);
  useEffect(()=>{if(message&&!visibleMessages.some(item=>item.id===message.id))setMessage(null);},[visibleMessages,message]);
  const selectMailbox=value=>{setSelected(value);setMessage(null);setMessages([]);setApproved(false);setVerified(null);setDisconnect('');setMessageError('');testKey.current=requestKey();};
  const copyRecipient=async()=>{try{await navigator.clipboard.writeText(message.to || '');setNotice('Recipient copied.');}catch{setNotice('Copy is unavailable. Select the recipient address to copy it.');}};

  if (!data && !error) return <div className="ifm-mail-loading" role="status"><span /> Loading company mailbox...</div>;
  if(!data)return <div className="ifm-mail-banner danger" role="alert"><FiAlertCircle/><div><strong>Mailbox workspace unavailable</strong><p>{error}</p></div><button type="button" onClick={()=>{setError('');setReload(value=>value+1);}}>Try again</button></div>;

  return <>
    {error && <div className="ifm-mail-banner danger" role="alert"><FiAlertCircle /> {error}<button type="button" aria-label="Dismiss mailbox error" onClick={() => setError('')}><FiX /></button></div>}
    {notice && <div className="ifm-mail-banner success" role="status"><FiCheck /> {notice}</div>}
    {data?.setup && data.setup.redirect_registered === false && <details className="ifm-mail-setup-notice"><summary><FiAlertCircle/> Google connection needs attention <span>View setup details</span></summary><div className="ifm-mail-oauth-warning">
      <div className="ifm-mail-warning-icon"><FiAlertCircle /></div>
      <div><strong>Google sign-in needs one setup fix</strong><p>The app will not launch an invalid OAuth request. Register the callback below in Google Cloud, then replace the server-private OAuth client JSON.</p>
        <label>Google OAuth callback<input readOnly value={data.setup.redirect_uri} onFocus={event => event.target.select()} /></label>
      </div>
      <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Open Google Cloud <FiExternalLink /></a>
    </div></details>}

    <section className="ifm-mail-overview" aria-label="Communication overview"><div><span className={`connection-dot ${connection?'':'offline'}`}/><span>Sending connection<strong>{connection?'Ready for reviewed sends':'Not connected'}</strong></span></div><div><FiSend/><span>Records in this folder<strong>{mailLoading?'…':messageError?'—':messages.length}</strong></span></div><div><FiPaperclip/><span>Records with attachments<strong>{mailLoading?'…':messageError?'—':messages.filter(item=>item.has_attachments).length}</strong></span></div><div><FiShield/><span>Sending workflow<strong>Review before delivery</strong></span></div></section>
    <div className="ifm-mail-source-note"><FiInbox/><p><strong>IFM email history.</strong> These are saved delivery records, not a synchronized incoming inbox. Incoming Gmail, live chat and full message attachments are not available here yet.</p><Link to="/invoices">Prepare an invoice email <FiArrowRight/></Link></div>

    <section className={`ifm-mail-app ${message?'has-selection':''} ${compact?'is-compact':''}`} aria-label="Email messenger" onKeyDown={event=>{if(event.key==='Escape')setMessage(null);}}>
      <aside className="ifm-mail-sidebar">
        <div className="ifm-mail-account-picker">
          <span className="gmail-avatar"><FiMail/></span>
          <label>Active sender<select value={selected} onChange={event => selectMailbox(event.target.value)} aria-label="Company sending mailbox">
            <option value="">Choose mailbox</option>
            {rows.map(row => <option key={row.id} value={row.id}>{row.sender_email}</option>)}
          </select></label>
          <FiChevronDown />
        </div>
        <Link className="ifm-mail-compose" to="/invoices">Prepare email <FiMail /></Link>
        <nav aria-label="Mailbox folders">
          {folders.map(([id, label, Icon]) => <button key={id} type="button" className={folder === id ? 'active' : ''} onClick={() => { setFolder(id); setMessage(null); }}>
            <Icon /><span>{label}</span>{folder === id && connection && !messageError && !mailLoading && <small>{messages.length}</small>}
          </button>)}
        </nav>
        <div className="ifm-mail-sidebar-bottom">
          <button type="button" onClick={() => setSettingsOpen(true)}><FiSettings /> Connection settings</button>
          <span><span className={`connection-dot ${connection ? '' : 'offline'}`} />{connection ? 'Sending connection ready' : 'Not connected'}</span>
        </div>
      </aside>

      <section className="ifm-mail-inbox" aria-label="Message list">
        <header><div><p className="ifm-comms-eyebrow">MAILBOX</p><h2>{folders.find(([id]) => id === folder)?.[1] || 'Inbox'}</h2></div>
          <button type="button" className="icon-button" aria-label="Refresh messages" disabled={mailLoading} onClick={() => setReload(value => value + 1)}><FiRefreshCw className={mailLoading ? 'spinning' : ''} /></button>
        </header>
        <label className="ifm-mail-search"><FiSearch /><input ref={searchRef} aria-label="Search messages" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search subject, recipient or type" />{search&&<button type="button" aria-label="Clear message search" onClick={()=>{setSearch('');searchRef.current?.focus();}}><FiX/></button>}</label>
        <div className="ifm-mail-list-tools"><label><FiSliders/><select aria-label="Filter message records" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">All records</option><option value="attachments">With attachments</option><option value="unread">Unread only</option></select></label><select aria-label="Sort message records" value={sort} onChange={event=>setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select><button type="button" aria-label={compact?'Use comfortable message spacing':'Use compact message spacing'} aria-pressed={compact} onClick={()=>setCompact(value=>!value)}>☷</button></div>
        <p className="ifm-mail-list-status" role="status">{mailLoading?'Updating records…':messageError?'Records could not be loaded':`${visibleMessages.length} shown · Up to 50 saved records`}{updated&&!mailLoading&&!messageError&&<span>Updated {updated.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</span>}</p>
        {!connection&&!messages.length&&!mailLoading&&!messageError ? <div className="ifm-mail-empty"><span className="empty-envelope"><FiMail /></span><h3>Set up your company sender</h3><p>Review company connection settings to prepare outgoing emails. Saved delivery history remains available after a sender is disconnected.</p><button type="button" className="ifm-comms-primary" onClick={()=>setSettingsOpen(true)}>Review connection settings</button></div>
          : messageError ? <div className="ifm-mail-empty small" role="alert"><FiAlertCircle/><h3>Could not load this folder</h3><p>{messageError}</p><button type="button" onClick={()=>setReload(value=>value+1)}>Retry message loading</button></div>
          : mailLoading ? <div className="ifm-mail-skeletons" aria-label="Loading messages">{[1, 2, 3, 4].map(value => <span key={value} />)}</div>
          : visibleMessages.length ? <div className="ifm-mail-message-list" onKeyDown={event=>{if(!['ArrowDown','ArrowUp'].includes(event.key)||event.target.tagName!=='BUTTON')return;const buttons=Array.from(event.currentTarget.querySelectorAll('button'));const index=buttons.indexOf(event.target);event.preventDefault();buttons[Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1)))]?.focus();}}>{visibleMessages.map(item => <button key={item.id} type="button" aria-pressed={message?.id===item.id} className={message?.id === item.id ? 'selected' : ''} onClick={() => setMessage(item)}>
            <span className="sender-avatar">{(item.from.match(/[A-Z0-9]/i)?.[0] || '?').toUpperCase()}</span>
            <span className="message-copy"><span className="message-line"><strong className={item.unread ? 'unread' : ''}>{folder==='sent'?item.to:item.from}</strong><time>{dateLabel(item.received_at)}</time></span>
              <span className="message-subject">{item.subject || '(No subject)'}</span><span className="message-snippet">{item.snippet || item.body_text}</span>
              <span className="message-flags">{item.starred && <FiStar className="starred" />}{item.has_attachments && <FiPaperclip />}{item.unread && <i>New</i>}</span></span>
          </button>)}</div>
          : <div className="ifm-mail-empty small"><FiInbox /><h3>{folder==='inbox'?'Incoming email is not connected':folder==='starred'?'Provider stars are not connected':'No matching records'}</h3><p>{folder==='inbox'||folder==='starred'?'Open Sent to review delivery history saved by IFM.':'Try a different search or clear the filters.'}</p>{(search||filter!=='all')&&<button type="button" onClick={()=>{setSearch('');setFilter('all');}}>Clear search and filters</button>}</div>}
      </section>

      <article className="ifm-mail-reader" aria-label="Conversation reader">
        {message ? <>
          <header><button type="button" className="reader-back" aria-label="Back to message list" onClick={()=>setMessage(null)}><FiArrowLeft/></button><span className="reader-folder">{folders.find(([id]) => id === folder)?.[1]} / saved record</span><div><button type="button" aria-label="Previous message" disabled={selectedIndex<=0} onClick={()=>setMessage(visibleMessages[selectedIndex-1])}><FiArrowLeft/></button><button type="button" aria-label="Next message" disabled={selectedIndex<0||selectedIndex>=visibleMessages.length-1} onClick={()=>setMessage(visibleMessages[selectedIndex+1])}><FiArrowRight/></button><button type="button" aria-label="Close message" onClick={()=>setMessage(null)}><FiX/></button></div></header>
          <div className="reader-content"><h2>{message.subject || '(No subject)'}</h2><div className="reader-person"><span className="sender-avatar large">{(message.from.match(/[A-Z0-9]/i)?.[0] || '?').toUpperCase()}</span><div><strong>{message.from}</strong><span>to {message.to}</span></div><time>{dateLabel(message.received_at,true)}</time></div>
            <div className="ifm-mail-body">{message.body_text || message.snippet || 'This message has no readable text content.'}</div>
            <div className="ifm-mail-reader-actions"><button type="button" onClick={copyRecipient} disabled={!message.to}><FiCopy/> Copy recipient</button><Link to="/invoices"><FiExternalLink/> Open invoice email workflow</Link></div>
            <div className="reader-hint"><FiShield /><span>This is a saved delivery record. Review the original email and attachments in your provider mailbox.</span></div>
          </div>
        </> : <div className="ifm-mail-reader-placeholder"><div className="reader-orbit"><FiMail /></div><p className="ifm-comms-eyebrow">LESS SWITCHING. MORE CONTEXT.</p><h2>{connection ? 'A clearer view of every handoff.' : 'Your communications workspace'}</h2><p>{connection ? 'Select a saved email record to review its recipient, subject and delivery outcome.' : 'Connect a company sender, then keep delivery history alongside your freight operations.'}</p><div className="reader-benefits"><span><FiShield /> Company-scoped</span><span><FiMail /> Saved delivery history</span><span><FiPaperclip /> Attachment indicators</span></div><Link className="ifm-mail-reader-shortcut" to="/invoices">Go to invoice emails <FiArrowRight/></Link></div>}
      </article>
    </section>

    {settingsOpen && <SettingsDialog onClose={()=>setSettingsOpen(false)}>
      <section className="ifm-mail-settings">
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
            {!rows.length ? <p>No company sender is connected yet.</p> : <><label>Company sending mailbox<select value={selected} onChange={event => selectMailbox(event.target.value)}><option value="">Choose a mailbox</option>{rows.map(row => <option key={row.id} value={row.id}>{row.sender_email} / {row.status}</option>)}</select></label>
              {connection && <><p><strong>{connection.sender_email}</strong><br />Status: {connection.status}{connection.transport==='smtp'?' · SMTP sending settings':''}</p><button type="button" disabled={busy || !canConfigure || connection.status !== 'CONNECTED'} onClick={() => run('verify', {connection_id: connection.id}, reply => { setVerified(reply); setNotice(connection.transport==='smtp'?'Saved sender settings checked. No email was sent.':'Google verified the connected mailbox identity.'); })}>{connection.transport==='smtp'?'Check sender settings':'Verify Gmail connection'}</button>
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
    </SettingsDialog>}
  </>;
}
