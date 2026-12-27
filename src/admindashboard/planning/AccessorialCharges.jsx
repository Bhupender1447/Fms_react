import React, { useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { usePlanningRequest } from './planningData';

export function AccessorialContent({account}) {
  const [selected,setSelected]=useState(null),[creating,setCreating]=useState(false),[error,setError]=useState(''),[preview,setPreview]=useState(null),[form,setForm]=useState({order_id:'',agreement_id:'',evidence_note:'',version:'',action_note:'',invoice_id:'',tax:''}),[confirmed,setConfirmed]=useState(false);
  const context=usePlanningRequest('accessorials/context',{account_id:account.account_id});
  const list=usePlanningRequest('accessorials/candidates',{account_id:account.account_id},true);
  const agreements=usePlanningRequest('accessorials/agreements',{account_id:account.account_id},creating);
  const invoices=usePlanningRequest('accessorials/invoices',{account_id:account.account_id},selected?.status==='APPROVED');
  const detail=usePlanningRequest(`accessorials/candidates/${selected?.id||''}`,{account_id:account.account_id},Boolean(selected));
  const permissions=context.data?.permissions||{};
  const item=detail.data?.item;
  const invalidate=key=>value=>{setForm(current=>({...current,[key]:value}));setPreview(null);};
  async function post(path,body){
    setError('');
    try{
      const csrf=await axios.get(`${BASE_URL}api/security/csrf-token`,{withCredentials:true});
      const reply=await axios.post(`${BASE_URL}api/${path}`,body,{params:{account_id:account.account_id},headers:{'X-IFM-CSRF':csrf.data.token}});
      if(String(reply.data.account_id)!==String(account.account_id))throw new Error('Preview account could not be verified.');
      return reply.data;
    }catch(failure){setError(failure.response?.data?.message||failure.message);return null;}
  }
  async function calculate(){
    const data=await post('accessorials/candidates/preview',{order_id:form.order_id,agreement_id:form.agreement_id,evidence_note:form.evidence_note});
    if(data)setPreview(data);
  }
  async function save(){const data=await post('accessorials/candidates',{order_id:form.order_id,agreement_id:form.agreement_id,evidence_note:form.evidence_note,expected_amount_minor:String(preview?.calculation?.amount_minor),agreement_version:preview?.agreement_version});if(data){setCreating(false);setSelected(null);}}
  async function review(action){
    const data=await post(`accessorials/candidates/${selected.id}/review`,{version:item.version,action,note:form.action_note,confirmed_evidence:confirmed});
    if(data)setSelected(null);
  }
  async function bill(){
    await post(`accessorials/candidates/${selected.id}/bill`,{version:item.version,invoice_id:form.invoice_id,tax_amount:form.tax,expected_total_minor:(invoices.data?.invoices||[]).find(row=>String(row.id)===String(form.invoice_id))?.total_minor,confirmed,note:form.action_note});
  }
  return <section>{error&&<div role="alert">{error}</div>}
    {permissions.write&&<button onClick={()=>setCreating(true)}>Review charge candidate</button>}
    {(list.data?.items||[]).map(row=><article key={row.id}>{row.charge_type} · {row.status}<button onClick={()=>{setSelected(row);setForm(current=>({...current,agreement_id:row.agreement_id||'',version:row.version||'',invoice_id:'',tax:'',action_note:''}));}}>Open charge</button></article>)}
    {creating&&<div role="dialog" aria-label="New accessorial"><label>Order record ID<input value={form.order_id} onChange={e=>invalidate('order_id')(e.target.value)}/></label><label>Agreement version<select value={form.agreement_id} onChange={e=>invalidate('agreement_id')(e.target.value)}><option value=""/>{([...((agreements.data?.agreements)||[]),...(item?.agreement&&!(agreements.data?.agreements||[]).some(row=>String(row.id)===String(item.agreement.id))?[item.agreement]:[])]).map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label><label>Evidence review note<input value={form.evidence_note} onChange={e=>invalidate('evidence_note')(e.target.value)}/></label><button onClick={calculate}>Calculate preview</button>{preview&&<button onClick={save}>Save pending candidate</button>}</div>}
    {selected&&item&&<div role="dialog" aria-label="Accessorial detail"><button onClick={()=>setSelected(null)}>Close</button><p>{item.quantity_label}</p><label>Approval / billing review note<input value={form.action_note} onChange={e=>setForm({...form,action_note:e.target.value})}/></label><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirmed the evidence</label>
      {permissions.write&&<button onClick={()=>{setForm({...form,agreement_id:item.agreement_id});setCreating(true);}}>Revise evidence</button>}{permissions.approve&&<button disabled={!form.action_note||!confirmed} onClick={()=>review('APPROVED')}>Approve charge</button>}
      {permissions.bill&&item.status==='APPROVED'&&<><label>Draft invoice<select value={form.invoice_id} onChange={e=>setForm({...form,invoice_id:e.target.value})}><option value=""/>{(invoices.data?.invoices||[]).map(row=><option key={row.id} value={row.id}>{row.invoice_number}</option>)}</select></label><label>Tax on this charge (explicit zero if none)<input value={form.tax} onChange={e=>setForm({...form,tax:e.target.value})}/></label><button onClick={bill}>Add approved charge to draft</button></>}
    </div>}
  </section>;
}
