import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { FiSearch, FiMaximize2, FiMinimize2, FiList, FiArrowUpRight, FiX } from 'react-icons/fi';
import { sections } from '../admindashboard/Sidebar';

export const workspaceCommands = [{ label: 'Dashboard / Control Panel', to: '/admin', category: 'Workspace' }, ...sections.flatMap(section => section.items.flatMap(item => [
  ...(item.to ? [{ label: item.label, to: item.to, category: section.title }] : []),
  ...(item.links || []).map(([label, to]) => ({ label, to, category: section.title })),
]))].filter((command, index, commands) => commands.findIndex(item => item.to === command.to) === index);

const agentCommands = workspaceCommands.filter(command => ['Orders', 'Trips'].includes(command.label)
  || ['/orderlist', '/createorder', '/triplist', '/createtrips', '/invoices'].includes(command.to));

function readPreference(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function WorkspaceSearch({ commands, onClose, recent }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [query, setQuery] = useState('');
  const results = commands.filter(command => `${command.label} ${command.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const shortcuts = recent.map(path => commands.find(command => command.to === path)).filter(Boolean);
  useEffect(() => {
    const modal = dialog.current;
    const origin = document.activeElement;
    const overflow = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = 'hidden';
    input.current?.focus();
    return () => { modal.close(); document.body.style.overflow = overflow; if (origin?.isConnected) origin.focus({ preventScroll: true }); };
  }, []);
  return createPortal(<dialog ref={dialog} className="iso-command-dialog" aria-labelledby="iso-command-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h2 id="iso-command-title">Where would you like to go?</h2><p>Find a workspace, report or action.</p></div><button type="button" aria-label="Close workspace search" onClick={onClose}><FiX /></button></header>
    <div className="iso-command-input"><FiSearch aria-hidden="true" /><input ref={input} aria-label="Search workspaces" placeholder="Search trips, drivers, invoices…" value={query} onChange={event => setQuery(event.target.value)} /><kbd>Esc</kbd></div>
    <div className="iso-command-results">
      {!query && shortcuts.length > 0 && <section aria-label="Recently visited"><h3>Recently visited</h3>{shortcuts.map(command => <Link key={command.to} to={command.to} onClick={onClose}><span>{command.label}<small>{command.category}</small></span><FiArrowUpRight aria-hidden="true" /></Link>)}</section>}
      <section aria-label="Matching workspaces"><h3>{query ? `${results.length} matching workspaces` : 'Explore workspaces'}</h3>
        {results.map(command => <Link key={command.to} to={command.to} onClick={onClose}><span>{command.label}<small>{command.category}</small></span><FiArrowUpRight aria-hidden="true" /></Link>)}
        {!results.length && <p className="iso-command-empty">No matching workspace. Try a page name such as trips or invoices.</p>}
      </section>
    </div>
    <footer>Tab to move · Enter to open · Escape to close</footer>
  </dialog>, document.body);
}

export default function WorkspaceTools({ role = 'admin' }) {
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(() => readPreference('isovia.compact-tables', false) === true);
  const [focus, setFocus] = useState(false);
  const historyKey = `isovia.recent-workspaces.${role}`;
  const [recent, setRecent] = useState(() => {
    const value = readPreference(historyKey, []);
    return Array.isArray(value) ? value.filter(path => typeof path === 'string').slice(0, 4) : [];
  });
  const commands = role === 'agent' ? agentCommands : workspaceCommands;
  const current = commands.find(command => command.to === `${pathname}${search}`) || commands.find(command => command.to === pathname);
  useEffect(() => {
    const shortcut = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        // Keep an existing trip/profile dialog in control of keyboard input.
        if (document.querySelector('dialog[open]') && !open) return;
        event.preventDefault(); setOpen(value => !value);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [open]);
  useEffect(() => {
    document.body.classList.toggle('iso-compact-tables', compact);
    try { localStorage.setItem('isovia.compact-tables', JSON.stringify(compact)); } catch { /* Preference remains available for this visit. */ }
    return () => document.body.classList.remove('iso-compact-tables');
  }, [compact]);
  useEffect(() => {
    document.body.classList.toggle('iso-focus-mode', focus);
    return () => document.body.classList.remove('iso-focus-mode');
  }, [focus]);
  useEffect(() => {
    setOpen(false);
    if (!current) return;
    setRecent(previous => {
      const next = [current.to, ...previous.filter(path => path !== current.to)].slice(0, 4);
      try { localStorage.setItem(historyKey, JSON.stringify(next)); } catch { /* Navigation remains available. */ }
      return next;
    });
  }, [pathname, search, current, historyKey]);

  return <div className="iso-workspace-tools">
    <div className="iso-workspace-context"><span>{current?.category || 'Isovia workspace'}</span><strong>{current?.label || 'Operations'}</strong></div>
    <div className="iso-workspace-tool-actions">
      <button type="button" className="iso-workspace-search" onClick={() => setOpen(true)} aria-haspopup="dialog"><FiSearch aria-hidden="true" /><span>Find a workspace</span><kbd>Ctrl K</kbd></button>
      <button type="button" className="iso-tool-button" aria-label="Compact tables" aria-pressed={compact} title="Compact tables" onClick={() => setCompact(value => !value)}><FiList aria-hidden="true" /></button>
      <button type="button" className="iso-tool-button" aria-label={focus ? 'Exit focus mode' : 'Enter focus mode'} aria-pressed={focus} title={focus ? 'Exit focus mode' : 'Focus mode'} onClick={() => setFocus(value => !value)}>{focus ? <FiMinimize2 aria-hidden="true" /> : <FiMaximize2 aria-hidden="true" />}</button>
    </div>
    {open && <WorkspaceSearch commands={commands} recent={recent} onClose={() => setOpen(false)} />}
  </div>;
}
