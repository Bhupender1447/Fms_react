import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BASE_URL } from '../../config';

export default function DriverListing() {
  const [drivers, setDrivers] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${BASE_URL}api/hos/fleet-roster`, { credentials: 'include' });
      const result = await response.json();
      if (!response.ok || result.status !== 'success' || !Array.isArray(result.drivers)) {
        throw new Error(result.message || 'Could not load authorized drivers.');
      }
      setDrivers(result.drivers);
    } catch (loadError) {
      setError(loadError.message || 'Could not load authorized drivers.');
      setDrivers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDrivers(); }, [loadDrivers]);

  const filteredDrivers = useMemo(() => drivers.filter(driver =>
    `${driver.name || ''} ${driver.driver_id || driver.id}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [drivers, search]);

  return <main className="content-wrapper p-3 p-md-4" style={{ minHeight: 600 }}>
    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
      <div>
        <h2 className="mb-1">Driver Listing</h2>
        <p className="text-muted mb-0">Open each driver's account-scoped ELD and HOS source workspace.</p>
      </div>
      <button className="btn btn-outline-primary" onClick={loadDrivers} disabled={loading}>
        <i className="fa fa-refresh me-1" aria-hidden="true" /> {loading ? 'Refreshing…' : 'Refresh drivers'}
      </button>
    </div>

    <div className="alert alert-warning" role="note">
      HOS assessment: <strong>Not assessed.</strong> Driver logbooks show verified provider-source records and explicit coverage gaps. They do not calculate legal compliance or authorize dispatch.
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}

    <section className="card shadow-sm">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <strong>Drivers <span className="text-muted fw-normal">({filteredDrivers.length})</span></strong>
        <input className="form-control" style={{ maxWidth: 340 }} type="search" value={search}
          onChange={event => setSearch(event.target.value)} placeholder="Search driver name or ID" aria-label="Search drivers" />
      </div>
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light"><tr><th>Driver</th><th>Driver ID</th><th>Login</th><th>ELD / HOS</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan="4" className="text-center py-4" role="status">Loading drivers…</td></tr>}
            {!loading && filteredDrivers.length === 0 && <tr><td colSpan="4" className="text-center text-muted py-4">No authorized drivers found.</td></tr>}
            {!loading && filteredDrivers.map(driver => {
              const driverId = String(driver.driver_id || driver.id);
              return <tr key={driverId}>
                <td className="fw-semibold">{driver.name || 'Unnamed driver'}</td>
                <td>{driverId}</td>
                <td>{driver.login_user_id ? `User ${driver.login_user_id}` : 'Not linked'}</td>
                <td><Link className="btn btn-sm btn-outline-primary" to={`/drivers/hos/${encodeURIComponent(driverId)}`}>Open ELD logbook</Link></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  </main>;
}
