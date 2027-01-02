import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { BASE_URL } from '../config';
import TripMapDialog from './trips/TripMapDialog';
import SelectedTripProfitability from './trips/SelectedTripProfitability.jsx';
import { profitabilityKey } from './trips/useTripProfitability';
import DispatchExceptionQueue from './dispatch/DispatchExceptionQueue';
import DispatchNotificationQueue from './dispatch/DispatchNotificationQueue';
import { dispatchAttentionReasons, dispatchNextAction, exportTripRows, isTodayTrip } from './trips/tripOperationsModel';
import './dispatch-board-operations.css';

function cleanAddr(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^-?\d+(?:\.\d+)?\|-?\d+(?:\.\d+)?\|(.+)$/);
  return m ? m[1].trim() : s;
}

const statusTone = (status) => {
  const s = String(status || '').toUpperCase();
  if (['COMPLETED', 'DELIVERED'].includes(s)) return { bg: '#ecfdf3', fg: '#166534' };
  if (['CANCELLED', 'CANCELED'].includes(s)) return { bg: '#fef2f2', fg: '#991b1b' };
  if (['IN_TRANSIT', 'IN_PROGRESS', 'LOADED', 'DISPATCHED', 'ARRIVED_PICKUP', 'ARRIVED_DELIVERY'].includes(s)) {
    return { bg: '#eff6ff', fg: '#1d4ed8' };
  }
  return { bg: '#f1f5f9', fg: '#334155' };
};

