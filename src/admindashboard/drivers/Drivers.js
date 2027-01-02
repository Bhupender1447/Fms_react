import { createDriverRequest, driverProfileRequest, loadDriverRoster, updateDriverStatusRequest } from './driverRosterApi';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiArrowRight, FiGrid, FiLayers, FiLock, FiPlus, FiRefreshCw, FiUpload, FiX } from 'react-icons/fi';
import { Alert, Button, EmptyState, Input, Select } from '../../design-system/components';
import { mergeEntityOcrFields, scanEntityDocument } from '../../services/entityOcrHelper';

import RecordInsights from '../../design-system/RecordInsights';
import DriverCard from './DriverCard';
import DispatchWorkspace from './DispatchWorkspace';
import DriverProfile from './DriverProfile';
import { dateAttention, driverName, validateNewDriver } from './driverCommandData';
import './driver-command-center.css';
import DriverAnalyticsMatrix from './DriverAnalyticsMatrix';

const EMPTY_NEW_DRIVER = {
  fname: '', lname: '', employeecode: '', phone: '', email: '', password: '',
  address1: '', city: '', state: '', zip: '', country: 'Canada',
  hiredate: '', documentno: '', issuestate: '', expiarydate: '', paytype: '', payrate: '',
};

const PAGE_SIZE = 12;

function storedView() {
  try {
    const value = localStorage.getItem('ifm.driver-command.view');
    if (value === null || value === 'carousel' || value === 'grid') return { view: value || 'carousel', warning: '' };
    return { view: 'carousel', warning: 'The stored view preference was invalid. Carousel view is selected.' };
  } catch (error) {
    return { view: 'carousel', warning: 'View preference storage is unavailable. Your selection will last for this visit only.' };
  }
}

