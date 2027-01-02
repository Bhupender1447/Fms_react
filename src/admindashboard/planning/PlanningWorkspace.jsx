import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePlanningContext } from './planningData';
import '../../design-system/workspace-chart-styles';

export function PlanningWorkspace({children,title,subtitle,className=''}) {
  const context=usePlanningContext();
  return <main className={`content-wrapper planning-page ${className}`}><div className="planning-inner">
    <header className="planning-hero"><div><p className="planning-eyebrow">ISOVIA / OPERATIONS</p><h1>{title}</h1><p>{subtitle}</p></div><Link className="planning-button light" to="/admin">Operations dashboard ↗</Link></header>
    <div className="planning-context"><label>Account workspace <select aria-label="Account workspace" value={context.account?.account_id || ''} onChange={e=>context.setSelected(e.target.value)} disabled={context.loading}><option value="">{context.loading?'Loading workspaces…':'Select a workspace'}</option>{context.accounts.map(a=><option key={a.account_id} value={a.account_id}>{a.account_name}</option>)}</select></label><span>Saved IFM records · Account permissions enforced</span></div>
    {context.error && <div className="planning-error" role="alert">{context.error} <Link to="/admin-login">Sign in</Link></div>}
    {!context.loading && !context.error && !context.accounts.length && <div className="planning-empty">No planning access is configured for this login. An account administrator must grant Order or Trip read access.</div>}
    {context.account ? children(context.account) : context.accounts.length>1 && <p className="planning-empty">Choose the workspace you want to plan.</p>}
  </div></main>;
}
export function SidePanel({title,children,onClose}) {
  const ref=useRef(null);
  useEffect(()=>{const previous=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow='hidden';ref.current?.showModal();return()=>{document.body.style.overflow=overflow;previous?.focus?.();};},[]);
  return <dialog ref={ref} className="planning-detail" onCancel={e=>{e.preventDefault();onClose();}} aria-label={title}><header><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close details">×</button></header><div className="planning-detail-body">{children}</div></dialog>;
}
export function RequestState({request,empty=false}) {
  if(request.loading)return <p className="planning-empty" role="status">Loading saved records…</p>;
  if(request.error)return <div className="planning-error" role="alert">{request.error} <Link to="/admin-login">Sign in</Link></div>;
  if(empty)return <p className="planning-empty">No records match this date range and these filters.</p>;
  return null;
}