const DispatchBoard = () => {
  const [trips, setTrips] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, assigned: 0, unassigned: 0, delayed: 0 });
  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // all | unassigned | assigned | delayed | today | attention
  const [search, setSearch] = useState('');
  const [driverFilter, setDriverFilter] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [page, setPage] = useState(1);
  const [selectedTrips, setSelectedTrips] = useState([]);
  const [mapTrip, setMapTrip] = useState(null);
  const [profitabilityDrafts, setProfitabilityDrafts] = useState({});
  const updateProfitabilityDraft = useCallback((key, draft) => {
    setProfitabilityDrafts(current => ({ ...current, [key]: draft }));
  }, []);
  const perPage = 15;

  const loadTrips = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const res = await axios.get(`${BASE_URL}api/getDispatchTrips`, { withCredentials: true });
      const rows = Array.isArray(res.data?.data) ? res.data.data : [];
      setTrips(rows);
      if (Array.isArray(res.data?.drivers)) setDrivers(res.data.drivers);
      if (Array.isArray(res.data?.carriers)) setCarriers(res.data.carriers);
      if (res.data?.summary) setSummary(res.data.summary);
      if (Array.isArray(res.data?.exceptions)) setExceptions(res.data.exceptions);
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err) {
      if (!quiet) {
        setError(err?.response?.data?.message || 'Could not load dispatch trips.');
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips(false);
    let inFlight = false;
    const poll = () => {
      if (inFlight || document.visibilityState === 'hidden' || navigator.onLine === false) return;
      inFlight = true;
      axios.get(`${BASE_URL}api/dispatch/live-updates`, { withCredentials: true, timeout: 15000 })
        .then((res) => {
          const updates = res.data?.updates;
          if (!Array.isArray(updates)) return;
          const map = new Map(updates.map((u) => [String(u.tmsTriptId || u.id), u]));
          setTrips((prev) => prev.map((row) => {
            const upd = map.get(String(row.tmsTriptId || row.id));
            if (!upd) return row;
            return {
              ...row,
              status: upd.status || row.status,
              dispatch_status: upd.dispatch_status || row.dispatch_status,
              truckunitnumber: upd.truckunitnumber || row.truckunitnumber,
              truck_id: upd.truck_id || row.truck_id,
              trailor_id: upd.trailor_id !== undefined ? upd.trailor_id : row.trailor_id,
              is_delayed: upd.is_delayed,
              last_status_update: upd.last_update || row.last_status_update,
              latest_event: upd.last_note ? { ...(row.latest_event || {}), note: upd.last_note, created_at: upd.last_update } : row.latest_event,
            };
          }));
          setLastRefreshed(new Date().toLocaleTimeString());
        })
        .catch(() => {})
        .finally(() => { inFlight = false; });
    };
    const timer = setInterval(poll, 20000);
    const visible = () => { if (document.visibilityState !== 'hidden') poll(); };
    document.addEventListener('visibilitychange', visible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [loadTrips]);

  const filtered = useMemo(() => {
    return trips.filter((t) => {
      const isAssigned = Boolean(t.driver_name || t.carrier_name || t.is_assigned);
      if (activeTab === 'unassigned' && isAssigned) return false;
      if (activeTab === 'assigned' && !isAssigned) return false;
      if (activeTab === 'delayed' && !t.is_delayed) return false;
      if (activeTab === 'today' && !isTodayTrip(t)) return false;
      if (activeTab === 'attention' && dispatchAttentionReasons(t).length === 0) return false;
      if (activeTab === 'handoffs' && !(t.split_role || String(t.status || '').toUpperCase() === 'SPLIT')) return false;

      if (driverFilter && String(t.driver_record_id || t.driver_id || '') !== String(driverFilter)
        && !String(t.driver_name || '').toLowerCase().includes(String(driverFilter).toLowerCase())) {
        return false;
      }
      if (carrierFilter && String(t.carrier_id || '') !== String(carrierFilter)
        && !String(t.carrier_name || '').toLowerCase().includes(String(carrierFilter).toLowerCase())) {
        return false;
      }
      if (statusFilter) {
        const st = String(t.dispatch_status || t.trip_status || t.status || '').toUpperCase();
        if (st !== statusFilter.toUpperCase()) return false;
      }
      if (dateFilter) {
        const pDate = String(t.pickup_date || '').slice(0, 10);
        const dDate = String(t.deliver_date || '').slice(0, 10);
        if (pDate !== dateFilter && dDate !== dateFilter) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          t.tmsTriptId, t.id, t.order_id, t.customer_orderno, t.loadno,
          t.company, t.customer_name, t.driver_name, t.carrier_name,
          t.truck_number, t.trailer_number, cleanAddr(t.pickup_address), cleanAddr(t.delivery_address),
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, activeTab, driverFilter, carrierFilter, statusFilter, dateFilter, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);
  const selected = [...new Map(trips.filter(trip => selectedTrips.includes(profitabilityKey(trip))).map(trip => [profitabilityKey(trip), trip])).values()];
  const toggleTrip = trip => setSelectedTrips(current => current.includes(profitabilityKey(trip)) ? current.filter(key => key !== profitabilityKey(trip)) : [...current, profitabilityKey(trip)]);
  const tabCounts = {
    today: trips.filter(trip => isTodayTrip(trip)).length,
    attention: trips.filter(trip => dispatchAttentionReasons(trip).length > 0).length,
    handoffs: trips.filter(trip => trip.split_role || String(trip.status || '').toUpperCase() === 'SPLIT').length,
  };

  return (
    <div className="content-wrapper dispatch-profit-board" style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <div className="container-fluid py-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-3" style={{ gap: 12 }}>
          <div>
            <h2 className="mb-1" style={{ fontWeight: 700 }}>Dispatch Board (Trips)</h2>
            <div className="text-muted small">
              Showing dispatched & active trips only. {lastRefreshed ? `Live updated at ${lastRefreshed}` : ''}
            </div>
          </div>
          <div className="d-flex flex-wrap" style={{ gap: 8 }}>
            <Link to="/orderlist" className="btn btn-outline-secondary btn-sm">Open Order Board</Link>
            <Link to="/triplist" className="btn btn-outline-primary btn-sm">Manage Trips</Link>
            <Link to="/tripsmap" className="btn btn-outline-info btn-sm">Live Map</Link>
            <button type="button" className="btn btn-outline-success btn-sm" onClick={() => exportTripRows(filtered)} disabled={!filtered.length}>Export visible</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => loadTrips(false)} disabled={loading}>
              {loading ? 'Refreshing...' : 'Refresh Now'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <DispatchExceptionQueue rows={exceptions} />
        <DispatchNotificationQueue />

        <div className="row mb-3">
          {[
            { key: 'all', label: 'All Trips', count: summary.total || trips.length, color: '#1e3a8a' },
            { key: 'unassigned', label: 'Unassigned Trips', count: summary.unassigned, color: '#b45309' },
            { key: 'assigned', label: 'Assigned Trips', count: summary.assigned, color: '#166534' },
            { key: 'delayed', label: 'Delayed / Overdue', count: summary.delayed, color: '#b91c1c' },
            { key: 'today', label: "Today's pickups / deliveries", count: tabCounts.today, color: '#7c3aed' },
            { key: 'attention', label: 'Needs dispatcher attention', count: tabCounts.attention, color: '#c2410c' },
            { key: 'handoffs', label: 'A/B handoffs', count: tabCounts.handoffs, color: '#0369a1' },
          ].map((card) => (
            <div className="col-xl mb-2" key={card.key}>
              <div
                onClick={() => { setActiveTab(card.key); setPage(1); }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab(card.key)}
                style={{
                  background: activeTab === card.key ? '#eef2ff' : '#fff',
                  border: activeTab === card.key ? `2px solid ${card.color}` : '1px solid #e2e8f0',
                  borderRadius: 10,
                  padding: '12px 16px',
                  cursor: 'pointer',
                }}
              >
                <div className="small text-muted">{card.label}</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: card.color }}>{card.count}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="card mb-3 shadow-sm">
          <div className="card-body">
            <div className="row g-2">
              <div className="col-md-3 mb-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Search Trip ID, Order, Driver, Carrier, Truck..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
              </div>
              <div className="col-md-2 mb-2">
                <select className="form-control form-control-sm" value={driverFilter} onChange={(e) => { setDriverFilter(e.target.value); setPage(1); }}>
                  <option value="">All Drivers</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>{`${d.fname || ''} ${d.lname || ''}`.trim() || `Driver #${d.id}`}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2 mb-2">
                <select className="form-control form-control-sm" value={carrierFilter} onChange={(e) => { setCarrierFilter(e.target.value); setPage(1); }}>
                  <option value="">All Carriers</option>
                  {carriers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2 mb-2">
                <select className="form-control form-control-sm" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                  <option value="">All Statuses</option>
                  {['ACTIVE', 'DISPATCHED', 'ARRIVED_PICKUP', 'LOADED', 'IN_TRANSIT', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'CANCELLED'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2 mb-2">
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={dateFilter}
                  onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
                />
              </div>
              <div className="col-md-1 mb-2">
                <button
                  type="button"
                  className="btn btn-light btn-sm w-100"
                  onClick={() => { setSearch(''); setDriverFilter(''); setCarrierFilter(''); setStatusFilter(''); setDateFilter(''); setActiveTab('all'); setPage(1); }}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="thead-light">
                <tr>
                  <th><input type="checkbox" aria-label="Select all trips on this page" checked={pageRows.length > 0 && pageRows.every(trip => selectedTrips.includes(profitabilityKey(trip)))} disabled={!pageRows.length} onChange={event => {
                    const keys = pageRows.map(profitabilityKey);
                    setSelectedTrips(current => event.target.checked ? [...new Set([...current, ...keys])] : current.filter(key => !keys.includes(key)));
                  }} /> Trip / Order</th>
                  <th>Driver</th>
                  <th>Carrier & Truck</th>
                  <th>Pickup</th>
                  <th>Delivery</th>
                  <th>Status & Next Action</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && trips.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-4 text-muted">Loading dispatch trips...</td></tr>
                ) : pageRows.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-4 text-muted">No trips match your selected filters.</td></tr>
                ) : pageRows.map((row, idx) => {
                  const effStatus = row.dispatch_status || row.trip_status || row.status || 'ACTIVE';
                  const tone = statusTone(effStatus);
                  const orderTargetId = row.order_id || row.id;
                  const attention = dispatchAttentionReasons(row);
                  const nextAction = dispatchNextAction(row);
                  return (
                    <tr key={`${row.tmsTriptId || row.id}-${idx}`} className={attention.length ? 'dispatch-row-needs-attention' : undefined}>
                      <td>
                        <input type="checkbox" aria-label={`Select trip ${row.tmsTriptId || row.id}`} checked={selectedTrips.includes(profitabilityKey(row))} onChange={() => toggleTrip(row)} />{' '}
                        <div className="font-weight-bold">{row.tmsTriptId || `TRIP-${row.id}`}</div>
                        <div className="small text-muted">
                          {orderTargetId ? `Order #${orderTargetId}` : ''} {row.customer_orderno ? `· ${row.customer_orderno}` : ''}
                        </div>
                        <div className="small text-muted">{row.company || row.customer_name || ''}</div>
                      </td>
                      <td>
                        {row.driver_name ? (
                          <div>
                            <Link to={row.driver_record_id ? `/driveredit/${row.driver_record_id}` : '/drivers/listing'} className="font-weight-bold">
                              {row.driver_name}
                            </Link>
                            {row.driver_phone && <div className="small text-muted">{row.driver_phone}</div>}
                          </div>
                        ) : (
                          <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#92400e', padding: '4px 8px' }}>
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td>
                        <div>{row.carrier_name ? <strong>{row.carrier_name}</strong> : <span className="text-muted">Company Fleet / Not Assigned</span>}</div>
                        <div className="small text-muted">
                          Truck: {row.truck_number || '—'} {row.trailer_number ? `| Trailer: ${row.trailer_number}` : ''}
                        </div>
                      </td>
                      <td style={{ maxWidth: 230 }}>
                        <div className="small">{cleanAddr(row.pickup_address) || '—'}</div>
                        <div className="small text-muted">{row.pickup_date || ''}</div>
                      </td>
                      <td style={{ maxWidth: 230 }}>
                        <div className="small">{cleanAddr(row.delivery_address) || '—'}</div>
                        <div className="small text-muted">{row.deliver_date || ''}</div>
                      </td>
                      <td>
                        <span style={{ background: tone.bg, color: tone.fg, padding: '3px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                          {effStatus}
                        </span>
                        {row.is_delayed && (
                          <span className="ml-1" style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 6px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                            DELAYED
                          </span>
                        )}
                        {row.last_status_update && (
                          <div className="small text-muted mt-1">Updated: {String(row.last_status_update).slice(0, 16)}</div>
                        )}
                        {row.live_gps?.last_seen && (
                          <div className="small text-success">GPS: {row.live_gps.last_seen}</div>
                        )}
                        <Link to={nextAction.to} className={`dispatch-next-action is-${nextAction.tone}`}>{nextAction.label}<i className="fa fa-arrow-right" /></Link>
                        {!!attention.length && <div className="dispatch-attention-list">{attention.slice(0, 3).map(reason => <span key={reason}>{reason}</span>)}</div>}
                      </td>
                      <td>
                        <div className="d-flex flex-wrap" style={{ gap: 6 }}>
                          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setMapTrip(row)}>Map &amp; profitability</button>
                          {orderTargetId && (
                            <Link to={`/trips/assign/${encodeURIComponent(row.tmsTriptId || row.trip_row_id || orderTargetId)}`} className="btn btn-sm btn-outline-primary">
                              {row.driver_name || row.carrier_name ? 'Reassign' : 'Assign'}
                            </Link>
                          )}
                          {row.trip_row_id && (
                            <Link to={`/tripviewer/${encodeURIComponent(row.tmsTriptId || row.trip_row_id)}`} className="btn btn-sm btn-outline-secondary">
                              Trip Details
                            </Link>
                          )}
                          <Link to="/triplist" className="btn btn-sm btn-light">Manage</Link>
                          {row.trip_row_id && String(row.status || '').toUpperCase() !== 'SPLIT' && <Link to={`/trips/split/${encodeURIComponent(row.trip_row_id)}`} className="btn btn-sm btn-outline-warning"><i className="fa fa-code-fork" /> Split A/B</Link>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <div className="card-footer d-flex justify-content-between align-items-center">
              <span className="small text-muted">Showing {pageRows.length} of {filtered.length} trips</span>
              <div>
                <button type="button" className="btn btn-sm btn-outline-secondary mr-2" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
                <span className="small mx-2">Page {safePage} of {pageCount}</span>
                <button type="button" className="btn btn-sm btn-outline-secondary ml-2" disabled={safePage >= pageCount} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
              {selected.length > 0 && <div className="dispatch-selected-toolbar" role="status"><strong>{selected.length} trip{selected.length === 1 ? '' : 's'} selected</strong><span>Use the shared selection for profitability or export.</span><button type="button" className="btn btn-outline-success btn-sm" onClick={() => exportTripRows(selected, "ifm-selected-dispatch-trips.csv")}>Export selected</button><button type="button" className="btn btn-light btn-sm" onClick={() => setSelectedTrips([])}>Clear selection</button></div>}
            </div>
          )}
        </div>
      </div>
      <SelectedTripProfitability trips={selected} pageTrips={pageRows} drafts={profitabilityDrafts} hiddenCount={selected.filter(trip => !filtered.some(row => profitabilityKey(row) === profitabilityKey(trip))).length} onClear={() => setSelectedTrips([])} />
      {mapTrip && <TripMapDialog trip={mapTrip} trips={filtered} profitabilityDrafts={profitabilityDrafts} onEstimateChange={updateProfitabilityDraft} onSelect={setMapTrip} onClose={() => setMapTrip(null)} />}
    </div>
  );
};

export default DispatchBoard;
