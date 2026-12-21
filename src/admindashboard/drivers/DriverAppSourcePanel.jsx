import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
const label = value => value.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
export default function DriverAppSourcePanel({ driver, period, initialSource, onRefreshPeriod }) {
  const [request, setRequest] = useState(null), [reload, setReload] = useState(0), [clock, setClock] = useState(Date.now());
  const scope = `${driver.account_id}:${driver.id}:${period.from}:${period.to}`;
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    const load = async () => { try {
      const { data } = await axios.get(`${BASE_URL}api/driver-command/driver/${encodeURIComponent(driver.id)}/performance/app-source`, { params: { account_id: driver.account_id, from: period.from, to: period.to }, withCredentials: true, signal: controller.signal, timeout: 20000 });
      if (!active || controller.signal.aborted) return;
      const source = data?.source;
      if (data?.status !== 'success' || data.contract !== 'driver-app-source-envelope.v1' || String(data.account_id) !== String(driver.account_id) || String(data.driver_id) !== String(driver.id) || source?.contract !== 'driver-app-source.v1' || String(source.account_id) !== String(driver.account_id) || String(source.driver_id) !== String(driver.id) || source.engine_authenticated !== false || source.hos_assessed !== false || source.official_log !== false) throw new Error('Driver App source could not be verified.');
      setRequest({ scope, source, error: '' }); setClock(Date.now());
    } catch (error) { if (active && !controller.signal.aborted) setRequest({ scope, source: null, error: error.response?.status === 401 ? 'Sign in again to view live Driver App data.' : error.response?.data?.message || error.message }); } };
    load(); const timer = window.setInterval(() => { setClock(Date.now()); if (document.visibilityState !== 'hidden') load(); }, 15000);
    const focus = () => load(); window.addEventListener('focus', focus);
    return () => { active = false; controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [driver.account_id, driver.id, period.from, period.to, reload, scope]);
  const source = request?.scope === scope ? request.source : initialSource;
  const point = source?.latest_position;
  const pointValid = point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180 && Number.isFinite(point.accuracy_m) && point.accuracy_m >= 0 && point.accuracy_m <= 50 && Number.isFinite(Date.parse(point.observed_at)) && Number.isFinite(Date.parse(point.received_at));
  const expires = pointValid ? Math.min(Date.parse(point.observed_at), Date.parse(point.received_at)) + 120000 : 0;
  const status = source?.status === 'LIVE' && (!pointValid || clock > expires) ? 'STALE' : source?.status || 'LOADING';
  const stats = initialSource?.period_metrics;
  return <section className="dcc-app-source" aria-label="Driver App live source">
    <div className="dcc-performance-heading"><div><p className="dcc-eyebrow">Connected Driver App</p><h3>Live GPS & declared duty</h3></div><span className={`dcc-app-source-status is-${status.toLowerCase()}`}>{label(status)}</span></div>
    {request?.scope === scope && request.error ? <p role="alert">{request.error}</p> : <>
      <p>{source?.message || 'Phone GPS observations and driver-declared duty arrive from the signed-in Driver App. Company, driver, vehicle and trip links are checked by the server.'}</p>
      <div className="dcc-performance-grid"><div><span>Vehicle</span><strong>{source?.vehicle_id || 'Unavailable'}</strong></div><div><span>Trip</span><strong>{source?.trip_key || 'Not linked'}</strong></div><div><span>Last GPS observation</span><strong className="dcc-app-source-time">{pointValid ? new Date(point.observed_at).toLocaleString() : 'Unavailable'}</strong></div><div><span>Position accuracy</span><strong>{pointValid ? `±${Math.round(point.accuracy_m)} m` : 'Unavailable'}</strong></div></div>
      {pointValid && ['LIVE', 'STALE', 'STOPPED'].includes(status) && <p><strong>Last reported position:</strong> {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)} · phone speed {point.speed_kph === null ? 'unavailable' : `${Math.round(point.speed_kph)} km/h`}. {status !== 'LIVE' && 'This is a stored observation, not a current live position.'}</p>}
      {source?.truncated && <p>Source range is partial. Select a shorter period for complete saved-capture retrieval.</p>}
      {stats && <div className="dcc-performance-categories">{[['Observed phone path', stats.observed_path_miles, 'mi'], ['Covered GPS capture', stats.covered_minutes, 'min'], ['Driver-declared driving in covered capture', stats.declared_driving_minutes, 'min'], ['GPS observations', stats.gps_samples, 'samples']].map(([name, value, unit]) => <div key={name}><span>{name}</span><strong>{value === null || value === undefined ? 'Unavailable' : `${Number(value).toLocaleString()} ${unit}`}</strong></div>)}</div>}
      <p>Period totals: {period.from}–{period.to} (UTC). Live status refreshes every 15 seconds and expires after two minutes without fresh GPS. Use Refresh period totals to recompute historical capture totals.</p>
      <p>{initialSource?.coverage || source?.coverage}</p><p>Phone observations do not verify engine data, odometer mileage, fuel use or HOS compliance. Driver-declared duty remains separate from verified ELD records and does not automatically change performance scores.</p>
    </>}
    <div className="dcc-profile-actions"><button type="button" className="iso-button iso-button--secondary" onClick={() => setReload(value => value + 1)}>Refresh live source</button><button type="button" className="iso-button iso-button--secondary" onClick={onRefreshPeriod}>Refresh period totals</button></div>
    <details><summary>Connect this driver's app</summary><p>In Driver App, open Phone recorder, select the authorized company, assigned vehicle/trip, odometer unit and starting duty. Give location consent and choose Start phone recording. GPS capture then continues across Driver App pages while the app remains open. Stop GPS collection from the app header at any time.</p></details>
  </section>;
}
