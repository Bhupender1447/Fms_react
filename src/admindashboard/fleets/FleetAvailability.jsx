import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

const STATUS_BADGE = {
  FREE: 'badge bg-success',
  ON_TRIP: 'badge bg-warning text-dark',
  INACTIVE: 'badge bg-secondary',
};

export default function FleetAvailability() {
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ total: 0, free: 0, on_trip: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadAvailability = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get(`${BASE_URL}api/fleet/availability`, {
        withCredentials: true,
        params: { type, status, search: debouncedSearch, page, limit: 25 },
      });
      if (res.data?.status) {
        setItems(Array.isArray(res.data.items) ? res.data.items : []);
        setCounts(res.data.counts || { total: 0, free: 0, on_trip: 0 });
        setPagination(res.data.pagination || { page: 1, limit: 25, total: 0, total_pages: 1 });
      } else {
        setError(res.data?.message || 'Failed to load fleet availability.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load fleet availability.');
    } finally {
      setLoading(false);
    }
  }, [type, status, debouncedSearch, page]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const openHistory = async (item) => {
    setHistoryTarget(item);
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}api/fleet/availability/history`, {
        withCredentials: true,
        params: { asset_type: item.asset_type, asset_id: item.id, limit: 50 },
      });
      setHistoryRows(Array.isArray(res.data?.history) ? res.data.history : []);
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="content-wrapper p-3 p-md-4" style={{ minHeight: '80vh' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1">Fleet Availability &amp; Last Known Location</h1>
          <div className="text-muted small">Real-time status (FREE / ON_TRIP), current trip, and GPS/delivery location for Drivers, Trucks &amp; Trailers</div>
        </div>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadAvailability} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-12 col-md-4">
          <div className="card h-100"><div className="card-body">
            <div className="text-muted small">Total Assets</div>
            <div className="h4 mb-0 fw-bold">{counts.total}</div>
          </div></div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card h-100 border-success"><div className="card-body">
            <div className="text-muted small">Free (Available)</div>
            <div className="h4 mb-0 fw-bold text-success">{counts.free}</div>
          </div></div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card h-100 border-warning"><div className="card-body">
            <div className="text-muted small">On Trip (Busy)</div>
            <div className="h4 mb-0 fw-bold text-warning">{counts.on_trip}</div>
          </div></div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-body d-flex flex-wrap gap-2 align-items-center justify-content-between">
          <div className="btn-group btn-group-sm" role="group">
            {[['all', 'All'], ['driver', 'Drivers'], ['truck', 'Trucks'], ['trailer', 'Trailers']].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`btn ${type === k ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => { setType(k); setPage(1); }}
              >{lbl}</button>
            ))}
          </div>

          <div className="btn-group btn-group-sm" role="group">
            {[['ALL', 'All Status'], ['FREE', 'Free'], ['ON_TRIP', 'On Trip']].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`btn ${status === k ? 'btn-dark' : 'btn-outline-secondary'}`}
                onClick={() => { setStatus(k); setPage(1); }}
              >{lbl}</button>
            ))}
          </div>

          <input
            type="search"
            className="form-control form-control-sm"
            style={{ maxWidth: 280 }}
            placeholder="Search name, unit #, trip, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Type</th>
                <th>Asset / Unit</th>
                <th>Status</th>
                <th>Current Trip</th>
                <th>Last Known Location</th>
                <th>Became Free</th>
                <th>Last Assigned To</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center py-4 text-muted">Loading availability...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-4 text-muted">No matching drivers, trucks, or trailers found.</td></tr>
              ) : items.map((item) => (
                <tr key={`${item.asset_type}-${item.id}`}>
                  <td><span className="badge bg-light text-dark border">{item.asset_type}</span></td>
                  <td>
                    <div className="fw-semibold">{item.label}</div>
                    <div className="small text-muted">{item.unit_number}</div>
                  </td>
                  <td>
                    <span className={STATUS_BADGE[item.availability_status] || 'badge bg-secondary'}>
                      {item.availability_status}
                    </span>
                  </td>
                  <td>
                    {item.current_trip_id ? (
                      <div>
                        <div className="fw-semibold">{item.current_loadno ? `Load #${item.current_loadno}` : item.current_trip_id}</div>
                        <div className="small text-muted">{item.current_trip_id}</div>
                      </div>
                    ) : <span className="text-muted">—</span>}
                  </td>
                  <td>
                    <div>{item.last_known_location || <span className="text-muted">No location recorded</span>}</div>
                    {(item.last_known_lat !== null && item.last_known_lng !== null) && (
                      <div className="small text-muted">
                        {Number(item.last_known_lat).toFixed(5)}, {Number(item.last_known_lng).toFixed(5)}
                      </div>
                    )}
                    {item.last_location_at && <div className="small text-muted">{item.last_location_at}</div>}
                  </td>
                  <td className="small">{item.became_free_at || '—'}</td>
                  <td className="small">{item.last_assigned_to || '—'}</td>
                  <td>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openHistory(item)}>
                      Log
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination.total_pages > 1 && (
          <div className="card-footer d-flex justify-content-between align-items-center">
            <span className="small text-muted">Page {pagination.page} of {pagination.total_pages} ({pagination.total} records)</span>
            <div className="btn-group btn-group-sm">
              <button type="button" className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <button type="button" className="btn btn-outline-secondary" disabled={page >= pagination.total_pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {historyTarget && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }} onClick={() => setHistoryTarget(null)}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Availability History — {historyTarget.label}</h5>
                <button type="button" className="btn-close" onClick={() => setHistoryTarget(null)} />
              </div>
              <div className="modal-body">
                {historyLoading ? (
                  <div className="text-center py-3 text-muted">Loading history...</div>
                ) : historyRows.length === 0 ? (
                  <div className="text-center py-3 text-muted">No status transitions recorded yet.</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm table-bordered mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Time</th>
                          <th>Transition</th>
                          <th>Trip</th>
                          <th>Location</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyRows.map((h) => (
                          <tr key={h.id}>
                            <td className="small">{h.created_at}</td>
                            <td>
                              <span className="small text-muted">{h.previous_status || '—'} → </span>
                              <span className={STATUS_BADGE[h.new_status] || 'badge bg-secondary'}>{h.new_status}</span>
                            </td>
                            <td className="small">{h.counterpart_label || h.tms_trip_id || '—'}</td>
                            <td className="small">
                              {h.location_text || '—'}
                              {(h.lat !== null && h.lng !== null) ? ` (${Number(h.lat).toFixed(4)}, ${Number(h.lng).toFixed(4)})` : ''}
                            </td>
                            <td className="small">{h.reason || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setHistoryTarget(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