// Presentation callbacks are reserved for a future authorized adapter. There is
// no demo fleet or save adapter in the live container below.
export function DriverCommandCenter({ drivers = null, loading = false, error = '', authenticationRequired = false, onRefresh, permissions = {}, onSave, onCreateDriver, onToggleStatus, onReloadDriver, accountId, accountSelector, initialDriverId = null }) {
  const [preference, setPreference] = useState(storedView);
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('all');
  const [assignment, setAssignment] = useState('all');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState(initialDriverId);
  const [updates, setUpdates] = useState({});
  const [createdDrivers, setCreatedDrivers] = useState([]);
  const [showAddDriver, setShowAddDriver] = useState(false);
  const [newDriver, setNewDriver] = useState(EMPTY_NEW_DRIVER);
  const [addErrors, setAddErrors] = useState({});
  const [addSubmitError, setAddSubmitError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [driverOcrFile, setDriverOcrFile] = useState(null);
  const [isDriverOcrLoading, setIsDriverOcrLoading] = useState(false);
  const createGate = useRef(false);
  const listRef = useRef(null);
  const cardRefs = useRef({});
  const leaveGuard = useRef(() => true);
  const hasData = Array.isArray(drivers) && !loading && !error;
  const fleet = useMemo(() => {
    if (!hasData) return [];
    const merged = [];
    const seen = new Set();
    [...createdDrivers, ...drivers].forEach(driver => {
      const idKey = String(driver.id);
      if (seen.has(idKey)) return;
      seen.add(idKey);
      merged.push(updates[idKey] ? { ...driver, ...updates[idKey], performance: driver.performance } : driver);
    });
    return merged;
  }, [hasData, createdDrivers, drivers, updates]);
  useEffect(() => { setUpdates({}); setCreatedDrivers([]); }, [drivers]);

  const filtered = useMemo(() => fleet.filter(driver => {
    const matches = `${driverName(driver)} ${driver.id} ${driver.employeecode || ''}`.toLowerCase().includes(search.trim().toLowerCase());
    // No availability/current-assignment contract has been verified.
    return matches && (availability === 'all' || availability === 'unknown') && (assignment === 'all' || assignment === 'unverified');
  }), [fleet, search, availability, assignment]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const selected = fleet.find(driver => String(driver.id) === selectedId);
  const measuredDrivers = fleet.filter(driver => driver.performance);
  const measuredLogins = [...new Map(measuredDrivers.map(driver => [String(driver.login_user_id), driver.performance])).values()];
  const tripTotals = measuredLogins.reduce((total, metrics) => ({
    assigned: total.assigned + metrics.assigned,
    completed: total.completed + metrics.completed,
    open: total.open + metrics.active + metrics.in_progress + metrics.paused,
    paused: total.paused + metrics.paused,
  }), { assigned: 0, completed: 0, open: 0, paused: 0 });
  const alerts = fleet.map(driver => permissions.view_compliance === true ? dateAttention(driver) : null);
  const knownAlerts = alerts.filter(value => value === true).length;
  const attentionValue = !hasData ? 'Unavailable' : alerts.every(value => value !== null) ? String(knownAlerts) : `${knownAlerts} known`;

  const leaveProfile = () => {
    if (!leaveGuard.current()) return false;
    setSelectedId(null);
    return true;
  };
  const changeFilter = (setter, value) => {
    if (!leaveProfile()) return;
    setter(value);
    setPage(0);
    if (listRef.current) listRef.current.scrollLeft = 0;
  };
  const selectDriver = (id) => {
    if (String(id) === selectedId || !leaveGuard.current()) return;
    setSelectedId(String(id));
  };
  const closeProfile = () => {
    const id = selectedId;
    if (leaveProfile()) cardRefs.current[id]?.focus();
  };
  const setView = (view) => {
    let warning = '';
    try { localStorage.setItem('ifm.driver-command.view', view); }
    catch (storageError) { warning = 'View preference could not be saved. Your selection will last for this visit only.'; }
    setPreference({ view, warning });
  };
  const scrollCards = (direction) => {
    const list = listRef.current;
    if (!list) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    list.scrollBy({ left: direction * list.clientWidth * .8, behavior: reduced ? 'auto' : 'smooth' });
  };
  const keyboardCards = (event) => {
    if (preference.view !== 'carousel' || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = visible.map(driver => cardRefs.current[String(driver.id)]).filter(Boolean);
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)));
    buttons[next]?.focus();
  };
  const drag = useRef(null);
  const dragStart = (event) => {
    if (preference.view !== 'carousel' || event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a,button,input,select')) return;
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragMove = (event) => {
    if (drag.current) event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };

  const canCreate = Boolean(accountId) && permissions.create_driver === true && typeof onCreateDriver === 'function';

  const openAddForm = () => {
    if (!canCreate || !leaveGuard.current()) return;
    setNewDriver(EMPTY_NEW_DRIVER);
    setDriverOcrFile(null);
    setAddErrors({});
    setAddSubmitError('');
    setShowAddDriver(true);
  };

  const handleDriverOcrScan = async () => {
    if (!driverOcrFile || isDriverOcrLoading) {
      toast.warning('Choose a driver licence or document file first.');
      return;
    }
    setIsDriverOcrLoading(true);
    try {
      const responseData = await scanEntityDocument(
        driverOcrFile,
        'driver',
        'Extract driver licence details: fname, lname, documentno, issuestate, expiarydate (YYYY-MM-DD), address1, city, state, zip, country, phone, email.'
      );
      setNewDriver(prev => {
        const { updated, matchCount } = mergeEntityOcrFields(prev, responseData, {
          documentno: ['licence', 'license', 'dl_number'],
          expiarydate: ['expiry_date', 'license_expiry_date'],
        });
        if (matchCount > 0) {
          toast.success(`OCR extracted ${matchCount} driver fields.`, { toastId: 'dcc-driver-ocr-ok' });
        } else {
          toast.warning('OCR scanned the document but found no matching empty fields.', { toastId: 'dcc-driver-ocr-empty' });
        }
        return updated;
      });
    } catch (ocrErr) {
      toast.error(ocrErr.message || 'Driver document OCR failed.', { toastId: 'dcc-driver-ocr-err' });
    } finally {
      setIsDriverOcrLoading(false);
    }
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (!canCreate || createGate.current || isCreating) return;
    const validation = validateNewDriver(newDriver);
    setAddErrors(validation);
    setAddSubmitError('');
    if (Object.keys(validation).length) {
      const firstErrorField = Object.keys(validation)[0];
      document.getElementById(`dcc-add-${firstErrorField}`)?.focus();
      return;
    }

    createGate.current = true;
    setIsCreating(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(newDriver).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])
      );
      const created = await onCreateDriver(payload);
      setCreatedDrivers(prev => [created, ...prev.filter(item => String(item.id) !== String(created.id))]);
      setPage(0);
      setShowAddDriver(false);
      setSelectedId(String(created.id));
      toast.success(`Driver ${driverName(created)} added successfully.`, { toastId: 'dcc-add-driver-success' });
    } catch (createError) {
      const msg = createError.response?.data?.message || createError.message || 'Driver could not be created.';
      if (createError.response?.data?.errors) {
        setAddErrors(createError.response.data.errors);
      }
      setAddSubmitError(msg);
      toast.error(msg, { toastId: 'dcc-add-driver-error' });
    } finally {
      createGate.current = false;
      setIsCreating(false);
    }
  };

  return <main className="content-wrapper iso-ui dcc" data-iso-theme="light">
    {accountSelector && <div style={{ marginBottom: 24 }}>{accountSelector}</div>}
    <header className="dcc-header">
      <div><p className="dcc-eyebrow">IFM / People & operations</p><h1>Driver Command Center<span aria-hidden="true">∞</span></h1><p>Your fleet, in focus. People first. Every handoff visible.</p></div>
      <div className="dcc-header-actions">
        <Button variant="secondary" disabled={loading || !onRefresh} onClick={() => { if (leaveProfile()) { setUpdates({}); onRefresh(); } }}><FiRefreshCw aria-hidden="true" />{loading ? 'Refreshing...' : 'Refresh'}</Button>
        <Button disabled={!canCreate || loading} title={!canCreate ? 'Authorized account workspace required.' : 'Add a new driver'} onClick={openAddForm}><FiPlus aria-hidden="true" />Add Driver</Button>
      </div>
    </header>
    {showAddDriver && (
      <section className="dcc-add-panel" role="dialog" aria-modal="false" aria-labelledby="dcc-add-driver-title">
        <div className="dcc-add-panel__head">
          <div>
            <h2 id="dcc-add-driver-title">Add Driver</h2>
            <p>Create an account-scoped driver profile. New drivers appear immediately in Grid and Carousel views.</p>
          </div>
          <Button variant="secondary" aria-label="Close Add Driver form" disabled={isCreating} onClick={() => setShowAddDriver(false)}><FiX aria-hidden="true" /></Button>
        </div>
        {addSubmitError && <Alert tone="danger" title="Could not add driver">{addSubmitError}</Alert>}
        <div className="dcc-add-ocr" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 14, padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
          <input
            type="file"
            accept=".pdf,image/*"
            disabled={isCreating || isDriverOcrLoading}
            aria-label="Upload driver licence or document for OCR"
            onChange={e => setDriverOcrFile(e.target.files?.[0] || null)}
          />
          <Button type="button" variant="secondary" disabled={!driverOcrFile || isCreating || isDriverOcrLoading} onClick={handleDriverOcrScan}>
            <FiUpload aria-hidden="true" />{isDriverOcrLoading ? 'Scanning document...' : 'Scan Licence / Doc (OCR)'}
          </Button>
        </div>
        <form onSubmit={handleCreateSubmit} noValidate>
          <div className="dcc-add-grid">
            <Input id="dcc-add-fname" label="First name *" required value={newDriver.fname} error={addErrors.fname} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, fname: e.target.value }))} />
            <Input id="dcc-add-lname" label="Last name *" required value={newDriver.lname} error={addErrors.lname} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, lname: e.target.value }))} />
            <Input id="dcc-add-employeecode" label="Employee code" value={newDriver.employeecode} error={addErrors.employeecode} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, employeecode: e.target.value }))} />
            <Input id="dcc-add-phone" label="Phone *" type="tel" value={newDriver.phone} error={addErrors.phone} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, phone: e.target.value }))} />
            <Input id="dcc-add-email" label="Email" type="email" value={newDriver.email} error={addErrors.email} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, email: e.target.value }))} />
            <Input id="dcc-add-password" label="Driver app password (optional)" type="password" value={newDriver.password} error={addErrors.password} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, password: e.target.value }))} />
            <Input id="dcc-add-address1" label="Address" value={newDriver.address1} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, address1: e.target.value }))} />
            <Input id="dcc-add-city" label="City" value={newDriver.city} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, city: e.target.value }))} />
            <Input id="dcc-add-state" label="State / Province" value={newDriver.state} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, state: e.target.value }))} />
            <Input id="dcc-add-zip" label="Postal / ZIP" value={newDriver.zip} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, zip: e.target.value }))} />
            <Input id="dcc-add-country" label="Country" value={newDriver.country} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, country: e.target.value }))} />
            <Input id="dcc-add-hiredate" label="Hire date" type="date" value={newDriver.hiredate} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, hiredate: e.target.value }))} />
            <Input id="dcc-add-documentno" label="Licence number" value={newDriver.documentno} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, documentno: e.target.value }))} />
            <Input id="dcc-add-issuestate" label="Issuing state / province" value={newDriver.issuestate} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, issuestate: e.target.value }))} />
            <Input id="dcc-add-expiarydate" label="Licence expiry" type="date" value={newDriver.expiarydate} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, expiarydate: e.target.value }))} />
            <Select id="dcc-add-paytype" label="Pay type" value={newDriver.paytype} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, paytype: e.target.value }))}>
              <option value="">Select pay type</option>
              <option value="Flat">Flat / Fixed Trip</option>
              <option value="Mileage">Per Mile</option>
              <option value="Percentage">Percentage</option>
              <option value="Hourly">Hourly</option>
            </Select>
            <Input id="dcc-add-payrate" label="Pay rate" value={newDriver.payrate} error={addErrors.payrate} disabled={isCreating} onChange={e => setNewDriver(c => ({ ...c, payrate: e.target.value }))} />
          </div>
          <div className="dcc-add-actions">
            <Button type="submit" disabled={isCreating}>{isCreating ? 'Saving driver...' : 'Save Driver'}</Button>
            <Button type="button" variant="secondary" disabled={isCreating} onClick={() => setShowAddDriver(false)}>Cancel</Button>
          </div>
        </form>
      </section>
    )}
    <div className="dcc-boundary"><FiLock aria-hidden="true" /><div><strong>Verified data only</strong><p>Only records authorized for your account are shown. Contact editing requires verified account permission. HOS is not assessed. SIS recommendations and automated dispatch are disabled.</p></div></div>
    <RecordInsights title="Driver roster analytics" rows={filtered} loading={loading} unavailable={!hasData} categoryLabel="Recorded profile status" getCategory={row=>row.status} secondaryLabel="Recorded pay type" getSecondary={row=>row.paytype} scope="Filtered authorized driver profiles only. Profile status and pay type do not establish availability, HOS clearance or performance."/>
    {hasData && <DriverAnalyticsMatrix drivers={filtered} />}
    <section className="dcc-summary" aria-label="Fleet summary">
      {[
        ['Total drivers', hasData ? String(fleet.length) : 'Unavailable', 'Authorized roster only'],
        ['Available drivers', 'Unavailable', 'Availability source not verified'],
        ['Drivers assigned to trips', 'Unavailable', 'Assignment scope not verified'],
        ['Drivers requiring attention', attentionValue, 'Recorded date alerts only; other checks not assessed'],
        ['ELD/HOS coverage', 'Not connected', 'No verified provider coverage'],
      ].map(([label, value, help]) => <div className="dcc-stat" key={label} aria-label={label}><span>{label}</span><strong>{value}</strong><small>{help}</small></div>)}
    </section>
    {error && <Alert tone="danger" title={authenticationRequired ? 'Sign in to view drivers' : 'Driver data unavailable'}>{authenticationRequired ? <><p>Your login session has ended. Sign in again to load your authorized driver roster.</p><a href="/admin-login?returnTo=%2Fdrivers">Sign in and return to Drivers</a></> : error}</Alert>}
    {hasData && <section className="dcc-performance" aria-label="Fleet trip performance">
      <div className="dcc-performance-heading"><h2>Performance overview</h2><span>{measuredDrivers.length} of {fleet.length} drivers with trip data</span></div>
      <div className="dcc-performance-grid">
        {[
          ['Assigned trips', tripTotals.assigned], ['Completed trips', tripTotals.completed],
          ['Open trips', tripTotals.open], ['Paused trips', tripTotals.paused],
          ['Completion share', tripTotals.assigned ? `${Math.round(tripTotals.completed / tripTotals.assigned * 100)}%` : 'No trips yet'],
        ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{measuredLogins.length ? value : 'Unavailable'}</strong></div>)}
      </div>
      <p>All saved trips for linked logins in this account. Each login is counted once. Open trips are included in completion share. Select a driver for their breakdown.</p>
    </section>}
    {preference.warning && <Alert tone="warning" title="View preference">{preference.warning}</Alert>}
    <section className="dcc-workspace" aria-labelledby="dcc-roster-title">
      <div className="dcc-roster-heading"><div><p className="dcc-eyebrow">The driver workspace</p><h2 id="dcc-roster-title">People behind every move</h2></div><div className="dcc-views" role="group" aria-label="Driver view">
        <Button variant="secondary" aria-label="Carousel view" aria-pressed={preference.view === 'carousel'} onClick={() => setView('carousel')}><FiLayers aria-hidden="true" />Carousel</Button>
        <Button variant="secondary" aria-label="Grid view" aria-pressed={preference.view === 'grid'} onClick={() => setView('grid')}><FiGrid aria-hidden="true" />Grid</Button>
      </div></div>
      <div className="dcc-filters">
        <Input type="search" label="Search drivers" value={search} placeholder="Name, employee code or driver ID" onChange={event => changeFilter(setSearch, event.target.value)} />
        <Select label="Availability filter" value={availability} onChange={event => changeFilter(setAvailability, event.target.value)}><option value="all">All availability</option><option value="available">Verified available only</option><option value="unknown">Availability unavailable</option></Select>
        <Select label="Assignment filter" value={assignment} onChange={event => changeFilter(setAssignment, event.target.value)}><option value="all">All assignments</option><option value="assigned">Verified assigned only</option><option value="unverified">Assignment unverified</option></Select>
      </div>
      <div className="dcc-list-toolbar"><p role="status">{loading ? 'Loading authorized roster...' : hasData ? `${filtered.length} matching drivers / ${fleet.length} loaded` : 'No authorized roster loaded'}</p>
        {preference.view === 'carousel' && <div className="dcc-carousel-actions"><Button variant="secondary" aria-label="Previous drivers" disabled={!visible.length} onClick={() => scrollCards(-1)}><FiArrowLeft aria-hidden="true" /></Button><Button variant="secondary" aria-label="Next drivers" disabled={!visible.length} onClick={() => scrollCards(1)}><FiArrowRight aria-hidden="true" /></Button></div>}
      </div>
      {loading ? <EmptyState loading title="Loading drivers">Waiting for the account-scoped data gate.</EmptyState> : !hasData ? <EmptyState title="Your fleet workspace is ready"><FiLock className="dcc-empty-icon" aria-hidden="true" />No personal records are exposed. Verified driver ownership and role permissions are required before this view can connect.</EmptyState> : !visible.length ? <EmptyState title="No matching drivers">Adjust search or filters. Missing availability is never treated as available.</EmptyState> :
        <div ref={listRef} className={`dcc-list dcc-list--${preference.view}`} role="group" aria-label={preference.view === 'carousel' ? 'Driver carousel' : 'Driver grid'} onKeyDown={keyboardCards} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
          {visible.map(driver => <DriverCard key={driver.id} driver={driver} selected={selectedId === String(driver.id)} canViewCompliance={permissions.view_compliance === true} onOpen={() => selectDriver(driver.id)} buttonRef={element => { cardRefs.current[String(driver.id)] = element; }} />)}
        </div>}
      {hasData && <nav className="dcc-pagination" aria-label="Driver pages"><Button variant="secondary" disabled={currentPage === 0} onClick={() => { if (leaveProfile()) { setPage(currentPage - 1); if (listRef.current) listRef.current.scrollLeft = 0; } }}>Previous page</Button><span>Page {currentPage + 1} of {pages}</span><Button variant="secondary" disabled={currentPage + 1 >= pages} onClick={() => { if (leaveProfile()) { setPage(currentPage + 1); if (listRef.current) listRef.current.scrollLeft = 0; } }}>Next page</Button></nav>}
    </section>
    {hasData && accountId && <DispatchWorkspace key={accountId} accountId={accountId} drivers={fleet} />}
    {selected && <DriverProfile key={selectedId} driver={selected} permissions={permissions} onClose={closeProfile} leaveGuard={leaveGuard} onSave={onSave} onToggleStatus={onToggleStatus} onReloadDriver={onReloadDriver} onUpdated={driver => setUpdates(current => ({ ...current, [String(driver.id)]: driver }))} />}
    <footer className="dcc-footer"><span>Human-led operations. No compliance or dispatch clearance implied.</span><Button variant="secondary" disabled={!hasData} onClick={() => window.print()}>Print loaded view</Button></footer>
  </main>;
}

