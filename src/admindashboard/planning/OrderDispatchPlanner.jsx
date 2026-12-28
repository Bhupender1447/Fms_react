import { matchingCollisionDetection, matchKeyboardCoordinates, resolveDispatchMatch } from './dispatchDnd';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Link, useSearchParams } from 'react-router-dom';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { FiMove, FiSearch } from 'react-icons/fi';
import { BASE_URL } from '../../config';
import { PlanningWorkspace, RequestState, SidePanel } from './PlanningWorkspace';
import { addDays, calendarRange, dateKey, errorMessage, usePlanningRequest, validDateKey } from './planningData';
import useDispatchRows from './useDispatchRows';
import { DispatchCalendar } from './TripDispatchPlanner';
import { colorOf, safeAppointment } from './tripDispatchModel';
import RecordInsights from '../../design-system/RecordInsights';
import './trip-dispatch-planner.css';

function CarrierCard({ carrier, selected, onSelect, disabled }) {
  const drag = useDraggable({ id: `carrier:${carrier.id}`, data: { carrier }, disabled: disabled || !carrier.match_allowed });
  const drop = useDroppable({ id: `carrier-target:${carrier.id}`, data: { carrier }, disabled: disabled || !carrier.match_allowed });
  const color = colorOf(carrier.planner_color);
  return <article ref={node => { drag.setNodeRef(node); drop.setNodeRef(node); }} className={`tdp-driver ${selected ? 'selected' : ''} ${drop.isOver ? 'drop-over' : ''} ${drag.isDragging ? 'is-dragging' : ''}`} style={{ '--driver-color': color, '--driver-tint': `${color}18` }}>
    <div className="tdp-driver-top"><button className="tdp-drag-handle" {...drag.listeners} {...drag.attributes} disabled={disabled || !carrier.match_allowed} style={{ touchAction: 'none' }} aria-label={`Drag carrier ${carrier.name}`}><span>{carrier.name?.slice(0, 2).toUpperCase()}</span><FiMove /></button><button className="tdp-driver-name" onClick={() => onSelect(carrier)} disabled={disabled || !carrier.match_allowed}><strong>{carrier.name}</strong><small>{carrier.eligibility} · independent review required</small></button></div>
    <p className="tdp-carrier-identifiers">MC {carrier.mcno || '—'} · DOT {carrier.usdot || '—'}</p><p className="tdp-carrier-identifiers">{[carrier.city, carrier.state, carrier.country].filter(Boolean).join(', ') || 'Location not recorded'}</p>
    {!carrier.match_allowed && <p className="tdp-identity-warning">Recorded restriction · matching disabled</p>}{selected && <p className="tdp-driver-selected">Selected · choose an order to review the match</p>}
  </article>;
}

