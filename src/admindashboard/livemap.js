import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { BASE_URL } from '../config';
import './livemap.css';

const mapStyle = {
  width: '100%',
  height: 'min(72vh, 760px)',
  minHeight: '420px',
};

const MAP_STATE_KEY = 'ifm.live-map.state.v1';
const readMapState = () => {
  try {
    const value = JSON.parse(window.localStorage.getItem(MAP_STATE_KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
};

const normalizeEntry = (entry, type) => {
  if (!entry || [entry.latitude ?? entry.lat, entry.longitude ?? entry.lng ?? entry.lon]
    .some(value => value === null || value === undefined || typeof value === 'boolean'
      || (typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '')) return null;
  const latitude = Number(entry.latitude ?? entry.lat);
  const longitude = Number(entry.longitude ?? entry.lng ?? entry.lon);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 ||
    longitude < -180 || longitude > 180
  ) {
    return null;
  }

  const driverName = [entry.fname, entry.lname].filter(Boolean).join(' ');
  const id = entry.driver_id || entry.truck_id || entry.id;
  return {
    id,
    type,
    label: entry.label || entry.plateno || entry.name || driverName || `${type} ${id || ''}`.trim(),
    latitude,
    longitude,
    lastSeen: entry.last_seen || '',
    observedAt: entry.observed_at || entry.last_seen || '',
    sourceStatus: entry.source_status,
  };
};

const positionStatus = (item, now, error) => {
  const timestamp = Date.parse(item.lastSeen);
  const observed = Date.parse(item.observedAt);
  return !error && item.sourceStatus !== 'STALE' && Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= 120000 && Number.isFinite(observed) && observed <= now && now - observed <= 120000
    ? 'Recent' : 'Stale / unverified';
};

const TripMap = () => {
  const initialStateRef = useRef(null);
  if (!initialStateRef.current) initialStateRef.current = readMapState();
  const [fleet, setFleet] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [eldError, setEldError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [query, setQuery] = useState(initialStateRef.current.query || '');
  const [source, setSource] = useState(initialStateRef.current.source || 'all');
  const [recentOnly, setRecentOnly] = useState(Boolean(initialStateRef.current.recentOnly));
  const [selected, setSelected] = useState('');
  const [follow, setFollow] = useState(false);
  const [paused, setPaused] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState(initialStateRef.current.account || '');
  const [lastRefresh, setLastRefresh] = useState('');
  const [partial, setPartial] = useState(false);
  const [coverage, setCoverage] = useState({});
  const [projection, setProjection] = useState({});
  const [expanded, setExpanded] = useState(false);
  const [tileError, setTileError] = useState(false);
  const shellRef = useRef(null);
  const expandButtonRef = useRef(null);
  const tileLayerRef = useRef(null);
  const visible = fleet.filter(item => (!query || item.label.toLowerCase().includes(query.toLowerCase())) && (source === 'all' || item.type === source) && (!recentOnly || positionStatus(item, now, error) === 'Recent'));
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markerLayerRef = useRef(null);
  const [mapRevision, setMapRevision] = useState(0);
  const hasFittedFleetRef = useRef(false);
  const visibleRef = useRef([]);
  visibleRef.current = visible;
  const fitVisible = () => {
    const points = visibleRef.current.map(item => [item.latitude, item.longitude]);
    if (points.length && mapRef.current) mapRef.current.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 12 });
  };
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    try {
      const saved = readMapState();
      window.localStorage.setItem(MAP_STATE_KEY, JSON.stringify({ ...saved, query, source, recentOnly, account }));
    } catch { /* Storage is optional. */ }
  }, [query, source, recentOnly, account]);
  useEffect(() => { mapRef.current?.invalidateSize?.(); }, [expanded]);
  useEffect(() => {
    if (!expanded || !shellRef.current) return undefined;
    const shell = shellRef.current;
    const restoreFocus = document.activeElement;
    const background = [];
    let current = shell;
    while (current.parentElement) {
      const activeBranch = current;
      Array.from(current.parentElement.children).filter(node => node !== activeBranch).forEach(node => {
        background.push([node, node.getAttribute('inert')]); node.setAttribute('inert', '');
      });
      current = current.parentElement;
      if (current === document.body) break;
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    expandButtonRef.current?.focus();
    const keydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); setExpanded(false); return; }
      if (event.key !== 'Tab') return;
      const items = Array.from(shell.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]')).filter(node => node.getAttribute('aria-hidden') !== 'true');
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !shell.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !shell.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      background.forEach(([node, value]) => { if (value === null) node.removeAttribute('inert'); else node.setAttribute('inert', value); });
      document.body.style.overflow = overflow;
      if (restoreFocus?.isConnected) restoreFocus.focus();
    };
  }, [expanded]);

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return undefined;

    const leaflet = L;
    const savedView = initialStateRef.current.viewport;
    const initialView = Array.isArray(savedView?.center) && savedView.center.length === 2 ? savedView.center : [39.8283, -98.5795];
    const map = leaflet.map(mapElementRef.current, { scrollWheelZoom: true }).setView(initialView, Number(savedView?.zoom) || 4);
    const tiles = leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    tiles.on?.('tileerror', () => setTileError(true));
    tileLayerRef.current = tiles;

    mapRef.current = map;
    markerLayerRef.current = leaflet.layerGroup().addTo(map);
    map.on?.('zoomend', () => setMapRevision(value => value + 1));
    map.on?.('moveend', () => {
      const center = map.getCenter();
      try {
        window.localStorage.setItem(MAP_STATE_KEY, JSON.stringify({
          ...readMapState(),
          viewport: { center: [center.lat, center.lng], zoom: map.getZoom() },
        }));
      } catch { /* Storage is optional. */ }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let pending = false;
    let controller;

    const fetchFleet = async (showLoading = false) => {
      if (pending) return;
      pending = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      if (showLoading && active) setLoading(true);
      try {
        const response = await fetch(`${BASE_URL}api/liveFleetLocations${account ? `?account_id=${encodeURIComponent(account)}` : ''}`, {
          credentials: 'include', cache: 'no-store', signal: controller.signal,
        });
        if (active && [401, 403].includes(response.status)) { setFleet([]); setSelected(''); setEldError(''); setCoverage({}); setLastRefresh(''); }
        const data = await response.json();
        if (active && Array.isArray(data.authorized_accounts)) setAccounts(data.authorized_accounts);
        if (!response.ok) {
          throw new Error([401, 403].includes(response.status) ? (data.message || 'Authentication required. Please sign in again.') : `Fleet API returned ${response.status}`);
        }
        if (data.status !== 'success' || !Array.isArray(data.drivers) || !Array.isArray(data.trucks)) {
          if (active) setFleet([]);
          throw new Error('Invalid fleet location response');
        }
        if (account && String(data.account_id) !== account) {
          if (active) setFleet([]);
          throw new Error('Company response could not be verified');
        }
        if (!active) return;

        const drivers = (Array.isArray(data.drivers) ? data.drivers : [])
          .map((entry) => normalizeEntry(entry, 'driver'))
          .filter(Boolean);
        const trucks = (Array.isArray(data.trucks) ? data.trucks : [])
          .map((entry) => normalizeEntry(entry, 'truck'))
          .filter(Boolean);
        setFleet([...drivers, ...trucks]);
        setNow(Date.now());
        setLastRefresh(new Date().toISOString());
        setPartial(Boolean(data.partial));
        setCoverage(data.source_counts || {});
        setProjection(data.pagination || {});
        setEldError(data.eld_error || '');
        setError('');
      } catch (fetchError) {
        if (!active) return;
        console.error('Live fleet locations could not be fetched:', fetchError);
        if (active) setError(`Unable to load live locations. ${fetchError.message}`);
      } finally {
        window.clearTimeout(timeout);
        pending = false;
        if (showLoading && active) setLoading(false);
      }
    };

    if (!paused) fetchFleet(true);
    else setLoading(false);
    const onVisible = () => { if (!document.hidden && !paused) fetchFleet(); };
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(() => { if (!document.hidden && !paused) fetchFleet(); }, 20000);
    return () => {
      active = false;
      if (controller) controller.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [account, paused, refresh]);

  useEffect(() => {
    if (!mapRef.current || !markerLayerRef.current) return;

    const leaflet = L;
    const markerLayer = markerLayerRef.current;
    markerLayer.clearLayers();
    const bounds = [];

    const clusters = new Map();
    const zoom = mapRef.current.getZoom?.() ?? 12;
    const canProject = typeof mapRef.current.latLngToContainerPoint === 'function';
    const clusterAtZoom = zoom <= 10 && visible.length > 20 && canProject;
    visible.forEach(item => {
      let key = `${item.type}-${item.id}`;
      if (clusterAtZoom) {
        const pixel = mapRef.current.latLngToContainerPoint([item.latitude, item.longitude]);
        key = `${Math.floor(pixel.x / 56)}:${Math.floor(pixel.y / 56)}`;
      }
      if (!clusters.has(key)) clusters.set(key, []);
      clusters.get(key).push(item);
    });

    clusters.forEach((items) => {
      const item = items[0];
      const count = items.length;
      const position = count === 1
        ? [item.latitude, item.longitude]
        : [items.reduce((sum, row) => sum + row.latitude, 0) / count, items.reduce((sum, row) => sum + row.longitude, 0) / count];
      const marker = leaflet.circleMarker(position, {
        radius: count > 1 ? Math.min(18, 9 + count / 5) : (`${item.type}-${item.id}` === selected ? 13 : 9),
        color: '#ffffff',
        weight: 2,
        fillColor: count > 1 ? '#6b4fd3' : (item.type === 'truck' ? '#e58a16' : '#176b87'),
        fillOpacity: positionStatus(item, now, error) === 'Recent' ? 1 : 0.35,
      });

      const popup = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = count > 1 ? `${count} fleet positions` : item.label;
      popup.appendChild(title);

      const kind = document.createElement('div');
      kind.textContent = count > 1 ? 'Cluster: zoom in to inspect' : (item.type === 'truck' ? 'ELD truck' : 'Driver app');
      popup.appendChild(kind);

      const status = document.createElement('div');
      status.textContent = count > 1 ? `${items.filter(row => positionStatus(row, now, error) === 'Recent').length} recent` : `Position: ${positionStatus(item, now, error)}`;
      popup.appendChild(status);

      if (item.lastSeen) {
        const lastSeen = document.createElement('div');
        lastSeen.textContent = `Last update: ${item.lastSeen}`;
        popup.appendChild(lastSeen);
      }

      marker.bindPopup(popup).addTo(markerLayer);
      marker.on?.('click', () => {
        if (count > 1) mapRef.current.setView?.(position, Math.min(13, (mapRef.current.getZoom?.() ?? zoom) + 3));
        else setSelected(`${item.type}-${item.id}`);
      });
      if (`${item.type}-${item.id}` === selected && follow) mapRef.current.panTo?.(position);
      bounds.push(position);
    });

    if (bounds.length && !hasFittedFleetRef.current) {
      if (bounds.length === 1) {
        mapRef.current.setView(bounds[0], 12);
      } else {
        mapRef.current.fitBounds(leaflet.latLngBounds(bounds), { padding: [32, 32], maxZoom: 12 });
      }
      hasFittedFleetRef.current = true;
    }
  // Selection lives in the detail panel so it survives location refreshes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleet, now, error, query, source, recentOnly, selected, follow, mapRevision]);

  const driverCount = fleet.filter((item) => item.type === 'driver').length;
  const truckCount = fleet.filter((item) => item.type === 'truck').length;

  return (
    <main ref={shellRef} role={expanded ? 'dialog' : undefined} aria-modal={expanded ? 'true' : undefined} aria-labelledby="fleet-live-title" className={`content-wrapper p-3 fleet-live ${expanded ? 'fleet-live-expanded' : ''}`} style={{ minHeight: 500 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 id="fleet-live-title" className="mb-1">Live Fleet Map</h2>
          <span className="text-muted">Polls every 20 seconds. Driver app GPS and ELD positions are separate sources.</span>
        </div>
        <div className="d-flex gap-3" aria-live="polite">
          <span><strong>{truckCount}</strong> trucks</span>
          <span><strong>{driverCount}</strong> drivers</span>
        </div>
      </div>
      <div className="fleet-live-stats">
        <div><strong>{fleet.filter(item => positionStatus(item, now, error) === 'Recent').length}</strong><span>Recent positions</span></div>
        <div><strong>{fleet.filter(item => positionStatus(item, now, error) !== 'Recent').length}</strong><span>Stale / unverified</span></div>
        <div><strong>{visible.length}</strong><span>Visible on map</span></div>
        <div><strong>{paused ? 'Paused' : '20 sec'}</strong><span>Refresh interval</span></div>
      </div>
      <div className="fleet-live-controls">
        {accounts.length > 0 && <label>Company<select value={account} onChange={e => { setFleet([]); setSelected(''); setLastRefresh(''); hasFittedFleetRef.current = false; setAccount(e.target.value); }}><option value="">{accounts.length === 1 ? 'My company' : 'Choose company'}</option>{accounts.map(a => <option key={a.account_id} value={a.account_id}>{a.account_name}</option>)}</select></label>}
        <label>Search<input value={query} placeholder="Find driver or truck" onChange={e => setQuery(e.target.value)} /></label>
        <label>Source<select value={source} onChange={e => setSource(e.target.value)}><option value="all">All sources</option><option value="driver">Driver app GPS</option><option value="truck">ELD trucks</option></select></label>
        <label><input type="checkbox" checked={recentOnly} onChange={e => setRecentOnly(e.target.checked)} /> Recent only</label>
        <button className="btn btn-primary" disabled={loading || paused} onClick={() => setRefresh(v => v + 1)}>Refresh now</button>
        <button className="btn btn-outline-secondary" onClick={() => setPaused(v => !v)}>{paused ? 'Resume updates' : 'Pause updates'}</button>
        <button className="btn btn-outline-secondary" onClick={fitVisible} disabled={!visible.length}>Fit visible fleet</button>
        <button ref={expandButtonRef} className="btn btn-outline-secondary" onClick={() => setExpanded(v => !v)}>{expanded ? 'Exit expanded map' : 'Expand map'}</button>
      </div>
      <p className="text-muted">Last successful refresh: {lastRefresh || 'Waiting for response'}. Position freshness ages independently of refresh. Background polling pauses while this tab is hidden.</p>
      {partial && <div className="alert alert-warning">Partial coverage: this response is bounded to {projection.limit || 250} driver records. Reduce filters or paginate before treating the fleet count as complete.</div>}
      {Object.keys(coverage).length > 0 && <p className="text-muted" aria-label="Driver App source coverage">Driver App coverage: {Object.entries(coverage).map(([status, count]) => `${status.replaceAll('_', ' ')}: ${count}`).join(' · ')}. Examined {projection.examined ?? fleet.length} of {projection.limit ? `${projection.examined ?? 0}` : 'the bounded'} driver records using {projection.db_query_count ?? 'unknown'} bulk projection queries. Drivers without an eligible GPS observation are omitted from the map.</p>}

      {loading && <div className="alert alert-info">Loading live fleet locations...</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {eldError && <div className="alert alert-warning" role="alert">ELD locations unavailable: {eldError}</div>}
      {!loading && !error && fleet.length === 0 && (
        <div className="alert alert-warning" role="status">
          No driver or truck GPS locations are eligible for this company. Check Driver App source coverage and recording consent.
        </div>
      )}
      <div ref={mapElementRef} style={mapStyle} role="region" aria-label="Live truck and driver locations" />
      {tileError && <div role="status" className="alert alert-warning">Some base map tiles could not load. Use the fleet table for any available GPS positions. <button className="btn btn-sm btn-outline-dark" onClick={() => { setTileError(false); tileLayerRef.current?.redraw?.(); }}>Retry map tiles</button></div>}
      {selected && (() => { const item = fleet.find(row => `${row.type}-${row.id}` === selected); return item && <section className="fleet-live-detail" aria-label="Selected position"><strong>{item.label}</strong><span>{positionStatus(item, now, error)}</span><span>Observed: {item.observedAt || 'Unknown'}</span><span>Received: {item.lastSeen || 'Unknown'}</span><label><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} /> Follow selected position</label><button className="btn btn-sm btn-outline-secondary" onClick={() => setSelected('')}>Close details</button></section>; })()}
      <div className="d-flex gap-4 mt-2" aria-label="Map legend">
        <span><i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: '50%', background: '#e58a16', marginRight: 6 }} />Trucks</span>
        <span><i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: '50%', background: '#176b87', marginRight: 6 }} />Driver app GPS</span>
        <span>Faded markers: older than 2 minutes or unverified.</span>
      </div>
      <p className="text-muted mt-2">Drivers must start a consented Phone recorder session in Driver App and allow GPS.
        Mobile browsers may pause updates when closed or in the background. Times below are server receipt times.</p>
      {fleet.length > 0 && (
        <div className="table-responsive">
          <table className="table" aria-label="Fleet position updates">
            <thead><tr><th>Name</th><th>Source</th><th>Position</th><th>Last received (UTC)</th><th>GPS coordinates</th></tr></thead>
            <tbody>{visible.map(item => (
              <tr key={`${item.type}-${item.id}`}>
                <td><button className="btn btn-link p-0" onClick={() => { setSelected(`${item.type}-${item.id}`); mapRef.current.setView([item.latitude, item.longitude], 12); }}>{item.label}</button></td><td>{item.type === 'driver' ? 'Driver app GPS' : 'ELD truck'}</td>
                <td>{positionStatus(item, now, error)}</td><td>{item.lastSeen || 'Unknown'}</td>
                <td>{item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </main>
  );
};

export default TripMap;
