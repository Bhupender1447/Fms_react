import React, { useEffect } from 'react';
import { PageHeader } from '../../design-system/components';
import './customs-workspace.css';

export default function CustomsPageHeader({ title, portal = false, children }) {
  useEffect(() => { const previous = document.title; document.title = `${title} | ISOVIA IFM`; return () => { document.title = previous; }; }, [title]);
  return <>
    <nav aria-label="Breadcrumb" className="customs-breadcrumb"><a href="/admin">IFM</a><span>/ Documents &amp; Customs / </span><a href={portal ? '/customs/submissions' : '/custompage'}>{portal ? 'eManifest Portal' : 'Customs Documentation'}</a><span aria-current="page"> / {title}</span></nav>
    <PageHeader eyebrow="Documents & Customs" title={title}>{children}</PageHeader>
  </>;
}
