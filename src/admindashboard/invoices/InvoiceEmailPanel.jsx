import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { Link } from 'react-router-dom';
import { Alert, Button, Input, Select } from '../../design-system/components';
const errorOf = error => error.response?.data?.message || error.message || 'Email action failed.';
const key = () => `invoice-mail-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const addresses = text => text.split(/[;,\n]/).map(value=>value.trim()).filter(Boolean);
const labels = {INVOICE_PDF:'System-generated invoice',CUSTOMS_INVOICE:'Customs / commercial invoice',POD:'Signed proof of delivery (POD)',BOL:'Bill of lading (BOL)',RATE_CONFIRMATION:'Load / rate confirmation',OTHER:'Other required document'};
export default function InvoiceEmailPanel({ invoiceId }) {
  return <EmailPacket key={invoiceId} invoiceId={invoiceId}/>;
}
function EmailPacket({ invoiceId }) {
  const [open,setOpen]=useState(false),[data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0);
  const [dirty,setDirty]=useState(false),[draft,setDraft]=useState(null),[form,setForm]=useState(null),[profile,setProfile]=useState(null),[checks,setChecks]=useState(null),[approved,setApproved]=useState(false);
  const inFlight=useRef(false),mounted=useRef(true),sendKey=useRef(key());
  const base=`${BASE_URL}api/invoices/${encodeURIComponent(invoiceId)}/communications`;
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(!open)return undefined;const controller=new AbortController();axios.get(base,{withCredentials:true,signal:controller.signal}).then(({data:reply})=>{if(reply.status!==true||!Array.isArray(reply.attachments))throw new Error(reply.message||'Invoice packet is unavailable.');if(!controller.signal.aborted){setData(reply);setProfile(reply.profile);}}).catch(failure=>{if(!controller.signal.aborted)setError(errorOf(failure));});return()=>controller.abort();},[base,open,reload]);
  const edit = message => {setDirty(false);setDraft(message);setForm({to:message.to.join(', '),cc:message.cc.join(', '),bcc:message.bcc.join(', '),subject:message.subject,body:message.body_text,signature:message.signature_text,connection_id:String(message.connection_id||''),attachment_ids:message.attachments.filter(a=>a.document_type!=='INVOICE_PDF').map(a=>String(a.id))});setChecks(null);setApproved(false);sendKey.current=key();};
  const change=(field,value)=>{setDirty(true);setForm(current=>({...current,[field]:value}));setChecks(null);setApproved(false);};
  const action=async(path,body,success,after)=>{if(inFlight.current)return;inFlight.current=true;setBusy(true);setError('');setNotice('');try{const {data:reply}=await axios.post(`${base}/${path}`,body,{withCredentials:true});if(reply.status!==true)throw new Error(reply.message||'Email action was not confirmed.');if(mounted.current){setNotice(success);setReload(value=>value+1);after?.(reply);}return reply;}catch(failure){if(mounted.current)setError(errorOf(failure));return null;}finally{inFlight.current=false;if(mounted.current)setBusy(false);}};
  const save = () => action('draft',{id:draft.id,version:draft.version,message_kind:draft.message_kind,...form,to:addresses(form.to),cc:addresses(form.cc),bcc:addresses(form.bcc)},'Email draft saved. Review the current attachment packet.',reply=>edit(reply.message));
  const connect=async()=>{if(inFlight.current||!data)return;inFlight.current=true;setBusy(true);setError('');try{const {data:reply}=await axios.post(`${BASE_URL}api/invoice-mail/accounts/${data.account_id}/connect`,{},{withCredentials:true});if(reply.status!==true||!reply.authorization_url?.startsWith('https://accounts.google.com/'))throw new Error(reply.message||'Could not start Google authorization.');window.location.assign(reply.authorization_url);}catch(failure){setError(errorOf(failure));}finally{inFlight.current=false;setBusy(false);}};
  return <section className="billing-email-packet" aria-label="Invoice email packet">
    <h4>Invoice email & supporting paperwork</h4><p>Prepare one reviewed email with the invoice PDF, load confirmation, POD, BOL and other required documents.</p>
    <Button variant="secondary" disabled={busy} onClick={()=>{setOpen(value=>!value);setError('');}}>{open?'Hide email packet':'Open invoice email packet'}</Button>
    {error&&<Alert tone="danger" title="Invoice email action failed">{error}</Alert>}{notice&&<p role="status">{notice}</p>}
    {open&&!data&&!error&&<p role="status">Loading invoice documents and Gmail setup...</p>}
    {open&&data&&<>
      <div className="billing-email-section"><h5>Company Gmail / Google Workspace</h5>
        <p>{data.connections.length?data.connections.map(c=>`${c.sender_email} (${c.status})`).join(' / '):'No company mailbox connected.'}</p>
        {!data.gmail_setup.configured&&<p>Configure the private Google web OAuth client on the API server.</p>}
        {!data.gmail_setup.send_enabled&&<p>Real Gmail sending is disabled in server configuration.</p>}
        <p>Google OAuth callback: <code>{data.gmail_setup.redirect_uri}</code></p>
        <p>Register this exact callback in your Google web OAuth client and enable Gmail API, then connect the company mailbox.</p>
        {data.can_configure_mailbox&&<Button variant="secondary" disabled={busy||!data.gmail_setup.configured} onClick={connect}>Connect Gmail / Google Workspace</Button>}
      </div>
      <details className="billing-email-section"><summary>Customer billing details & email signature</summary><form className="billing-action-form" onSubmit={event=>{event.preventDefault();action('profile',{...profile,reminders_enabled:!!Number(profile.reminders_enabled),auto_prepare:!!Number(profile.auto_prepare),expected_version:profile.version},'Billing contact and payment instructions saved.');}}>
        <Input label="Customer billing name" required value={profile.billing_name} onChange={e=>setProfile({...profile,billing_name:e.target.value})}/>
        <Input label="Customer billing email" type="email" multiple required value={profile.billing_email} onChange={e=>setProfile({...profile,billing_email:e.target.value})}/>
        <label>Customer billing address<textarea required value={profile.billing_address} onChange={e=>setProfile({...profile,billing_address:e.target.value})}/></label>
        <label>Approved payment instructions<textarea required value={profile.payment_instructions} onChange={e=>setProfile({...profile,payment_instructions:e.target.value})}/></label>
        <label>Company email signature<textarea value={profile.signature} onChange={e=>setProfile({...profile,signature:e.target.value})}/></label>
        <Button type="submit" disabled={busy||!data.can_send}>Save billing email details</Button>
      </form></details>
      <div className="billing-email-section"><h5>Required invoice packet</h5><p>The server builds every packet from the generated invoice, the approved driver POD and the dispatcher-approved load confirmation. The details must match the same company, order and trip before an email draft can be prepared.</p>
        <ul>{data.profile.invoice_documents.map(t=><li key={t}>{labels[t]||t}: {data.attachments.some(a=>a.document_type===t&&a.review_status==='APPROVED')?'Approved document available':'Missing / awaiting review'}</li>)}</ul>
        <div aria-label="Invoice packet matching results"><h6>Paperwork match review</h6><ul>{data.match_checks?.map(check=><li key={check.type}><strong>{labels[check.type]||check.type}: {check.status}</strong> — {check.detail}</li>)}</ul></div>
        {!data.packet_ready&&<p role="alert">{data.packet_blockers?.join(' ')}</p>}
        <p>All attachments are server-selected. Dispatchers can preview each original below; they cannot substitute files inside the email packet.</p>
        <Link to={`/update/${data.order_id}`}>Open order confirmation & OCR</Link>
        {data.attachments.length>0&&<ul>{data.attachments.map(a=><li key={a.id}><a href={`${BASE_URL}${a.download_url}`} target="_blank" rel="noreferrer">{a.original_name}</a> / {labels[a.document_type]||a.document_type} / {a.review_status} / {a.match_status}</li>)}</ul>}
      </div>
      <Button disabled={busy||!data.packet_ready} onClick={()=>action('prepare',{connection_id:data.connections.find(c=>c.status==='CONNECTED'&&c.provider==='GMAIL')?.id||null},'Email draft prepared with the matched invoice, load confirmation and approved POD.',reply=>edit(reply.message))}>Prepare complete invoice email</Button>
      {draft&&form&&<div className="billing-email-section"><h5>Email draft / revision {draft.version}</h5><p>Status: {draft.status}. Save changes before checking readiness.</p>{dirty&&<p role="status">Unsaved changes. Save this draft before checking or sending it.</p>}
        {draft.status==='DRAFT'?<><form className="billing-action-form" onSubmit={event=>{event.preventDefault();save();}}>
          <Select label="Send invoice from" value={form.connection_id} onChange={e=>change('connection_id',e.target.value)}><option value="">Choose a connected mailbox</option>{data.connections.map(c=><option key={c.id} value={c.id}>{c.sender_email} / {c.status}</option>)}</Select>
          {['to','cc','bcc'].map(field=><Input key={field} label={field.toUpperCase()} required={field==='to'} value={form[field]} onChange={e=>change(field,e.target.value)}/>)}
          <Input label="Invoice email subject" required value={form.subject} onChange={e=>change('subject',e.target.value)}/>
          <label>Invoice email body<textarea required rows={10} value={form.body} onChange={e=>change('body',e.target.value)}/></label><label>Email signature<textarea value={form.signature} onChange={e=>change('signature',e.target.value)}/></label>
          <section aria-label="Backend email attachments"><h6>Backend attachment packet</h6><p>The invoice PDF and approved source documents are selected by the server. A changed source requires a fresh saved packet.</p><ul>{draft.attachments.map(a=><li key={a.id}>{a.original_name} / {labels[a.document_type]||a.document_type}</li>)}</ul></section>
          <Button type="submit" disabled={busy}>Save email draft</Button></form>
          <Button variant="secondary" disabled={busy||dirty} onClick={()=>action('preflight',{message_id:draft.id,to:addresses(form.to),cc:addresses(form.cc),bcc:addresses(form.bcc),subject:form.subject,body:form.body},'Saved draft checked.',reply=>{setChecks(reply);setApproved(false);})}>Check saved email & attachments</Button>
          {checks&&<div role="status">{checks.ready?'Saved packet is ready for dispatch review.':<ul>{checks.blockers.map(reason=><li key={reason}>{reason}</li>)}</ul>}</div>}
          {data.can_send&&<><label className="billing-email-approval"><input type="checkbox" disabled={busy||!checks?.ready} checked={approved} onChange={e=>setApproved(e.target.checked)}/>I reviewed every attachment, recipient, matched reference, invoice amount and email.</label><Button disabled={busy||dirty||!approved||!checks?.ready} onClick={()=>action('send',{message_id:draft.id,version:draft.version,approve:true,request_key:sendKey.current,to:addresses(form.to),cc:addresses(form.cc),bcc:addresses(form.bcc),subject:form.subject,body:form.body},'Send request processed. Review the recorded result below.',reply=>{setDraft(reply.message);setChecks(null);setApproved(false);})}>Send invoice email</Button></>}
        </>:<p>{draft.status==='SENT'?'Gmail accepted this email. Customer receipt is not yet confirmed.':draft.status==='LOCAL_CAPTURED'?'Local test capture only; no email was delivered.':draft.error_message||'Refresh history to review the send result.'}</p>}
      </div>}
      <div className="billing-email-section"><h5>Email history</h5><Button variant="secondary" disabled={busy} onClick={()=>setReload(value=>value+1)}>Refresh email history</Button><ul>{data.messages.map(m=><li key={`${m.status}-${m.id}`}>{m.subject} / {m.status} / {m.to.join(', ')} / {m.created_at} UTC{m.error_message&&<p>{m.error_message}</p>}{m.status==='UNKNOWN'&&data.can_send&&<Button variant="secondary" disabled={busy} onClick={()=>action('reconcile',{message_id:m.id},'Gmail sent-history check completed. Review the recorded message status.')}>Check Gmail acceptance {m.id}</Button>}{m.status==='DRAFT'&&m.draft&&<Button variant="secondary" disabled={busy} onClick={()=>edit(m.draft)}>Review draft {m.id}</Button>}{m.status==='SENT'&&<p>Provider accepted; customer receipt not confirmed.</p>}</li>)}</ul>{!data.messages.length&&<p>No invoice emails prepared yet.</p>}</div>
      {data.messages.some(m=>m.status==='DRAFT')&&<p className="billing-email-draft-note">Saved drafts are stored on the server with their recipients and reviewed packet. Reloading the page does not discard them.</p>}
    </>}
  </section>;
}
