import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { readEncryptedQueue, writeEncryptedQueue } from './recorderSecureStorage';

export const DriverRecorderContext = createContext(null);
export const RECORDER_CONTRACT = 'ifm-driver-app.v1';
const pausedKey = id => `ifm.native-eld.paused:${id}`;
const accountKey = id => `ifm.native-eld.account:${id}`;
export function recorderIdentity() { try { return JSON.parse(localStorage.getItem('logindetail') || '{}'); } catch { return {}; } }
export function recorderUuid() { if (window.crypto?.randomUUID) return window.crypto.randomUUID(); if (!window.crypto?.getRandomValues) throw new Error('Secure device identity is unavailable.'); const b = window.crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map(v => v.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; }
const memoryQueues = new Map();
export function validateRecorderQueue(rows) {
  if(!Array.isArray(rows))throw new Error('invalid queue row');
  const seen=new Set();
  rows.forEach(row=>{
    const event=row?.event;
    if(!row||!(/^[a-f0-9]{32}$/i.test(row.session_ref||''))||!event||!(/^[0-9a-f-]{36}$/i.test(event.event_ref||''))||!Number.isSafeInteger(event.sequence)||event.sequence<1||typeof event.event_type!=='string'||typeof event.occurred_at!=='string'||!event.data||seen.has(event.event_ref))throw new Error('invalid queue row');
    seen.add(event.event_ref);
  });
  return rows;
}
export function readRecorderQueue(id) {
  if(process.env.NODE_ENV==='test'&&(!window.indexedDB||!window.crypto?.subtle))return [...(memoryQueues.get(String(id))||[])];
  return readEncryptedQueue(id);
}
async function writeRecorderQueue(id,rows){
  validateRecorderQueue(rows);
  if(process.env.NODE_ENV==='test'&&(!window.indexedDB||!window.crypto?.subtle)){memoryQueues.set(String(id),JSON.parse(JSON.stringify(rows)));return;}
  await writeEncryptedQueue(id,rows);
}
const validSession = (session, account) => session && String(session.account_id) === String(account) && /^[a-f0-9]{32}$/.test(session.session_ref) && Number.isSafeInteger(session.last_sequence) && session.last_sequence >= 0;
async function protectedPost(url, body, config = {}) {
  const { data: csrf } = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true, timeout: 15000 });
  if (csrf?.status !== 'success' || !/^[a-f0-9]{64}$/i.test(csrf.token || '')) throw new Error('A valid recorder request token is unavailable.');
  return axios.post(url, body, { ...config, withCredentials: true, headers: { ...(config.headers || {}), 'X-IFM-CSRF': csrf.token } });
}

