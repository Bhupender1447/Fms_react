import React, { useEffect } from 'react'
import Sidebar from './Sidebar'
import AdminLayout from '../AdminLayout';
import { Link } from 'react-router-dom';
import WorkspaceTools from '../design-system/WorkspaceTools';
import WorkspacePulse from '../design-system/WorkspacePulse';

const Agentheader = () => {
  useEffect(() => {
    const handleMenuClick = (event) => {
      const target = event.currentTarget; 
      console.log(target)
      if (target.classList.contains('treeview')) {
        target.classList.toggle('menu-open');
      }
    };

    document.querySelectorAll('.treeview').forEach((item) => {
      item.addEventListener('click', handleMenuClick);
    });

    return () => {
      document.querySelectorAll('.treeview').forEach((item) => {
        item.removeEventListener('click', handleMenuClick);
      });
    };
  }, []);

  return (<>
<AdminLayout />
<header className="main-header">
  {/* Logo */}
  <Link to="/agentdashboard" className="logo">
    {/* mini logo for sidebar mini 50x50 pixels */}
    <span className="logo-mini">
      <b>ADN</b>
    </span>
    {/* logo for regular state and mobile devices */}
    <span className="logo-lg">
      <b>Agent Dashboard</b>
    </span>
  </Link>
  {/* Header Navbar: style can be found in header.less */}
  <nav className="navbar navbar-static-top">
    {/* Sidebar toggle button*/}
    <Link
      to="#"
      className="sidebar-toggle"
      data-toggle="push-menu"
      role="button"
    >
      <span className="sr-only">Toggle navigation</span>
    </Link>
  <Link to="/agentdashboard" className="ifm-dashboard-shortcut" aria-label="Open agent dashboard">Dashboard</Link>
  <WorkspaceTools role="agent" />
  </nav>
</header>

<Sidebar/>
<WorkspacePulse role="agent"/>
</>
  )
}

export default Agentheader
