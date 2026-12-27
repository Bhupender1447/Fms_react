import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

export default function BusinessWorkspace({ domain, title, children }) {
  const [accounts,setAccounts]=useState([]),[selectedId,setSelected]=useState(''),[error,setError]=useState('');
  useEffect(()=>{let active=true;Promise.resolve(axios.get(`${BASE_URL}api/planner/context`,{withCredentials:true})).then(({data})=>{
    if(!active)return;
    if(data?.status!==true||!Array.isArray(data.accounts))throw new Error('Invalid workspace response');
    setAccounts(data.accounts);if(data.accounts.length===1)setSelected(String(data.accounts[0].account_id));
  }).catch(failure=>{if(active)setError(failure.response?.data?.message||failure.message||'Workspace access unavailable');});
    return()=>{active=false;};
  },[]);
  const authorized = useMemo(() => accounts.filter(row => row.permissions?.[domain]), [accounts, domain]);
  if (error) return <p role="alert">Workspace access unavailable: {error}</p>;
  if (!authorized.length) return <p role="alert">no authorized company access for this work area.</p>;
  const selected = authorized.find(row => String(row.account_id) === selectedId) || authorized[0];
  return <section>
    <h2>{title}</h2>
    <label>Company<select value={selected.account_id} onChange={event => setSelected(event.target.value)}>{authorized.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name || row.account_id}</option>)}</select></label>
    {children(selected)}
  </section>;
}