export function useDriverRecorderRuntime(userId) {
  const [accounts, setAccounts] = useState([]), [account, setAccountState] = useState(''), [context, setContext] = useState(null), [session, setSession] = useState(null);
  const [duty, setDuty] = useState('ON_DUTY'), [position, setPosition] = useState(null), [battery, setBattery] = useState(null), [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false), [syncing, setSyncing] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [queued, setQueued] = useState(0);
  const [paused, setPaused] = useState(false), [pendingStop, setPendingStop] = useState(false), [ownsCapture, setOwnsCapture] = useState(false);
  const current = useRef(null), alive = useRef(true), flushGate = useRef(false), startGate = useRef(false), stopGate = useRef(false), pointRef = useRef(null), batteryRef = useRef(null), lastCapture = useRef(0);
  const device = useRef(''); current.current = { session, paused, ownsCapture }; batteryRef.current = battery;
  const sessionReference = session?.session_ref;
  const updateQueueCount = useCallback(async () => { try { const rows = await readRecorderQueue(userId); if (alive.current) setQueued(rows.length); return rows; } catch (failure) { if (alive.current) setError(failure.message); return null; } }, [userId]);
  const writeQueue = useCallback(async rows => { await writeRecorderQueue(userId, rows); if (alive.current) setQueued(rows.length); }, [userId]);
  const lock = useCallback(callback => {
    if (!navigator.locks?.request) return Promise.reject(new Error('This browser cannot safely coordinate recorder uploads. Use a browser with recording support.'));
    return navigator.locks.request(`ifm-driver-recorder-queue:${userId}`, callback);
  }, [userId]);
  useEffect(() => { alive.current = true; updateQueueCount(); const key = `ifm.native-eld.device:${userId}`; try { device.current = localStorage.getItem(key) || recorderUuid(); localStorage.setItem(key, device.current); } catch (failure) { setError(failure.message); } return () => { alive.current = false; }; }, [userId, updateQueueCount]);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${BASE_URL}api/eld/accounts`, { withCredentials: true, signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return; if (data?.status !== 'success' || !Array.isArray(data.accounts)) throw new Error('Authorized company accounts are unavailable.');
      setAccounts(data.accounts); const stored = localStorage.getItem(accountKey(userId)); if (data.accounts.some(a => String(a.account_id) === stored)) setAccountState(stored); else if (data.accounts.length === 1) setAccountState(String(data.accounts[0].account_id));
    }).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message); });
    return () => controller.abort();
  }, [userId]);
  useEffect(() => {
    if (!account) return undefined; const controller = new AbortController(); setContext(null); setSession(null); setPosition(null); pointRef.current = null;
    Promise.all([axios.get(`${BASE_URL}api/driver/eld/device/context`, { params: { account_id: account }, withCredentials: true, signal: controller.signal }), axios.get(`${BASE_URL}api/driver/eld/device`, { params: { account_id: account, device_id: device.current }, withCredentials: true, signal: controller.signal })]).then(([options, active]) => {
      if (controller.signal.aborted) return; const data = options.data, reply = active.data;
      if (data?.status !== true || data.contract !== RECORDER_CONTRACT || String(data.account_id) !== account || !Array.isArray(data.trucks) || !Array.isArray(data.trips) || reply?.status !== true || (reply.session && !validSession(reply.session, account))) throw new Error('Driver, company and vehicle context could not be verified.');
      setContext(data); localStorage.setItem(accountKey(userId), account); setSession(reply.session); setDuty(reply.session?.last_duty || reply.session?.initial_duty || 'ON_DUTY');
      const wasPaused = reply.session && localStorage.getItem(pausedKey(userId)) === reply.session.session_ref; setPaused(Boolean(wasPaused)); setPendingStop(Boolean(wasPaused)); setError('');
    }).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message); });
    return () => controller.abort();
  }, [account, userId]);
  useEffect(() => { const update = () => setOnline(navigator.onLine); const queueChanged = event => { if (String(event.detail?.id) === String(userId)) updateQueueCount(); }; window.addEventListener('online', update); window.addEventListener('offline', update); window.addEventListener('ifm-recorder-queue-changed', queueChanged); const storage = event => { if (event.key === pausedKey(userId) && current.current?.session) { const stopped = localStorage.getItem(pausedKey(userId)) === current.current.session.session_ref; setPaused(stopped); setPendingStop(stopped); } }; window.addEventListener('storage', storage); return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); window.removeEventListener('ifm-recorder-queue-changed', queueChanged); window.removeEventListener('storage', storage); }; }, [userId, updateQueueCount]);
  useEffect(() => { if (!navigator.getBattery) return undefined; let manager, active = true; const update = () => { if (active && manager) setBattery({ level: Math.round(manager.level * 100), charging: manager.charging }); }; navigator.getBattery().then(value => { if (!active) return; manager = value; update(); manager.addEventListener('levelchange', update); manager.addEventListener('chargingchange', update); }).catch(() => {}); return () => { active = false; manager?.removeEventListener('levelchange', update); manager?.removeEventListener('chargingchange', update); }; }, []);
  useEffect(() => {
    if (!session?.performance_linked || !session?.device_matches || paused) { setOwnsCapture(false); return undefined; }
    let release, active = true;
    if (!navigator.locks?.request) { setError('This browser cannot safely coordinate recorder tabs. Recording is paused.'); return undefined; }
    navigator.locks.request(`ifm-driver-recorder-owner:${userId}`, { ifAvailable: true }, async owner => { if (!active) return; if (!owner) { setNotice('Another Driver App tab is recording. This tab stays read-only.'); setOwnsCapture(false); return; } setOwnsCapture(true); await new Promise(resolve => { release = resolve; if (!active) resolve(); }); }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; setOwnsCapture(false); release?.(); };
  }, [session?.session_ref, session?.performance_linked, session?.device_matches, paused, userId]);
  const flush = useCallback(async () => {
    if (!current.current?.session || flushGate.current || stopGate.current || !navigator.onLine) return false;
    flushGate.current = true; if (alive.current) setSyncing(true);
    try { return await lock(async () => {
      const active = current.current?.session; if (!active) return false; const rows = await readRecorderQueue(userId); const events = rows.filter(row => row.session_ref === active.session_ref).sort((a, b) => a.event.sequence - b.event.sequence).slice(0, 100).map(row => row.event); if (!events.length) return true;
      const { data } = await protectedPost(`${BASE_URL}api/driver/eld/device/${encodeURIComponent(active.session_ref)}/events`, { device_id: device.current, events }, { timeout: 20000 });
      if (data?.status !== true || data.source_contract !== RECORDER_CONTRACT || !Array.isArray(data.accepted) || data.accepted.length !== events.length || !Number.isSafeInteger(data.last_sequence) || data.last_sequence < events[events.length - 1].sequence || data.accepted.some((row, index) => row.event_ref !== events[index].event_ref || row.sequence !== events[index].sequence)) throw new Error('The server did not confirm this exact upload batch. Pending records were retained.');
      const refs = new Set(data.accepted.map(row => row.event_ref)); await writeQueue((await readRecorderQueue(userId)).filter(row => row.session_ref !== active.session_ref || !refs.has(row.event.event_ref)));
      if (alive.current) { setSession(value => value?.session_ref === active.session_ref ? { ...value, last_sequence: Math.max(value.last_sequence, data.last_sequence) } : value); setNotice(`Driver App connected: ${events.length} capture event${events.length === 1 ? '' : 's'} confirmed.`); setError(''); } return true;
    }); } catch (failure) { if (alive.current) { setError(failure.response?.data?.message || failure.message); if ([401, 403, 409].includes(failure.response?.status)) { setPaused(true); const ref = current.current?.session?.session_ref; if (ref) localStorage.setItem(pausedKey(userId), ref); } } return false; }
    finally { flushGate.current = false; if (alive.current) setSyncing(false); }
  }, [lock, userId, writeQueue]);
  const append = useCallback(async (type, data) => {
    try { return await lock(async () => { const state = current.current; if (!state?.session?.performance_linked || state.paused || !state.ownsCapture) return false; const rows = await readRecorderQueue(userId); if (rows.length >= 2000) throw new Error('Offline capture storage is full. Recording is paused until pending data is confirmed.'); const previous = rows.filter(row => row.session_ref === state.session.session_ref).reduce((max, row) => Math.max(max, row.event.sequence), state.session.last_sequence); const value = { event_ref: recorderUuid(), sequence: previous + 1, event_type: type, occurred_at: new Date().toISOString(), data }; await writeQueue([...rows, { session_ref: state.session.session_ref, event: value }]); return true; }); }
    catch (failure) { if (alive.current) { setError(failure.message); setPaused(true); if (current.current?.session) localStorage.setItem(pausedKey(userId), current.current.session.session_ref); } return false; }
  }, [lock, userId, writeQueue]);
  const captureNow = useCallback(async () => { const point = pointRef.current; if (!point || Date.now() - Date.parse(point.observed_at) > 60000) { if (alive.current) setNotice('Waiting for a fresh GPS observation.'); return; } const recorded = await append('PHONE_TELEMETRY', { ...point, online: navigator.onLine, battery_level: batteryRef.current?.level ?? null, battery_charging: batteryRef.current?.charging ?? null, source: 'PHONE_GPS', device_authenticated: false, engine_authenticated: false }); if (recorded) { lastCapture.current = Date.now(); await flush(); } }, [append, flush]);
  useEffect(() => {
    if (!session?.performance_linked || paused || !ownsCapture || !navigator.geolocation) return undefined; let active = true;
    const watcher = navigator.geolocation.watchPosition(result => { if (!active) return; const coords = result.coords; const point = { latitude: coords.latitude, longitude: coords.longitude, accuracy_m: coords.accuracy, altitude_m: Number.isFinite(coords.altitude) ? coords.altitude : null, altitude_accuracy_m: Number.isFinite(coords.altitudeAccuracy) ? coords.altitudeAccuracy : null, speed_kph: Number.isFinite(coords.speed) ? Math.max(0, coords.speed * 3.6) : null, heading_degrees: Number.isFinite(coords.heading) ? coords.heading : null, observed_at: new Date(result.timestamp).toISOString() }; pointRef.current = point; setPosition(point); return Date.now() - lastCapture.current >= 30000 ? captureNow() : undefined; }, failure => { if (active) setError(failure.code === 1 ? 'Location permission is required for the recording you started.' : failure.message); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    const timer = window.setInterval(captureNow, 30000); return () => { active = false; navigator.geolocation.clearWatch(watcher); window.clearInterval(timer); };
  }, [session?.session_ref, session?.performance_linked, paused, ownsCapture, captureNow]);
  useEffect(() => { if (!sessionReference || !online) return undefined; flush(); const timer = window.setInterval(flush, 5000); return () => window.clearInterval(timer); }, [sessionReference, online, flush]);
  useEffect(() => {
    if (!pendingStop || !sessionReference || !online || syncing || stopGate.current) return undefined;
    let active = true;
    readRecorderQueue(userId).then(rows => {
      if (!active || rows.some(row => row.session_ref === sessionReference)) return;
      stopGate.current = true; setBusy(true);
      protectedPost(`${BASE_URL}api/driver/eld/device/${encodeURIComponent(sessionReference)}/stop`, {}, { timeout: 20000 }).then(({ data }) => { if (data?.status !== true || data.session_ref !== sessionReference) throw new Error('Stop confirmation could not be verified.'); if (active && alive.current) { setSession(null); setPendingStop(false); setPaused(false); localStorage.removeItem(pausedKey(userId)); setNotice('Recording stopped. All pending captures for this session were confirmed.'); } }).catch(failure => { if (active && alive.current) setError(failure.response?.data?.message || failure.message); }).finally(() => { stopGate.current = false; if (alive.current) setBusy(false); });
    }).catch(failure => { if (active && alive.current) setError(failure.message); });
    return () => { active = false; };
  }, [pendingStop, sessionReference, online, syncing, queued, userId]);
  const start = async fields => { if (startGate.current || !context || !account || !device.current) return; startGate.current = true; setBusy(true); setError(''); try { const { data } = await protectedPost(`${BASE_URL}api/driver/eld/device/start`, { ...fields, account_id: account, device_id: device.current, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, { timeout: 20000 }); if (data?.status !== true || data.source_contract !== RECORDER_CONTRACT || !validSession(data.session, account) || !data.session.performance_linked) throw new Error('The recording identity could not be verified.'); if (alive.current) { localStorage.removeItem(pausedKey(userId)); setPaused(false); setPendingStop(false); setSession(data.session); setDuty(data.session.last_duty || data.session.initial_duty); lastCapture.current = 0; setNotice('Driver App linked. GPS captures will appear in the performance workspace after upload.'); } } catch (failure) { if (alive.current) setError(failure.response?.data?.message || failure.message); } finally { startGate.current = false; if (alive.current) setBusy(false); } };
  const stop = () => { if (!session) return; current.current = { ...current.current, paused: true }; setPaused(true); setPendingStop(true); localStorage.setItem(pausedKey(userId), session.session_ref); setNotice('GPS collection stopped on this phone. Pending captures will finish uploading before the server session closes.'); flush(); };
  const changeDuty = async value => { if (!current.current?.session || !current.current.ownsCapture) return; if (await append('DUTY_CHANGE', { status: value, source: 'DRIVER_DECLARATION', hardware_verified: false })) { setDuty(value); await flush(); } };
  const closeRetainingPending = async () => { const active = current.current?.session; if (!active || stopGate.current) return; stopGate.current = true; current.current = { ...current.current, paused: true }; setPaused(true); setPendingStop(false); setBusy(true); localStorage.setItem(pausedKey(userId), active.session_ref); try { const { data } = await protectedPost(`${BASE_URL}api/driver/eld/device/${encodeURIComponent(active.session_ref)}/stop`, {}, { timeout: 20000 }); if (data?.status !== true || data.session_ref !== active.session_ref) throw new Error('Stop confirmation could not be verified.'); if (alive.current) { setSession(null); setNotice('Recording closed. Unconfirmed older capture remains in this browser for review and is never reassigned to another session.'); localStorage.removeItem(pausedKey(userId)); } } catch (failure) { if (alive.current) setError(failure.response?.data?.message || failure.message); } finally { stopGate.current = false; if (alive.current) setBusy(false); } };
  const setAccount = value => { if (session) return; setAccountState(value); };
  return { accounts, account, setAccount, context, session, duty, position, battery, online, busy, syncing, error, notice, queued, paused, pendingStop, ownsCapture, supported: Boolean(navigator.locks?.request), start, stop, closeRetainingPending, flush, captureNow, changeDuty };
}

function Runtime({ userId, children }) { const value = useDriverRecorderRuntime(userId); return <DriverRecorderContext.Provider value={value}>{children}</DriverRecorderContext.Provider>; }
export function DriverRecorderProvider({ children }) {
  const { pathname } = useLocation(); const user = recorderIdentity();
  const driverPath = /^\/driver(?:\/|dashboard|trip|income|custompaper)/.test(pathname) || /^\/(?:dutychart|tripstatus)\//.test(pathname) || ['/logs', '/daily-log-detail', '/livelocation', '/expense', '/startduty', '/stopduty', '/dutylist', '/triprecalculation', '/tripdetails'].includes(pathname);
  return user.role === 'driver' && user.id && driverPath ? <Runtime key={String(user.id)} userId={String(user.id)}>{children}</Runtime> : <DriverRecorderContext.Provider value={null}>{children}</DriverRecorderContext.Provider>;
}
export function useSharedDriverRecorder() { return useContext(DriverRecorderContext); }