export default function Drivers() {
  const routeParameters=new URLSearchParams(window.location.search);
  const requestedDriver=routeParameters.get('driver_id');
  const initialDriverId=/^[1-9]\d*$/.test(requestedDriver || '')?requestedDriver:null;
  const [selectedAccount, setSelectedAccount] = useState(()=>{const value=routeParameters.get('account_id');return /^[1-9]\d*$/.test(value || '')?value:'';});
  const [accounts, setAccounts] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState({ loading: true, error: '' });
  const activeRequest = useRef(null);
  const records = useRef([]);
  useEffect(() => {
    const controller = new AbortController(); activeRequest.current = controller;
    records.current = []; setState({ loading: true, error: '' });
    loadDriverRoster(controller.signal, selectedAccount).then(roster => {
      if (!controller.signal.aborted) {
        records.current = roster.drivers; setAccounts(roster.accounts);
        setState({ loading: false, error: '', drivers: roster.drivers, accountId: roster.accountId, permissions: roster.permissions });
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        if (Array.isArray(error.response?.data?.authorized_accounts)) setAccounts(error.response.data.authorized_accounts);
        setState({ loading: false, authenticationRequired: error.response?.status === 401, error: error.response?.data?.message || error.message || 'Could not verify access to driver records.' });
      }
    });
    return () => controller.abort();
  }, [refresh, selectedAccount]);
  const save = async (id, fields) => {
    const record = records.current.find(driver => String(driver.id) === id);
    if (!record || !state.permissions?.edit_profile) throw new Error('Profile editing is unavailable.');
    try { await driverProfileRequest(id, state.accountId, { signal: activeRequest.current.signal, fields, version: record.record_version }); }
    catch (error) { throw new Error(error.response?.data?.message || error.message); }
  };
  const createDriver = async (fields) => {
    if (!state.accountId || !state.permissions?.create_driver) throw new Error('Driver creation is unavailable for this account.');
    const created = await createDriverRequest(state.accountId, fields);
    records.current = [created, ...records.current.filter(row => String(row.id) !== String(created.id))];
    return created;
  };
  const toggleStatus = async (id, { active, version }) => {
    const record = records.current.find(driver => String(driver.id) === id);
    if (!record || !state.permissions?.manage_status) throw new Error('Status change is unavailable.');
    const updated = await updateDriverStatusRequest(id, state.accountId, { active, version: version ?? record.record_version });
    records.current = records.current.map(row => String(row.id) === id ? updated : row);
    return updated;
  };
  const reload = async id => {
    const driver = await driverProfileRequest(id, state.accountId, { signal: activeRequest.current.signal });
    records.current = records.current.map(row => String(row.id) === id ? driver : row);
    return driver;
  };
  const accountSelector = accounts.length > 1 ? <Select label="Account workspace" disabled={state.loading} value={selectedAccount || state.accountId || ''} onChange={event => { activeRequest.current?.abort(); records.current = []; setState({ loading: true, error: '' }); setSelectedAccount(event.target.value); }}><option value="">Select an account</option>{accounts.map(account => <option key={account.account_id} value={account.account_id}>{account.account_name}</option>)}</Select> : null;
  return <DriverCommandCenter key={state.accountId || 'locked'} initialDriverId={initialDriverId} accountSelector={accountSelector} accountId={state.accountId} drivers={state.drivers} permissions={state.permissions} onSave={save} onCreateDriver={createDriver} onToggleStatus={toggleStatus} onReloadDriver={reload} loading={state.loading} error={state.error} authenticationRequired={state.authenticationRequired} onRefresh={() => setRefresh(value => value + 1)} />;
}
