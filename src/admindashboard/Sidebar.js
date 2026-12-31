import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BASE_URL } from '../config';
import './sidebar.css';
import { usePlanningContext } from './planning/planningData';

export const sections = [
  { title: 'Workspace', items: [
    { label: 'Email & Messaging', icon: 'envelope-o', to: '/workspace/email' },
  ] },
  { title: 'Planning', items: [
    { label: 'Order Planner', icon: 'calendar', to: '/planning/orders', planningPermission: 'orders' },
    { label: 'Trip Planner', icon: 'calendar-check-o', to: '/planning/trips', planningPermission: 'trips' },
  ] },
  { title: 'Dispatch & Operations', items: [
    { label: 'Dispatch Board', icon: 'tachometer', to: '/DispatchBoard' },
    { label: 'Driver Time Off', icon: 'calendar-minus-o', to: '/workspace/driver-leave' },
    { label: 'Trailer Pool', icon: 'cubes', to: '/workspace/trailer-pool' },
    { label: 'Exception Queue', icon: 'exclamation-triangle', to: '/work-items' },
    { label: 'Loadboard', icon: 'exchange', to: '/loadboard', links: [
      ['Load Board', '/loadboard'], ['Ratex Index', '/loadboard/ratex-index'],
    ] },
    { label: 'Orders', icon: 'file-text-o', links: [['Order Board / Manage Orders', '/orderlist'], ['Create Orders', '/createorder']] },
    { label: 'Trips', icon: 'truck', links: [['Manage Trips', '/triplist'], ['Create Trips', '/createtrips']] },
    { label: 'IFTA', icon: 'calculator', to: '/ifta', links: [
      ['IFTA Dashboard', '/ifta'],
      ['Mileage Calculation', '/ifta/mileage'],
      ['Fuel Calculation', '/ifta/fuel'],
      ['Validation & Reconciliation', '/ifta/validation'],
      ['Final IFTA Report', '/ifta/report'],
      ['Legacy Expense Feed', '/iftalist'],
    ] },
    { label: 'Route', icon: 'road', links: [['Manage Routes', '/routes/manage'], ['Create Route', '/routes/create']] },
    { label: 'Live Update Map', icon: 'map-marker', to: '/tripsmap' },
    { label: 'Trip/Order History', icon: 'history', to: '/orderhistory' },
  ] },
  { title: 'Fleet & Partners', items: [
    { label: 'Fleet Availability', icon: 'dashboard', to: '/fleet-availability', links: [['Drivers, Trucks & Trailers', '/fleet-availability']] },
    { label: 'Driver', icon: 'user', to: '/drivers', links: [
      ['Driver Command Center', '/drivers'], ['Driver Performance', '/drivers/performance'], ['Driver Listing', '/drivers/listing'],
      ['Driver Bulk Upload', '/driverbulkupload'], ['Driver pay list', '/driverpaylist'],
    ] },
    { label: 'Trucks', icon: 'truck', to: '/trucks', links: [
      ['Truck Management', '/trucks'],
      ['Truck Bulk Upload', '/truckbulk'], ['Truck Faults', '/truckfaults'],
      ['Truck Compliance Checklist', '/truckcompliancechecklist'], ['Truck Expiry Checklist', '/truckexpirychecklist'],
    ] },
    { label: 'Trailers', icon: 'truck', to: '/trailors', links: [
      ['Trailer Management', '/trailors'],
      ['Trailer Bulk Upload', '/trailerbulk'], ['Trailer Performance', '/trailerPerformance'], ['Trailer Location', '/addTrailerActivity'],
    ] },
    { label: 'Maintenance', icon: 'wrench', to: '/maintenance', links: [
      ['Maintenance Overview', '/maintenance'],
      ['Service History & Work Orders', '/maintenance/records'],
      ['Defects & Inspections', '/maintenance/defects'],
      ['Schedules & Reminders', '/maintenance/schedules'],
    ] },
    { label: 'Owner Operator Fleet Summary', icon: 'users', to: '/ownerfleetsummary' },
    { label: 'Carriers', icon: 'ship', links: [
      ['Carriers', '/carriers'], ['Carriers Upload', '/carriers/updateupload'], ['Carriers Autosuspend', '/carriers/autosuspend'],
    ] },
  ] },
  { title: 'Documents & Customs', items: [
    { label: 'eManifest Portal', icon: 'globe', links: [
      ['BorderConnect ACE', '/borderconnect/acetripform'],
      ['BorderConnect ACI', '/borderconnect/acitripform'],
      ['ACE / ACI Submission Sheet', '/customs/submissions'],
    ] },
    { label: 'Customs Documentation', icon: 'file-text-o', links: [
      ['Customs Paperwork', '/custompage'], ['Customs Manifest Review', '/customs/review'],
      ['Cover Sheet', '/listcoversheet'],
    ] },
  ] },
  { title: 'Finance & Reporting', items: [
    { label: 'Invoices', icon: 'files-o', to: '/invoices', links: [
      ['All Invoices', '/invoices'], ['Draft Invoices', '/invoices?status=draft'],
      ['Pending Invoices', '/invoices?status=pending'], ['Overdue Invoices', '/invoices?status=overdue'],
      ['Paid Invoices', '/invoices?status=paid'], ['Credit Notes', '/invoices?status=credit_notes'],
    ] },
    { label: 'Accounting', icon: 'money', links: [
      ['Accounting Overview', '/accounting'],
      ['Balance Sheet', '/accounting/balance-sheet'],
      ['Profit & Loss Statement', '/accounting/profit-loss'],
      ['Accounts Receivable', '/accountspayablereceivablelist'],
      ['Accounts Payable', '/accountspayablereceivablelist'],
      ['General Ledger', '/accounting/general-ledger'],
      ['Trial Balance', '/accounting/trial-balance'],
      ['Chart of Accounts', '/accounting/chart-of-accounts'],
      ['Income & Expense Account', '/revenuerxpenseslist'],
    ] },
    { label: 'Payroll', icon: 'credit-card', links: [['Driver Payroll', '/driverpaylist'], ['Agent Payroll', '/agentpaylist']] },
    { label: 'Reports', icon: 'bar-chart', to: '/reports', links: [
      ['Company Evaluation', '/reports'], ['Carrier Reports', '/reports?tab=carriers'],
      ['Broker / Customer Reports', '/reports?tab=brokers'], ['All Reports', '/reports?tab=library'],
      ['Order Income', '/getOrderincome'], ['Trip Income', '/gettripIncome'], ['Order Trip Income', '/ordertripIncome'],
      ['Expenses', '/getexpense'], ['OCR Expenses', '/ocrexpensestable'], ['Net Income by Location', '/netincometable'],
      ['Finance Manager', '/financeManager'], ['IFTA Fuel Expenses', '/iftalist'],
    ] },
  ] },
  { title: 'Safety & Intelligence', items: [
    { label: 'SIS Connections', icon: 'link', to: '/sis/connections' },
    { label: 'SIS Evidence Review', icon: 'search', to: '/sis/review' },
    { label: 'Native ELD Lab', icon: 'microchip', to: '/sis/native-eld' },
    { label: 'World Model', icon: 'cubes', to: '/sis/world-model' },
    { label: 'SIS Safety', icon: 'shield', to: '/sis/safety' },
    { label: 'SIS Driver Onboarding', icon: 'user-plus', to: '/sis/driver-onboarding' },
    { label: 'ELD', icon: 'clock-o', links: [
      ['ELD Fleet Workspace', '/hos-fleet'], ['Driver Daily Logbook', '/eldDailyLogs'],
      ['Driver Duty Notification', '/driverdutynotification'],
      ['Company HOS Settings', '/hos/company-settings'],
      ['Go Motive Data', '/gomotive/vehicletable'], ['Samsara Data', '/samsara/samsarausers'],
    ] },
  ] },
  { title: 'Administration', items: [
    { label: 'Profile', icon: 'user-circle', links: [
      ['Settings', '/users/setting'], ['Configurations', '/configurations'], ['Agents', '/agentlist'],
    ] },
  ] },
];

