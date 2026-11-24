import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { FiAlertTriangle, FiBattery, FiCheck, FiCpu, FiMapPin, FiNavigation, FiPause, FiPlay, FiRadio, FiWifi, FiWifiOff } from 'react-icons/fi';
import { BASE_URL } from '../../config';
import '../trips/trip-workflow.css';

const duties = [
  ['ON_DUTY', 'On duty, not driving'],
  ['DRIVING', 'Driving'],
  ['SLEEPER_BERTH', 'Sleeper berth'],
  ['OFF_DUTY', 'Off duty'],
];
const queueKey = userId => `ifm.native-eld.queue:${userId}`;
const deviceKey = userId => `ifm.native-eld.device:${userId}`;

function identity() {
  try { return JSON.parse(localStorage.getItem('logindetail') || '{}'); } catch { return {}; }
}

function secureUuid() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  if (!window.crypto?.getRandomValues) throw new Error('Secure browser randomness is unavailable.');
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function stableDeviceId(userId) {
  const existing = localStorage.getItem(deviceKey(userId));
  if (existing) return existing;
  const value = secureUuid();
  localStorage.setItem(deviceKey(userId), value);
  return value;
}

function queueFor(userId) {
  try {
    const value = JSON.parse(localStorage.getItem(queueKey(userId)) || '[]');
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function utcDateTime(value = new Date()) {
  return value.toISOString();
}

export default function NativeDriverRecorder() {
  const user = identity();
  const userId = String(user.id || '');
  const deviceId = useRef(userId ? stableDeviceId(userId) : '');
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  const [session, setSession] = useState(null);
  const [vehicle, setVehicle] = useState('');
  const [trip, setTrip] = useState('');
  const [odometer, setOdometer] = useState('');
  const [duty, setDuty] = useState('ON_DUTY');
  const [consent, setConsent] = useState(false);
  const [position, setPosition] = useState(null);
  const [battery, setBattery] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [queued, setQueued] = useState(() => queueFor(userId).length);
  const sequence = useRef(0);
  const positionRef = useRef(null);
  const flushGate = useRef(false);
  const activeRef = useRef(null);
  activeRef.current = session;

  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${BASE_URL}api/eld/accounts`, { withCredentials: true, signal: controller.signal })
      .then(({ data: reply }) => {
        if (reply.status !== 'success' || !Array.isArray(reply.accounts)) throw new Error('Authorized company accounts are unavailable.');
        setAccounts(reply.accounts);
        if (reply.accounts.length === 1) setAccount(String(reply.accounts[0].account_id));
      })
      .catch(failure => setError(failure.response?.data?.message || failure.message));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!account) return undefined;
    const controller = new AbortController();
    axios.get(`${BASE_URL}api/driver/eld/device`, {
      params: { account_id: account }, withCredentials: true, signal: controller.signal,
    }).then(({ data: reply }) => {
      if (reply.status !== true) throw new Error(reply.message || 'Native recorder session is unavailable.');
      setSession(reply.session);
      sequence.current = reply.session?.last_sequence || 0;
    }).catch(failure => setError(failure.response?.data?.message || failure.message));
    return () => controller.abort();
  }, [account]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!navigator.getBattery) return undefined;
    let batteryManager;
    const update = () => setBattery({ level: Math.round(batteryManager.level * 100), charging: batteryManager.charging });
    navigator.getBattery().then(value => {
      batteryManager = value;
      update();
      value.addEventListener('levelchange', update);
      value.addEventListener('chargingchange', update);
    }).catch(() => {});
    return () => {
      batteryManager?.removeEventListener('levelchange', update);
      batteryManager?.removeEventListener('chargingchange', update);
    };
  }, []);

  useEffect(() => {
    if (!session || !navigator.geolocation) return undefined;
    let alive = true;
    const watch = navigator.geolocation.watchPosition(
      result => {
        if (!alive) return;
        const point = {
          latitude: result.coords.latitude,
          longitude: result.coords.longitude,
          accuracy_m: result.coords.accuracy,
          altitude_m: Number.isFinite(result.coords.altitude) ? result.coords.altitude : null,
          altitude_accuracy_m: Number.isFinite(result.coords.altitudeAccuracy) ? result.coords.altitudeAccuracy : null,
          speed_kph: Number.isFinite(result.coords.speed) ? Math.max(0, result.coords.speed * 3.6) : null,
          heading_degrees: Number.isFinite(result.coords.heading) ? result.coords.heading : null,
          observed_at: new Date(result.timestamp).toISOString(),
        };
        positionRef.current = point;
        setPosition(point);
      },
      failure => { if (alive) setError(failure.code === 1 ? 'Allow location access for this site to collect phone GPS evidence.' : failure.message); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => { alive = false; navigator.geolocation.clearWatch(watch); };
  }, [session]);

  const storeQueue = useCallback(next => {
    localStorage.setItem(queueKey(userId), JSON.stringify(next));
    setQueued(next.length);
  }, [userId]);

  const event = useCallback((type, data) => {
    const value = {
      event_ref: secureUuid(),
      sequence: ++sequence.current,
      event_type: type,
      occurred_at: utcDateTime(),
      data,
    };
    storeQueue([...queueFor(userId), { session_ref: activeRef.current?.session_ref, event: value }]);
  }, [storeQueue, userId]);

  const flush = useCallback(async () => {
    const current = activeRef.current;
    if (!current || flushGate.current || !navigator.onLine) return;
    const all = queueFor(userId);
    const records = all.filter(item => item.session_ref === current.session_ref);
    if (!records.length) return;
    flushGate.current = true;
    setSyncing(true);
    try {
      const events = records.slice(0, 100).map(item => item.event);
      const { data: reply } = await axios.post(
        `${BASE_URL}api/driver/eld/device/${encodeURIComponent(current.session_ref)}/events`,
        { device_id: deviceId.current, events },
        { withCredentials: true },
      );
      if (reply.status !== true || !Array.isArray(reply.accepted) || reply.accepted.length !== events.length) {
        throw new Error(reply.message || 'Phone events were not confirmed by the server.');
      }
      const references = new Set(reply.accepted.map(item => item.event_ref));
      storeQueue(queueFor(userId).filter(item => item.session_ref !== current.session_ref || !references.has(item.event.event_ref)));
      sequence.current = reply.last_sequence;
      setNotice(`Synced ${events.length} phone capture event${events.length === 1 ? '' : 's'}.`);
      setError('');
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    } finally {
      flushGate.current = false;
      setSyncing(false);
    }
  }, [storeQueue, userId]);

  useEffect(() => {
    if (!session) return undefined;
    const timer = window.setInterval(() => {
      const point = positionRef.current;
      if (!point) return;
      event('PHONE_TELEMETRY', {
        ...point,
        online: navigator.onLine,
        battery_level: battery?.level ?? null,
        battery_charging: battery?.charging ?? null,
        device_authenticated: false,
        engine_authenticated: false,
        source: 'PHONE_GPS',
      });
      flush();
    }, 30000);
    if (navigator.onLine) flush();
    return () => window.clearInterval(timer);
  }, [session, battery, event, flush]);

  useEffect(() => {
    if (!session || !online) return undefined;
    const timer = window.setInterval(flush, 5000);
    return () => window.clearInterval(timer);
  }, [flush, online, session]);

  const start = async submitEvent => {
    submitEvent.preventDefault();
    if (!consent || !navigator.geolocation || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data: reply } = await axios.post(`${BASE_URL}api/driver/eld/device/start`, {
        account_id: account,
        device_id: deviceId.current,
        vehicle_id: vehicle,
        trip_key: trip,
        initial_duty: duty,
        initial_odometer: Number(odometer),
        location_consent: true,
        user_agent: navigator.userAgent,
        platform: navigator.userAgentData?.platform || navigator.platform || '',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }, { withCredentials: true });
      if (reply.status !== true || !reply.session) throw new Error(reply.message || 'Phone recorder could not start.');
      setSession(reply.session);
      sequence.current = reply.session.last_sequence;
      setNotice('Phone recorder started. Waiting for the first precise GPS position.');
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    } finally { setBusy(false); }
  };

  const changeDuty = async value => {
    setDuty(value);
    if (!session) return;
    event('DUTY_CHANGE', { status: value, source: 'DRIVER_DECLARATION', hardware_verified: false });
    await flush();
  };

  const stop = async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      await flush();
      const { data: reply } = await axios.post(
        `${BASE_URL}api/driver/eld/device/${encodeURIComponent(session.session_ref)}/stop`,
        {},
        { withCredentials: true },
      );
      if (reply.status !== true) throw new Error(reply.message || 'Phone recorder could not stop.');
      setSession(null);
      setNotice('Phone recording stopped. Captured evidence remains available to the account workspace.');
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message);
    } finally { setBusy(false); }
  };

  return <main id="driver-main" className="content-wrapper driver-dashboard">
    <div className="trip-workflow">
      <header className="workflow-top"><div><p>PHONE / NATIVE SOURCE PILOT</p><h1>Isovia device recorder</h1><p>Use this phone as a consented GPS and driver-input source.</p></div>
        <span className={`driver-device-status${online ? '' : ' is-offline'}`}>{online ? <FiWifi /> : <FiWifiOff />}{online ? 'Online' : 'Offline queue'}</span>
      </header>
      <div className="workflow-alert is-error" role="note"><FiAlertTriangle /> This is pilot telemetry, not an official or certified ELD log. Phone GPS cannot prove engine-on time, ECM data, authenticated odometer, malfunction status, roadside certification, or legal HOS compliance.</div>
      {error && <div className="workflow-alert is-error" role="alert">{error}</div>}
      {notice && <div className="workflow-alert" role="status">{notice}</div>}

      <section className="workflow-card"><h2>Phone capabilities</h2><div className="workflow-eld-clocks">
        <article><FiMapPin /><span>GPS</span><strong>{position ? `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}` : 'Awaiting permission'}</strong></article>
        <article><FiNavigation /><span>GPS speed</span><strong>{position?.speed_kph == null ? 'Unavailable' : `${Math.round(position.speed_kph)} km/h`}</strong></article>
        <article><FiBattery /><span>Battery</span><strong>{battery ? `${battery.level}%${battery.charging ? ' charging' : ''}` : 'Browser restricted'}</strong></article>
        <article><FiRadio /><span>Pending sync</span><strong>{queued}</strong></article>
      </div><p>Position accuracy, altitude, heading, online state, browser/device description and time zone are collected only during an active session with consent.</p></section>

      {!session ? <form className="workflow-card workflow-form" onSubmit={start}>
        <h2>Pair this phone to a company vehicle</h2>
        <label>Company account<select required value={account} onChange={event => setAccount(event.target.value)}><option value="">Choose company</option>{accounts.map(value => <option key={value.account_id} value={value.account_id}>{value.account_name}</option>)}</select></label>
        <label>Vehicle / unit ID<input required maxLength={80} value={vehicle} onChange={event => setVehicle(event.target.value)} placeholder="Truck 104" /></label>
        <label>Trip reference<input maxLength={120} value={trip} onChange={event => setTrip(event.target.value)} placeholder="Optional active trip" /></label>
        <label>Starting odometer (driver-verified)<input required type="number" min="0" step="0.1" value={odometer} onChange={event => setOdometer(event.target.value)} /></label>
        <label>Starting duty state<select required value={duty} onChange={event => setDuty(event.target.value)}>{duties.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="workflow-checkbox workflow-span"><input required type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />I consent to collecting and encrypting this phone's precise location and device status for this active company recording session.</label>
        <button className="driver-button driver-button-primary" disabled={busy || !account || !consent || !odometer}><FiPlay /> {busy ? 'Starting…' : 'Start phone recording'}</button>
      </form> : <section className="workflow-card">
        <h2><FiCpu /> Recording active</h2>
        <dl className="workflow-facts">
          {[['Vehicle', session.vehicle_id], ['Trip', session.trip_key || 'Not linked'], ['Session', session.session_ref.slice(0, 8)], ['Last sequence', session.last_sequence], ['GPS', position ? `±${Math.round(position.accuracy_m)} m` : 'Waiting'], ['Source status', 'PHONE GPS · UNAUTHENTICATED']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="workflow-actions"><button className="driver-button driver-button-light" disabled={syncing || !position} onClick={() => { event('PHONE_TELEMETRY', { ...position, online: navigator.onLine, source: 'PHONE_GPS', battery_level: battery?.level ?? null, battery_charging: battery?.charging ?? null, device_authenticated: false, engine_authenticated: false }); flush(); }}><FiRadio />{syncing ? 'Syncing…' : 'Capture and sync now'}</button>
          <button className="driver-button driver-button-light" onClick={stop} disabled={busy}><FiPause /> Stop recording</button></div>
        <div className="workflow-actions">{duties.map(([value, label]) => <button type="button" key={value} className={`driver-button driver-button-${duty === value ? 'primary' : 'light'}`} onClick={() => changeDuty(value)} disabled={busy || duty === value}>{duty === value && <FiCheck />}{label}</button>)}</div>
      </section>}

      <section className="workflow-card"><h2>For a production native ELD</h2><p>Engine-connected hardware must authenticate vehicle power, VIN, ECM speed, odometer and engine hours. A qualified integration must also provide tamper evidence, device identity, malfunction monitoring, compliant transfer/certification, data retention, and jurisdiction-specific review. This phone mode preserves those boundaries while establishing the driver and GPS source pipeline.</p></section>
    </div>
  </main>;
}
