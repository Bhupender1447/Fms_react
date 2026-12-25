import React, { useState } from 'react';
import './driver-speed.css';

export default function DriverSpeedAnalysis({ point, status, analysis, partial }) {
  const [unit, setUnit] = useState('km/h');
  const factor = unit === 'mph' ? 1 / 1.609344 : 1;
  const value = speed => typeof speed === 'number' && Number.isFinite(speed) && speed >= 0 ? `${(speed * factor).toFixed(1)} ${unit}` : 'Unavailable';
  const speed=point?.speed_kph ?? point?.calculated_speed_kph;
  const live = status === 'LIVE' && typeof speed === 'number' && speed >= 0 && speed <= 200;
  const rows = (analysis?.timeline || []).filter(p => Number.isFinite(p.speed_kph) && Number.isFinite(Date.parse(p.at)));
  const max = Math.max(120, ...rows.map(p => p.speed_kph));
  const from = rows.length ? Date.parse(rows[0].at) : 0;
  const duration = rows.length ? Math.max(1, Date.parse(rows[rows.length - 1].at) - from) : 1;
  const x = row => 20 + (Date.parse(row.at) - from) / duration * 760;
  const y = speed => 150 - speed / max * 130;
  return <section className="driver-speed" aria-label="Driver speed analysis">
    <div className="driver-speed-heading"><div><p>DRIVING OBSERVATIONS</p><h3>Speed intelligence</h3></div><label>Speed units <select value={unit} onChange={e => setUnit(e.target.value)}><option>km/h</option><option>mph</option></select></label></div>
    <div className="driver-speed-grid">
      <div className="driver-speed-current"><span>{live ? (point.speed_kph == null ? 'Current GPS pair speed estimate' : 'Current phone-reported speed') : 'Current speed unavailable'}</span><strong>{live ? value(speed) : '—'}</strong><small>{live ? `Observed ${point.observed_at}` : 'A fresh, consented Driver App observation is required.'}</small></div>
      {[['Period peak', value(analysis?.peak_kph)], ['Covered average', value(analysis?.time_weighted_average_kph)], ['Moving capture', analysis?.moving_seconds != null ? `${(analysis.moving_seconds / 60).toFixed(1)} min` : 'Unavailable'], ['Above review reference', analysis?.above_reference_seconds != null ? `${(analysis.above_reference_seconds / 60).toFixed(1)} min` : 'Unavailable']].map(([name, amount]) => <div key={name}><span>{name}</span><strong>{amount}</strong></div>)}
    </div>
    {rows.length > 0 ? <><svg viewBox="0 0 800 185" role="img" aria-label="Observed driver speeds over the selected UTC period">
      <line x1="20" y1={y(100)} x2="780" y2={y(100)} stroke="#b66a20" strokeDasharray="6 4" />
      <text x="25" y={y(100) - 5} fill="#8c5016" fontSize="12">Review reference {value(100)}</text>
      {rows.map((row, i) => <React.Fragment key={`${row.at}-${i}`}>
        {i > 0 && row.segment === rows[i - 1].segment && Date.parse(row.at) - Date.parse(rows[i - 1].at) <= 120000 && <line x1={x(rows[i - 1])} y1={y(rows[i - 1].speed_kph)} x2={x(row)} y2={y(row.speed_kph)} stroke="#157a98" strokeWidth="2" />}
        <circle cx={x(row)} cy={y(row.speed_kph)} r="3" fill={row.method === 'GPS_PAIR_ESTIMATE' ? '#b66a20' : '#157a98'}><title>{row.at}: {value(row.speed_kph)} ({row.method})</title></circle>
      </React.Fragment>)}
      <text x="20" y="177" fontSize="11">{rows[0].at}</text><text x="780" y="177" textAnchor="end" fontSize="11">{rows[rows.length - 1].at}</text>
    </svg><details><summary>View recent speed observations</summary><table className="table table-sm"><thead><tr><th>Observed UTC</th><th>Speed</th><th>Method</th></tr></thead><tbody>{rows.slice(-10).map((row, i) => <tr key={i}><td>{row.at}</td><td>{value(row.speed_kph)}</td><td>{row.method === 'GPS_PAIR_ESTIMATE' ? 'GPS pair estimate' : 'Phone-reported'}</td></tr>)}</tbody></table></details></> : <p>No usable speed history for this period. Start a consented phone recording, then refresh period totals.</p>}
    <p>{analysis?.sample_count || 0} usable speed samples · {analysis?.derived_samples || 0} GPS pair estimates · {analysis?.capture_gaps || 0} gaps. {analysis?.chart_downsampled && 'Chart uses peak-preserving buckets.'} {partial && 'Period coverage is partial.'}</p>
    <p>{analysis?.basis || 'Phone GPS is observational. Speed history requires accurate, time-stamped samples.'}</p>
    <p>Road-specific speed limits and verified ELD driving state are not available here. These review indicators do not establish speeding violations and never automatically change payroll or performance scores.</p>
  </section>;
}