function isCurrent(to, pathname, search) {
  const [targetPath, targetSearch = ''] = to.split('?');
  if(targetPath === '/reports' && pathname === '/reports') return (new URLSearchParams(targetSearch).get('tab') || 'overview') === (new URLSearchParams(search).get('tab') || 'overview');
  return (targetPath === pathname || (targetPath === '/workspace/email' && pathname.startsWith('/workspace/email/'))) && (pathname !== '/invoices'
    || (new URLSearchParams(targetSearch).get('status') || 'all') === (new URLSearchParams(search).get('status') || 'all'));
}

function itemIsCurrent(item, pathname, search) {
  return Boolean((item.to && isCurrent(item.to, pathname, search))
    || item.links?.some(([, to]) => isCurrent(to, pathname, search)));
}

function SidebarItem({ item, pathname, search }) {
  const routeKey = `${pathname}${search}`;
  const active = itemIsCurrent(item, pathname, search);
  const [disclosure, setDisclosure] = useState(null);
  // A manual toggle applies on this route only; navigation reveals its group.
  const expanded = disclosure?.routeKey === routeKey ? disclosure.expanded : Boolean(active);
  const menuId = `ifm-menu-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const toggle = () => setDisclosure({ routeKey, expanded: !expanded });
  const label = <><i className={`fa fa-${item.icon}`} aria-hidden="true" /><span className="ifm-sidebar-label">{item.label}</span></>;
  return <li className={`nav-item ifm-sidebar-item${active ? ' active' : ''}`}>
    <div className="ifm-sidebar-row">
      {item.to ? <Link to={item.to} className="ifm-sidebar-link" aria-current={isCurrent(item.to, pathname, search) ? 'page' : undefined} title={item.label}>{label}</Link>
        : <button type="button" className="ifm-sidebar-link" aria-expanded={expanded} aria-controls={menuId} onClick={toggle} title={item.label}>{label}<i className={`fa fa-angle-${expanded ? 'up' : 'down'} ifm-sidebar-chevron`} aria-hidden="true" /></button>}
      {item.to && item.links && <button type="button" className="ifm-sidebar-toggle" aria-label={`${item.label} menu`} aria-expanded={expanded} aria-controls={menuId} onClick={toggle}><i className={`fa fa-angle-${expanded ? 'up' : 'down'}`} aria-hidden="true" /></button>}
    </div>
    {item.links && <ul id={menuId} className="ifm-sidebar-submenu" aria-label={`${item.label} links`} hidden={!expanded}>
      {item.links.map(([name, to]) => <li key={name} className={isCurrent(to, pathname, search) ? 'active' : undefined}>
        <Link to={to} aria-current={isCurrent(to, pathname, search) ? 'page' : undefined}>{name}</Link>
      </li>)}
    </ul>}
  </li>;
}

const Sidebar = () => {
  const planning = usePlanningContext();
  const visibleSections = sections.map(section => ({ ...section, items: section.items.filter(item => !item.planningPermission || planning.accounts.some(account => account.permissions[item.planningPermission])) })).filter(section => section.items.length);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [update, setUpdate] = useState(0);
  const [categoryDisclosure, setCategoryDisclosure] = useState(null);
  const [query,setQuery]=useState('');
  const destinations=visibleSections.flatMap(section=>section.items.flatMap(item=>[
    ...(item.to?[{label:item.label,to:item.to,category:section.title,icon:item.icon}]:[]),
    ...(item.links||[]).map(([label,to])=>({label,to,category:section.title,icon:item.icon})),
  ])).filter((item,index,all)=>all.findIndex(candidate=>candidate.to===item.to&&candidate.label===item.label)===index);
  const matches=destinations.filter(item=>`${item.label} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const routeKey = `${pathname}${search}`;
  const activeCategory = visibleSections.find(section => section.items.some(item => itemIsCurrent(item, pathname, search)))?.title;
  const openCategory = categoryDisclosure?.routeKey === routeKey ? categoryDisclosure.title : activeCategory;
  let loginData = null;
  try {
    const raw = localStorage.getItem('logindetail');
    if (raw) loginData = JSON.parse(raw);
  } catch {
    loginData = null;
  }
  const role = loginData?.role;

  useEffect(() => {
    if (role !== 'admin' && role !== 'agent') navigate('/alllogin');
  }, [role, update, navigate]);

  const logout = async () => {
    try { await fetch(`${BASE_URL}api/logout`, { credentials: 'include' }); } catch (error) { /* Clear local state below. */ }
    localStorage.removeItem('logindetail');
    setUpdate(value => value + 1);
  };

  return <aside id="ifm-workspace-sidebar" className="main-sidebar ifm-sidebar">
    <section className="sidebar" style={{ height: 'auto' }}>
      <div className="ifm-nav-intro"><span>YOUR OPERATING SPACE</span><strong>Freight workspace</strong><p>Plan. Dispatch. Deliver.</p></div>
      <Link className="ifm-dashboard-pinned" to="/admin" aria-label="Dashboard home" title="Dashboard"><i className="fa fa-dashboard" aria-hidden="true"/><span>Dashboard</span></Link>
      <label className="ifm-nav-search"><i className="fa fa-search" aria-hidden="true"/><input type="search" aria-label="Filter navigation" placeholder="Find a page…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('');}}/></label>
      {!query&&<div className="ifm-nav-shortcuts" aria-label="Quick workspaces"><Link to="/DispatchBoard" title="Open dispatch workspace"><i className="fa fa-tachometer" aria-hidden="true"/>Dispatch</Link><Link to="/drivers" title="Open driver workspace"><i className="fa fa-users" aria-hidden="true"/>Drivers</Link><Link to="/tripsmap" title="Open live map"><i className="fa fa-map-marker" aria-hidden="true"/>Live map</Link></div>}
      <nav aria-label="IFM workspace navigation">
        {query?<div className="ifm-nav-results"><p role="status">{matches.length} matching pages</p>{matches.map(item=><Link key={`${item.to}-${item.label}`} to={item.to} onClick={()=>setQuery('')} aria-current={isCurrent(item.to,pathname,search)?'page':undefined}><i className={`fa fa-${item.icon}`} aria-hidden="true"/><span>{item.label}<small>{item.category}</small></span><i className="fa fa-angle-right" aria-hidden="true"/></Link>)}{!matches.length&&<p>Try “payroll”, “trips” or “reports”. Press Escape to clear.</p>}</div>:<>
        <ul className="sidebar-menu">
          {visibleSections.map(section => {
            const expanded = openCategory === section.title;
            const categoryId = `ifm-category-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
            return <li key={section.title} className={`ifm-sidebar-category${activeCategory === section.title ? ' active' : ''}`}>
              <div className="ifm-sidebar-row">
                <button type="button" className="ifm-sidebar-link ifm-sidebar-category-button" aria-expanded={expanded} aria-controls={categoryId}
                  title={section.title} onClick={() => setCategoryDisclosure({ routeKey, title: expanded ? null : section.title })}>
                  <i className={`fa fa-${section.items[0].icon}`} aria-hidden="true" />
                  <span className="ifm-sidebar-label">{section.title}</span>
                  <i className={`fa fa-angle-${expanded ? 'up' : 'down'} ifm-sidebar-chevron`} aria-hidden="true" />
                </button>
              </div>
              <ul id={categoryId} className="ifm-sidebar-category-items" aria-label={`${section.title} categories`} hidden={!expanded}>
                {section.items.map(item => <SidebarItem key={item.label} item={item} pathname={pathname} search={search} />)}
              </ul>
            </li>;
          })}
          <li className="nav-item ifm-sidebar-item ifm-sidebar-logout"><div className="ifm-sidebar-row">
            <Link className="ifm-sidebar-link" to="/alllogin" onClick={logout} title="Logout"><i className="fa fa-sign-out" aria-hidden="true" /><span className="ifm-sidebar-label">Logout</span></Link>
          </div></li>
        </ul>
        </>}
      </nav>
      <div className="ifm-nav-footer"><span className="ifm-nav-role">{role==='agent'?'Agent':'Staff'} workspace</span><span>ISOVIA · IFM</span></div>
    </section>
  </aside>;
};

export default Sidebar;
