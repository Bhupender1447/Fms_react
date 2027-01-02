import React, { useEffect, useState } from 'react';
import DriverSpeedAnalysis from './DriverSpeedAnalysis';
import axios from 'axios';
import { BASE_URL } from '../../config';
const label = value => value.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const states = ['LIVE', 'STALE', 'STOPPED', 'BINDING_CHANGED', 'NO_DATA', 'UNAVAILABLE', 'WAITING_FOR_GPS'];
const verifiedSource = (source, driver) => source?.contract === 'driver-app-source.v1' && String(source.account_id) === String(driver.account_id) && String(source.driver_id) === String(driver.id) && states.includes(source.status) && source.engine_authenticated === false && source.hos_assessed === false && source.official_log === false;
const ageLabel = seconds => seconds < 60 ? `${seconds}s ago` : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : `${Math.floor(seconds / 3600)}h ago`;
const guidance = {
  LIVE: ['Connection healthy', 'Fresh phone observations are arriving for this driver.'],
  STALE: ['Check the phone connection', 'Ask the driver to keep Driver App open and check location permission and internet access. The last stored position is shown below.'],
  STOPPED: ['Recording stopped', 'The driver ended this recording. New GPS requires a new consented session in Phone recorder.'],
  BINDING_CHANGED: ['Assignment needs attention', 'The driver, vehicle or trip assignment changed. Confirm the assignment, then ask the driver to close the old recording and start a new one.'],
  NO_DATA: ['Ready to connect', 'No verified phone recording is available. Ask the driver to start Phone recorder for the correct company, vehicle and trip.'],
  WAITING_FOR_GPS: ['Waiting for a GPS fix', 'The recording is linked. Ask the driver to allow precise location and keep the app open until a fresh GPS observation arrives.'],
  UNAVAILABLE: ['Source unavailable', 'Refresh the connection. If the source remains unavailable, ask your administrator to check the Driver App service.'],
  LOADING: ['Checking connection', 'Retrieving the latest verified Driver App source.'],
};
export default function DriverAppSourcePanel({ driver, period, initialSource, onRefreshPeriod }) {
  const [request, setRequest] = useState(null), [reload, setReload] = useState(0), [clock, setClock] = useState(Date.now()), [refreshing, setRefreshing] = useState(false);
  const scope = `${driver.account_id}:${driver.id}:${period.from}:${period.to}`;
  useEffect(() => {
    const controller = new AbortController(); let active = true, inFlight = false;
    const load = async () => { if (inFlight || !active) return; inFlight = true; setRefreshing(true); try {
      const { data } = await axios.get(`${BASE_URL}api/driver-command/driver/${encodeURIComponent(driver.id)}/performance/app-source`, { params: { account_id: driver.account_id, from: period.from, to: period.to }, withCredentials: true, signal: controller.signal, timeout: 20000 });
      if (!active || controller.signal.aborted) return;
      const source = data?.source;
      if (data?.status !== 'success' || data.contract !== 'driver-app-source-envelope.v1' || String(data.account_id) !== String(driver.account_id) || String(data.driver_id) !== String(driver.id) || !verifiedSource(source, { account_id: driver.account_id, id: driver.id })) throw new Error('Driver App source could not be verified.');
      setRequest({ scope, source, error: '', checkedAt: Date.now() }); setClock(Date.now());
    } catch (error) { if (active && !controller.signal.aborted) setRequest({ scope, source: null, error: error.response?.status === 401 ? 'Sign in again to view live Driver App data.' : error.response?.data?.message || error.message }); }
    finally { inFlight = false; if (active && !controller.signal.aborted) setRefreshing(false); } };
    load(); const timer = window.setInterval(() => { setClock(Date.now()); if (document.visibilityState !== 'hidden') load(); }, 15000);
    const focus = () => { if (document.visibilityState !== 'hidden') load(); }; window.addEventListener('focus', focus); window.addEventListener('online', focus); document.addEventListener('visibilitychange', focus);
    return () => { active = false; controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', focus); window.removeEventListener('online', focus); document.removeEventListener('visibilitychange', focus); };
  }, [driver.account_id, driver.id, period.from, period.to, reload, scope]);
  const source = request?.scope === scope ? request.source : verifiedSource(initialSource, driver) ? initialSource : null;
  const point = source?.latest_position;
  const pointValid = point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180 && Number.isFinite(point.accuracy_m) && point.accuracy_m >= 0 && point.accuracy_m <= 50 && Number.isFinite(Date.parse(point.observed_at)) && Number.isFinite(Date.parse(point.received_at)) && Date.parse(point.observed_at) <= clock + 120000 && Date.parse(point.received_at) <= clock + 120000;
  const expires = pointValid ? Math.min(Date.parse(point.observed_at), Date.parse(point.received_at)) + 120000 : 0;
  const hasError = request?.scope === scope && request.error;
  const status = hasError ? 'UNAVAILABLE' : source?.status === 'LIVE' && (!pointValid || clock > expires) ? 'STALE' : source?.status || 'LOADING';
  const stats = verifiedSource(initialSource, driver) ? initialSource.period_metrics : null;
  const [heading, nextStep] = guidance[status] || guidance.UNAVAILABLE;
  const age = pointValid ? Math.max(0, Math.floor((clock - Date.parse(point.observed_at)) / 1000)) : null;
  return <section className="dcc-app-source" aria-label="Driver App live source" aria-busy={refreshing}>
    <div className="dcc-performance-heading"><div><p className="dcc-eyebrow">Connected Driver App</p><h3>Live GPS & declared duty</h3></div><span className={`dcc-app-source-status is-${status.toLowerCase()}`}>{label(status)}</span></div>
    <div className={`dcc-source-guidance is-${status.toLowerCase()}`}><strong>{heading}</strong><p>{nextStep}</p></div>
    <div className="dcc-source-refresh"><span>Phone GPS · Driver-declared duty</span><span>{refreshing ? 'Checking source…' : request?.scope === scope && request.checkedAt ? `Checked ${new Date(request.checkedAt).toLocaleTimeString()}` : 'Not checked yet'}</span></div>
    {hasError ? <p role="alert">{request.error}</p> : <>
      <p>{source?.message || 'Phone GPS observations and driver-declared duty arrive from the signed-in Driver App. Company, driver, vehicle and trip links are checked by the server.'}</p>
      <div className="dcc-performance-grid"><div><span>Vehicle</span><strong>{source?.vehicle_id || 'Unavailable'}</strong></div><div><span>Trip</span><strong>{source?.trip_key || 'Not linked'}</strong></div><div><span>Last GPS observation</span><strong className="dcc-app-source-time">{pointValid ? new Date(point.observed_at).toLocaleString() : 'Unavailable'}</strong></div><div><span>Position accuracy</span><strong>{pointValid ? `±${Math.round(point.accuracy_m)} m` : 'Unavailable'}</strong></div></div>
      {pointValid && <p className="dcc-source-age">Observation age: <strong>{ageLabel(age)}</strong> · GPS quality: {point.accuracy_m <= 15 ? 'High precision' : 'Usable precision'} · Upload delay: {Math.max(0, Math.round((Date.parse(point.received_at) - Date.parse(point.observed_at)) / 1000))}s</p>}
      {pointValid && ['LIVE', 'STALE', 'STOPPED'].includes(status) && <p><strong>Last reported position:</strong> {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)} · phone speed {!Number.isFinite(point.speed_kph) || point.speed_kph < 0 ? 'unavailable' : `${Math.round(point.speed_kph)} km/h`}. {status !== 'LIVE' && 'This is a stored observation, not a current live position.'}</p>}
      <DriverSpeedAnalysis point={pointValid ? point : null} status={status} analysis={verifiedSource(initialSource, driver) ? initialSource.speed_analysis : null} partial={initialSource?.truncated} />
      {source?.truncated && <p>Source range is partial. Select a shorter period for complete saved-capture retrieval.</p>}
      {stats && <div className="dcc-performance-categories">{[['Observed phone path', stats.observed_path_miles, 'mi'], ['Covered GPS capture', stats.covered_minutes, 'min'], ['Driver-declared driving in covered capture', stats.declared_driving_minutes, 'min'], ['GPS observations', stats.gps_samples, 'samples']].map(([name, value, unit]) => <div key={name}><span>{name}</span><strong>{value === null || value === undefined ? 'Unavailable' : `${Number(value).toLocaleString()} ${unit}`}</strong></div>)}</div>}
      <p>Live status refreshes every 15 seconds and expires after two minutes without fresh GPS. {onRefreshPeriod && <>Period totals: {period.from}–{period.to} (UTC). Use Refresh period totals to recompute historical capture totals.</>}</p>
      <p>{initialSource?.coverage || source?.coverage}</p><p>Phone observations do not verify engine data, odometer mileage, fuel use or HOS compliance. Driver-declared duty remains separate from verified ELD records and does not automatically change performance scores.</p>
    </>}
    <div className="dcc-profile-actions"><button type="button" className="iso-button iso-button--secondary" disabled={refreshing} onClick={() => setReload(value => value + 1)}>Refresh live source</button>{onRefreshPeriod && <button type="button" className="iso-button iso-button--secondary" onClick={onRefreshPeriod}>Refresh period totals</button>}</div>
    <details><summary>Connect this driver's app</summary><p>In Driver App, open Phone recorder, select the authorized company, assigned vehicle/trip, odometer unit and starting duty. Give location consent and choose Start phone recording. GPS capture then continues across Driver App pages while the app remains open. Stop GPS collection from the app header at any time.</p></details>
  </section>;
}
