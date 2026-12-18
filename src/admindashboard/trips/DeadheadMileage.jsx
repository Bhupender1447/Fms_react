import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import './deadhead-mileage.css';

const miles = value => value == null ? 'Unavailable' : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} mi`;
export function DeadheadSummary({ data, loading = false, error = '' }) {
  return <section className="deadhead-mileage" aria-label="Estimated deadhead mileage">
    <header><h3>Estimated deadhead mileage</h3><span>{data?.confirmed_at ? 'Recalculated at acceptance' : 'Planning estimate'}</span></header>
    {loading ? <p role="status">Calculating truck route…</p> : error ? <p role="alert">{error}</p> : data ? <>
      <p role="status">{data.message}</p>
      <dl>{[['Loaded miles', miles(data.loaded_miles)], ['Deadhead miles', miles(data.deadhead_miles)],
        ['Total miles', miles(data.total_miles)], ['Deadhead percentage', data.deadhead_percentage == null ? 'Unavailable' : `${data.deadhead_percentage}%`]]
        .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {data.origin_address && <p><strong>Empty start:</strong> {data.origin_address}</p>}
      {data.destination_address && <p><strong>First pickup:</strong> {data.destination_address}</p>}
      {data.provider && <small>Truck route provider: {data.provider} · {data.calculated_at}</small>}
    </> : <p>Select a driver and truck to calculate the estimated empty move.</p>}
    <small>Estimated miles only. Actual GPS, ELD and telematics mileage is not tracked here.</small>
  </section>;
}

export default function DeadheadMileage({ tripId }) {
  const [record, setRecord] = useState({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    setRecord({ loading: true });
    if (!tripId) { setRecord({ error: 'A trip reference is required.' }); return () => controller.abort(); }
    const load = async () => {
      try {
        const { data } = await axios.get(`${BASE_URL}api/dispatch/deadhead/${encodeURIComponent(tripId)}`, { withCredentials: true, signal: controller.signal });
        if (!controller.signal.aborted) setRecord(data.status ? { data: data.deadhead } : { error: data.message || 'Mileage unavailable.' });
      } catch (error) { if (!controller.signal.aborted) setRecord({ error: error.response?.data?.message || 'Estimated deadhead mileage is unavailable.' }); }
    };
    load();
    return () => controller.abort();
  }, [tripId]);
  return <DeadheadSummary {...record} />;
}

const measurements = [ ['trailer_length_ft','Trailer length (ft)'], ['total_length_ft','Combination length (ft)'],
  ['height_ft','Height (ft)'], ['width_ft','Width (ft)'], ['gross_weight_lb','Gross weight (lb)'], ['axles','Axles'] ];

export function DeadheadOptions({ value, onChange }) {
  const update = changes => onChange({ ...value, ...changes });
  const profile = value.profile || {};
  return <div className="deadhead-options">
    <label>Empty starting location (if previous delivery is unavailable)
      <input type="text" maxLength={1000} value={value.manual_origin || ''} placeholder="Street, city, state/province, postal code, country"
        onChange={event => update({ manual_origin: event.target.value })} /></label>
    <label className="deadhead-check"><input type="checkbox" checked={value.carrying_shipment === true}
      onChange={event => update({ carrying_shipment: event.target.checked })} />Truck is carrying another shipment during this move</label>
    <details><summary>Truck routing measurements</summary><p>Existing confirmed trip measurements are reused when available. Otherwise enter the assigned combination’s measurements.</p>
      <div className="deadhead-profile">{measurements.map(([key, label]) => <label key={key}>{label}<input type="number" min="0" step={key === 'axles' ? '1' : 'any'} value={profile[key] ?? ''}
        onChange={event => update({ profile: { ...profile, [key]: event.target.value, measurements_confirmed: false, hazmat: 'NONE' } })} /></label>)}</div>
      <label className="deadhead-check"><input type="checkbox" checked={profile.measurements_confirmed === true}
        onChange={event => update({ profile: { ...profile, hazmat: 'NONE', measurements_confirmed: event.target.checked } })} />I confirm these measurements for the assigned non-hazardous truck and trailer.</label>
    </details>
  </div>;
}
