import React, { useEffect, useRef, useState } from 'react';
import Sidebar from './Sidebar';
import { Link, useLocation } from 'react-router-dom';
import FloatingCommunications from './communications/FloatingCommunications';
import IsoviaHologram from '../components/IsoviaHologram';
import WorkspaceTools, { workspaceCommands } from '../design-system/WorkspaceTools';
import WorkspacePulse from '../design-system/WorkspacePulse';
import './workspace-navigation.css';

export default function Adminheader() {
  const {pathname,search}=useLocation();
  const [mobileOpen,setMobileOpen]=useState(false);
  const [isMobile,setIsMobile]=useState(()=>window.innerWidth<768);
  const [collapsed,setCollapsed]=useState(()=>document.body.classList.contains('sidebar-collapse'));
  const toggleRef=useRef(null);
  let identity=null;
  try { identity=JSON.parse(localStorage.getItem('logindetail')||'null'); } catch { identity=null; }
  const role=identity?.role==='agent'?'agent':'admin';
  const commands=Array.isArray(workspaceCommands)?workspaceCommands:[];
  const current=commands.find(command=>command.to===`${pathname}${search}`)||commands.find(command=>command.to===pathname);
  const segmentLabels={sis:'SIS',workspace:'Workspace',planning:'Planning',admindashboard:'Administration'};
  const crumbs=pathname.split('/').filter(Boolean).slice(0,3).map((part,index,parts)=>{
    const path=`/${parts.slice(0,index+1).join('/')}`;
    return {label:segmentLabels[part]||part.replace(/[-_]/g,' ').replace(/\b\w/g,char=>char.toUpperCase()),path};
  });
  useEffect(()=>{setMobileOpen(false);document.body.classList.remove('sidebar-open');toggleRef.current?.closest('.skin-blue')?.classList.remove('sidebar-open');},[pathname,search]);
  useEffect(()=>{
    document.body.classList.toggle('sidebar-open',mobileOpen);
    const frame=toggleRef.current?.closest('.skin-blue');
    frame?.classList.toggle('sidebar-open',mobileOpen);
    const key=event=>{if(event.key==='Escape'&&mobileOpen){setMobileOpen(false);toggleRef.current?.focus();}};
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key);document.body.classList.remove('sidebar-open');frame?.classList.remove('sidebar-open');};
  },[mobileOpen]);
  useEffect(()=>{const resize=()=>{setIsMobile(window.innerWidth<768);if(window.innerWidth>=768)setMobileOpen(false);};window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
  const toggle=()=>{
    if(window.innerWidth<768){setMobileOpen(value=>!value);return;}
    const next=!collapsed;setCollapsed(next);document.body.classList.toggle('sidebar-collapse',next);
    toggleRef.current?.closest('.skin-blue')?.classList.toggle('sidebar-collapse',next);
  };
  return <>
    <a className="ifm-skip-navigation" href="#ifm-page-start">Skip navigation</a>
    <header className="main-header ifm-workspace-header">
      <Link to="/admin" className="logo ifm-nav-brand" aria-label="Isovia dashboard"><span className="ifm-nav-brand-symbol"><IsoviaHologram/></span><span className="ifm-nav-brand-copy"><strong>ISOVIA</strong><small>FREIGHT MANAGEMENT</small></span></Link>
      <nav className="navbar navbar-static-top" aria-label="Workspace toolbar">
        <button ref={toggleRef} type="button" className="sidebar-toggle" aria-label="Toggle navigation" aria-expanded={isMobile?mobileOpen:!collapsed} aria-controls="ifm-workspace-sidebar" onClick={toggle}/>
        <WorkspaceTools role={role}/>
        <div className="ifm-header-shortcuts"><Link to="/DispatchBoard" className={pathname==='/DispatchBoard'?'is-current':undefined}>Dispatch</Link><Link to="/reports" className={pathname==='/reports'?'is-current':undefined}>Reports</Link><Link to="/workspace/email" aria-label="Open email and messaging"><i className="fa fa-envelope-o" aria-hidden="true"/></Link></div>
      </nav>
    </header>
    <div className="ifm-context-bar">
      <nav aria-label="Breadcrumb"><Link to="/admin">Dashboard</Link>{crumbs.map((crumb,index)=><React.Fragment key={crumb.path}><i className="fa fa-angle-right" aria-hidden="true"/>{index===crumbs.length-1?<span aria-current="page">{current?.label||crumb.label}</span>:<Link to={crumb.path}>{crumb.label}</Link>}</React.Fragment>)}</nav>
      <div className="ifm-context-actions"><span className="ifm-context-name"><strong>{current?.label||'IFM workspace'}</strong><small>{current?.category||'Operations workspace'}</small></span><Link className="ifm-sis-status" to="/sis/safety"><i className="fa fa-shield" aria-hidden="true"/><span>SIS Safety</span><small>Evidence connected</small></Link></div>
    </div>
    {mobileOpen&&<button className="ifm-navigation-backdrop" type="button" aria-label="Close navigation" onClick={()=>{setMobileOpen(false);toggleRef.current?.focus();}}/>}
    <Sidebar/>
    <WorkspacePulse/>
    <span id="ifm-page-start" tabIndex="-1" className="ifm-page-start"/>
    <FloatingCommunications/>
  </>;
}