export function CarrierMatchReview({ order, carrier, params, onClose, onSaved, onConflict }) {
  const [reason, setReason] = useState(''), [reviewed, setReviewed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const gate = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const request = usePlanningRequest('planner/order-assessment', { ...params, order_id: order.id, carrier_id: carrier.id }, true, reload), data = request.data;
  useEffect(() => setReviewed(false), [data?.order_version, data?.carrier_version]);
  const save = async () => {
    if (gate.current || !data?.can_assign || !reviewed || reason.trim().length < 10) return;
    gate.current = true; setBusy(true); setError('');
    try {
      const { data: reply } = await axios.post(`${BASE_URL}api/planner/order-match`, { order_id: order.id, carrier_id: carrier.id, expected_order_version: data.order_version, expected_carrier_version: data.carrier_version, reviewed: true, confirm_reassignment: true, reason: reason.trim() }, { params: { account_id: params.account_id }, withCredentials: true, timeout: 30000 });
      if (reply.status !== true || String(reply.account_id) !== String(params.account_id)) throw new Error(reply.message || 'Carrier match was not confirmed.');
      if (alive.current) onSaved(reply);
    } catch (failure) { if (alive.current) { setError(errorMessage(failure)); if (failure.response?.status === 409) { setReviewed(false); onConflict?.(); } } }
    finally { gate.current = false; if (alive.current) setBusy(false); }
  };
  return <SidePanel title="Review carrier match" onClose={() => { if (!busy) onClose(); }}><div className="dispatch-review-route"><strong>{order.number}</strong><p>{order.origin} → {order.destination}</p><span>Match with {carrier.name}</span></div><RequestState request={request} />{data && <>
    {data.current_carrier_id && <p className="planning-error">Current carrier: {order.carrier || `ID ${data.current_carrier_id}`}. Confirming may replace this order’s carrier.</p>}
    <p>Recorded carrier status: <strong>{data.eligibility}</strong></p>{!data.can_assign && <div role="alert" className="planning-error">{data.reasons.join(' ')}</div>}{data.warnings.map(warning => <p key={warning} className="dispatch-warning">{warning}</p>)}
    {!data.appointments_complete && <p className="dispatch-warning">One or more appointment times are missing. Independently confirm the pickup and delivery arrangements.</p>}
    <label>Independent review and assignment reason<textarea value={reason} maxLength="500" onChange={event => setReason(event.target.value)} /></label><label className="planning-confirm"><input type="checkbox" checked={reviewed} disabled={busy || !data.can_assign} onChange={event => setReviewed(event.target.checked)} />I verified carrier authority, insurance, capacity, equipment and appointments, and confirm this match or reassignment.</label>
    <div className="planning-actions"><button className="planning-button" disabled={busy || !data.can_assign || !reviewed || reason.trim().length < 10} onClick={save}>{busy ? 'Saving…' : 'Confirm carrier match'}</button><button disabled={busy} onClick={() => { setReviewed(false); setReload(value => value + 1); }}>Reload checks</button><button disabled={busy} onClick={onClose}>Cancel</button></div>
    <p className="planning-note">This saves the existing order assignment. Carrier ownership, rates and financial details are preserved. No email is sent.</p>
  </>}{error && <p role="alert" className="planning-error">{error} Saved order details remain unchanged.</p>}</SidePanel>;
}

function OrderQuickDetails({ order, carriers, params, onClose, onMatch }) {
  const request = usePlanningRequest(`planner/order-calendar/${order.id}`, params), data = request.data?.event;
  const [selected, setSelected] = useState('');
  return <SidePanel title={`Order ${order.number}`} onClose={onClose}><RequestState request={request} />{data && <>
    <div className="planning-route">{data.origin}<span>↓</span>{data.destination}</div><dl className="planning-facts">{[['Status', data.status], ['Mode', data.mode], ['Carrier', data.carrier || 'Unassigned'], ['Recorded rate', data.rate ? `${data.rate.currency || 'Currency unknown'} ${data.rate.amount ?? 'Not recorded'}` : 'Not recorded']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>Pickup: {safeAppointment(data, 'pickup')}</p><p>Delivery: {safeAppointment(data, 'delivery')}</p>
    {data.mode === 'LOG' ? <p className="planning-note">This order is handled by internal logistics. Use Trip Planner for driver matching.</p> : <section className="dispatch-quick-assignment"><h3>Carrier match</h3><label>Carrier for review<select value={selected} onChange={event => setSelected(event.target.value)}><option value="">Choose a carrier</option>{carriers.filter(row => row.match_allowed).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><button disabled={!selected || !['ACTIVE', 'ASSIGNED'].includes(data.status)} onClick={() => onMatch(order, carriers.find(row => String(row.id) === selected))}>Review carrier match</button></section>}
    <div className="planning-actions"><Link to={data.links.edit}>Edit order / documents</Link><Link to={data.links.assign}>Full assignment workflow</Link><Link to="/planning/trips">Trip Planner</Link></div><h3>Stops and documents</h3><ol>{data.stops.map((stop, index) => <li key={index}>{stop.stoptype} · {[stop.location, stop.city, stop.state].filter(Boolean).join(', ')}</li>)}</ol>{data.documents.map(doc => <p key={doc.id}>{doc.document_type} · {doc.review_status || 'Review required'}</p>)}</>}</SidePanel>;
}

export function OrderDispatchContent({ account }) {
  const [query] = useSearchParams();
  const [anchor, setAnchor] = useState(validDateKey(query.get('date')) ? query.get('date') : dateKey());
  const storageKey = `ifm.order-dispatch.${account.viewer_id || 'local'}.${account.account_id}.view`;
  const [view, setView] = useState(() => { try { const stored = localStorage.getItem(storageKey); return ['day', 'week', 'month'].includes(stored) ? stored : 'week'; } catch { return 'week'; } });
  const [rangeOverride, setRangeOverride] = useState(() => validDateKey(query.get('from')) && validDateKey(query.get('to')) ? { from: query.get('from'), to: query.get('to') } : null);
  const [filters, setFilters] = useState({ assignment: query.get('assignment') || '', carrier: '', search: '', status: '', origin: '', destination: '' });
  const [carrierSearch, setCarrierSearch] = useState(''), [chosen, setChosen] = useState(null), [dragged, setDragged] = useState(null), [pending, setPending] = useState(null), [selectedOrder, setSelectedOrder] = useState(null), [refresh, setRefresh] = useState(0), [notice, setNotice] = useState(''), [fullscreen, setFullscreen] = useState(false);
  const root = useRef(null), range = rangeOverride || calendarRange(anchor, view), params = { account_id: account.account_id, ...range, day: anchor, timezone: 'America/Toronto' };
  const duration = (new Date(`${range.to}T12:00:00Z`) - new Date(`${range.from}T12:00:00Z`)) / 86400000;
  const valid = validDateKey(range.from) && validDateKey(range.to) && duration >= 0 && duration <= 41;
  const orders = useDispatchRows('planner/order-calendar', { ...params, ...filters }, 'events', valid && account.permissions.orders, refresh);
  const directory = useDispatchRows('planner/order-carriers', { account_id: account.account_id }, 'carriers', account.permissions.orders, refresh);
  const carriers = directory.rows, chosenCarrier = chosen && carriers.find(row => String(row.id) === String(chosen.id));
  const events = useMemo(() => orders.rows.map(row => ({ ...row, driver: row.carrier || (row.mode === 'LOG' ? 'Internal logistics' : null), driver_id: row.carrier_id, driver_color: row.carrier_color || carriers.find(carrier => String(carrier.id) === String(row.carrier_id))?.planner_color })), [orders.rows, carriers]);
  const shownCarriers = carriers.filter(row => `${row.name} ${row.mcno || ''} ${row.usdot || ''}`.toLowerCase().includes(carrierSearch.toLowerCase()));
  const assigned = events.filter(row => row.assignment_status === 'assigned').length, busy = orders.loading || directory.loading;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }), useSensor(KeyboardSensor, { coordinateGetter: matchKeyboardCoordinates }));
  useEffect(() => { const update = () => { if (!dragged && !pending && document.visibilityState !== 'hidden') setRefresh(value => value + 1); }; const interval = setInterval(update, 15000); window.addEventListener('focus', update); return () => { clearInterval(interval); window.removeEventListener('focus', update); }; }, [dragged, pending]);
  useEffect(() => {
    if (!fullscreen) return undefined;
    const previous = document.activeElement, overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; root.current?.querySelector('button')?.focus();
    const key = event => { if (document.querySelector('dialog[open]')) return; if (event.key === 'Escape' && root.current?.querySelector('.tdp-drag-handle[aria-pressed="true"],.tdp-work-drag[aria-pressed="true"]')) return; if (event.key === 'Escape') setFullscreen(false); if (event.key === 'Tab') { const nodes = [...root.current.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(node => node.getClientRects().length); if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus(); } else if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0]?.focus(); } } };
    document.addEventListener('keydown', key); return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', key); previous?.focus?.(); };
  }, [fullscreen]);
  const match = (order, carrier) => { if (!order || !carrier?.match_allowed) return; setDragged(null); setSelectedOrder(null); setPending({ order, carrier }); };
  const move = direction => { if (view === 'month') { const date = new Date(`${anchor}T12:00:00`); date.setDate(1); date.setMonth(date.getMonth() + direction); setAnchor(dateKey(date)); } else setAnchor(addDays(anchor, direction * (view === 'day' ? 1 : 7))); setRangeOverride(null); };
  if (!account.permissions.orders) return <p className="planning-empty">Order planning access is not configured for this account.</p>;
  return <div ref={root} className={`trip-dispatch-planner order-dispatch-planner ${fullscreen ? 'is-fullscreen' : ''}`}>
    <header className="tdp-toolbar"><div className="tdp-period"><button aria-label="Previous planning period" onClick={() => move(-1)}>‹</button><button onClick={() => { setAnchor(dateKey()); setRangeOverride(null); }}>Today</button><button aria-label="Next planning period" onClick={() => move(1)}>›</button><h2>{range.from} – {range.to}</h2></div><div className="tdp-toolbar-actions"><div className="tdp-view-tabs" role="group" aria-label="Order calendar view">{['day', 'week', 'month'].map(mode => <button key={mode} aria-pressed={view === mode} onClick={() => { setView(mode); setRangeOverride(null); try { localStorage.setItem(storageKey, mode); } catch {} }}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}</div><button onClick={() => setRefresh(value => value + 1)}>Refresh</button><button onClick={() => setFullscreen(value => !value)}>{fullscreen ? 'Exit full-screen' : 'Full-screen'}</button></div></header>
    <div className="tdp-summary" aria-label="Order matching summary">{[['Orders on dates', events.length], ['Carrier matched', assigned], ['Without carrier', events.length - assigned], ['All carriers', directory.total], ['Restricted carriers', carriers.filter(row => !row.match_allowed).length], ['Internal logistics', events.filter(row => row.mode === 'LOG').length]].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{orders.complete && directory.complete ? 'Matching dates / shared carrier directory' : 'Loaded records · completeness pending'}</small></article>)}</div>
    <details className="tdp-filter-panel"><summary>Calendar filters & date range</summary><div className="tdp-filter-grid">{[['search', 'Search orders'], ['status', 'Order status'], ['origin', 'Origin'], ['destination', 'Destination']].map(([key, label]) => <label key={key}>{label}<input value={filters[key]} onChange={event => setFilters(value => ({ ...value, [key]: event.target.value }))} /></label>)}<label>Assignment<select value={filters.assignment} onChange={event => setFilters(value => ({ ...value, assignment: event.target.value }))}><option value="">All orders</option><option value="assigned">Carrier matched</option><option value="unassigned">Without carrier</option></select></label><label>Carrier<select value={filters.carrier} onChange={event => setFilters(value => ({ ...value, carrier: event.target.value }))}><option value="">All carriers</option>{carriers.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label>From<input type="date" value={range.from} onChange={event => setRangeOverride({ ...range, from: event.target.value })} /></label><label>To<input type="date" value={range.to} onChange={event => setRangeOverride({ ...range, to: event.target.value })} /></label><button onClick={() => { setFilters({ assignment: '', carrier: '', search: '', status: '', origin: '', destination: '' }); setRangeOverride(null); }}>Clear filters</button></div></details>
    <div className="tdp-legend"><span><i className="assigned" /> Matched orders · carrier color</span><span><i /> Without carrier · dashed border</span><span><FiMove /> Drag carrier ↔ order to match</span><span>Or select a carrier, then choose Assign selected carrier.</span></div>
    {notice && <p role="status" className="planning-success">{notice}</p>}{!valid && <p role="alert" className="planning-error">Choose a valid range of at most 42 days.</p>}{[orders.error, directory.error].filter(Boolean).map(error => <p role="alert" key={error} className="planning-error">{error}</p>)}
    <DndContext sensors={sensors} collisionDetection={matchingCollisionDetection} onDragStart={event => setDragged(event.active.data.current?.carrier || event.active.data.current?.trip)} onDragCancel={() => setDragged(null)} onDragEnd={event => { const pair = resolveDispatchMatch(event.active.data.current, event.over?.data.current, 'carrier'); setDragged(null); if (pair) match(pair.work, pair.resource); }} accessibility={{ screenReaderInstructions: { draggable: 'Press Space to pick up an order or carrier. Move to its match and press Space to review. Alternatively select a carrier and use Assign selected carrier on the order.' } }}>
      <div className="tdp-board"><aside className="tdp-roster" aria-label="Carrier roster"><header><div><h2>Carriers</h2><span>{shownCarriers.length} / {directory.total}</span></div><label><FiSearch /><input aria-label="Find carrier" placeholder="Name, MC or DOT…" value={carrierSearch} onChange={event => setCarrierSearch(event.target.value)} /></label>{chosenCarrier && <button onClick={() => setChosen(null)}>Clear selected carrier</button>}</header><div className="tdp-driver-scroll">{directory.loading && <p role="status">Loading all carrier pages…</p>}{shownCarriers.map(carrier => <CarrierCard key={carrier.id} carrier={carrier} selected={chosenCarrier?.id === carrier.id} onSelect={row => setChosen(chosenCarrier?.id === row.id ? null : row)} disabled={busy} />)}{directory.complete && !shownCarriers.length && <p>No matching carriers.</p>}</div><footer>Shared directory. Listing does not establish eligibility or brokerage ownership.</footer></aside><div className="tdp-calendar-wrap">{orders.loading && <p className="tdp-load-status" role="status">Loading all order pages… {orders.rows.length} / {orders.total}</p>}{valid && <DispatchCalendar kind="orders" events={events} drivers={[]} range={range} view={view} anchor={anchor} chosen={chosenCarrier} onOpen={setSelectedOrder} onAssign={match} disabled={busy} dragging={!!dragged} />}</div></div>
      <DragOverlay>{dragged && <div className="tdp-driver-overlay"><strong>{dragged.name || dragged.number}</strong><span>Drop onto a {dragged.name ? 'order' : 'carrier'} to review the match</span></div>}</DragOverlay>
    </DndContext>
    <footer className="tdp-board-footer"><span>{orders.rows.length} of {orders.total} orders · {orders.complete ? 'All matching pages loaded' : 'Partial / loading'} · {carriers.length} of {directory.total} carriers</span><Link to="/planning/orders?legacy=1">Previous order planner</Link><Link to="/orderlist">Order Management / undated orders</Link></footer>
    <details className="tdp-insights" open><summary>Order charts & carrier distribution</summary><RecordInsights title="Order calendar analytics" getDate={row=>row.pickup_date} dateLabel="Scheduled order starts by date" rows={events} getCategory={event => event.carrier || 'Without carrier'} secondaryLabel="Order status" getSecondary={event => event.status} loading={orders.loading} unavailable={!!orders.error} scope="Loaded matching calendar records; see completeness above." /></details>
    {pending && <CarrierMatchReview order={pending.order} carrier={pending.carrier} params={params} onClose={() => setPending(null)} onConflict={() => setRefresh(value => value + 1)} onSaved={() => { setNotice(`${pending.order.number} matched with ${pending.carrier.name}.`); setPending(null); setRefresh(value => value + 1); }} />}
    {selectedOrder && <OrderQuickDetails order={selectedOrder} carriers={carriers} params={params} onClose={() => setSelectedOrder(null)} onMatch={match} />}
  </div>;
}
export default function OrderDispatchPlanner() { return <PlanningWorkspace className="trip-dispatch-workspace" title="Order Planner" subtitle="Every scheduled order · colored carrier tiles · drag and match with review.">{account => <OrderDispatchContent key={account.account_id} account={account} />}</PlanningWorkspace>; }
