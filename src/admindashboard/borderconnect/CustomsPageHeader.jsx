import React, { useEffect } from 'react';
import { PageHeader } from '../../design-system/components';
import './customs-workspace.css';

export default function CustomsPageHeader({ title, portal = false, children }) {
  useEffect(() => { const previous = document.title; document.title = `${title} | ISOVIA IFM`; return () => { document.title = previous; }; }, [title]);
  const account = new URLSearchParams(window.location.search).get('account_id');
  const suffix = /^\d+$/.test(account || '') ? `?account_id=${account}` : '';
  const pages = [['BorderConnect ACE', '/borderconnect/acetripform'], ['BorderConnect ACI', '/borderconnect/acitripform'], ['ACE / ACI Submission Sheet', '/customs/submissions'], ['Customs Paperwork', '/custompage'], ['Customs Manifest Review', '/customs/review'], ['Cover Sheet', '/listcoversheet']];
  return <>
    <nav aria-label="Breadcrumb" className="customs-breadcrumb"><a href="/admin">IFM</a><span>/ Documents &amp; Customs / </span><a href={portal ? '/customs/submissions' : '/custompage'}>{portal ? 'eManifest Portal' : 'Customs Documentation'}</a><span aria-current="page"> / {title}</span></nav>
    <PageHeader eyebrow="Documents & Customs" title={title}>{children}</PageHeader>
    <nav aria-label="Documents and Customs pages" className="customs-actions">{pages.map(([label, href]) => <a key={href} className="iso-button iso-button--secondary" href={`${href}${suffix}`} aria-current={title === label ? 'page' : undefined}>{label}</a>)}</nav>
  </>;
}
