import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dateKey, usePlanningRequest, validDateKey } from './planningData';
import { fleetMoney } from './FleetIntelligence';
import MetricChart from '../../design-system/DataCharts';
import { RequestState } from './PlanningWorkspace';

const integer = value => value !== null && value !== undefined && /^-?\d+$/.test(String(value)) && Number.isSafeInteger(Number(value));
const amount = (value, currency) => integer(value) ? fleetMoney(value, currency) : 'Unavailable';
const rate = (value, currency) => integer(value) ? `${fleetMoney(value, currency)}/mi` : 'Unavailable';
const pct = value => Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)}%` : 'Unavailable';
const miles = value => Number.isFinite(Number(value)) ? `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })} mi` : 'Unavailable';
const dimensions = [['truck','Truck'],['trailer','Trailer'],['driver','Driver'],['customer','Customer'],['lane','Lane'],['creator','Estimate author']];
const csvCell = value => `"${String(value ?? '').replaceAll('"','""')}"`;

function totalsFor(rows, currency) {
  const group = rows.filter(row => row.currency === currency);
  const sum = key => {
    const values = group.map(row => row[key]);
    return values.length && values.every(integer) ? values.reduce((total, value) => total + Number(value), 0) : null;
  };
  const sumMiles = key => {
    const values = group.map(row => row[key]);
    return values.length && values.every(value => Number.isFinite(Number(value))) ? values.reduce((total, value) => total + Number(value), 0) : null;
  };
  const revenue = sum('revenue_minor'), cost = sum('cost_minor'), profit = sum('profit_minor');
  const totalMiles = sumMiles('total_miles'), loadedMiles = sumMiles('loaded_miles'), emptyMiles = sumMiles('empty_miles');
  return {
    trips: group.reduce((total, row) => total + Number(row.trips || 0), 0),
    revenue, cost, profit, totalMiles, loadedMiles, emptyMiles,
    ratePerMile: revenue !== null && totalMiles > 0 ? Math.round(revenue / totalMiles) : null,
    loadedRatePerMile: revenue !== null && loadedMiles > 0 ? Math.round(revenue / loadedMiles) : null,
    costPerMile: cost !== null && totalMiles > 0 ? Math.round(cost / totalMiles) : null,
    profitPerMile: profit !== null && totalMiles > 0 ? Math.round(profit / totalMiles) : null,
    margin: revenue !== null && revenue > 0 && profit !== null ? profit / revenue * 100 : null,
    deadhead: totalMiles > 0 && emptyMiles !== null ? emptyMiles / totalMiles * 100 : null,
  };
}

function ProfitabilityChart({ groups, field, title, currency, unit = 'rate' }) {
  const max = Math.max(1, ...groups.map(row => Math.abs(Number(row[field]) || 0)));
  const rows = groups.filter(row => Number.isFinite(Number(row[field]))).slice().sort((a,b) => Number(b[field]) - Number(a[field])).slice(0, 8);
  return <section className="profitability-chart" aria-label={title}><header><h3>{title}</h3><span>{currency}</span></header>
    {!rows.length ? <p>No complete {title.toLowerCase()} values are available.</p> : <div role="img" aria-label={`${title}: ${rows.map(row => `${row.label} ${Number(row[field])}`).join('; ')}`}>
      {rows.map(row => {
        const value = Number(row[field]);
        return <div className="profitability-bar-row" key={row.key}><span title={row.label}>{row.label}</span><div className="profitability-bar-track"><i className={value < 0 ? 'negative' : ''} style={{ width: `${Math.abs(value) / max * 100}%` }} /></div><strong>{unit === 'rate' ? rate(Math.round(value), currency) : `${Number(value).toFixed(2)}%`}</strong></div>;
      })}
    </div>}
  </section>;
}

function MonthlyTrend({ rows, currency }) {
  const points = rows.filter(row => row.currency === currency && integer(row.profit_minor)).sort((a,b) => a.month.localeCompare(b.month));
  const values = points.map(row => Number(row.profit_minor) / 100);
  const max = Math.max(1, ...values.map(Math.abs));
  const coords = points.map((row,index) => ({ x: 50 + index / Math.max(1, points.length - 1) * 640, y: 150 - (Number(row.profit_minor) / 100) / max * 105, ...row }));
  return <section className="profitability-chart profitability-trend" aria-label={`${currency} monthly estimated profit trend`}><header><h3>Monthly estimated profit trend</h3><span>{currency}</span></header>
    {coords.length < 2 ? <p>At least two months of complete estimates are needed for a trend.</p> : <svg viewBox="0 0 740 210" role="img" aria-label={`${currency} monthly profit: ${points.map(row => `${row.month} ${fleetMoney(row.profit_minor,currency)}`).join('; ')}`}><line x1="50" x2="690" y1="150" y2="150" stroke="#aeb9c8"/>{coords.slice(1).map((point,index)=><line key={point.month} x1={coords[index].x} y1={coords[index].y} x2={point.x} y2={point.y} stroke="#8b2344" strokeWidth="4"/>)}{coords.map(point=><g key={point.month}><circle cx={point.x} cy={point.y} r="5" fill={Number(point.profit_minor)<0?'#b94765':'#278b6b'}/><text x={point.x} y="180" textAnchor="middle">{point.month}</text><title>{point.month}: {fleetMoney(point.profit_minor,currency)}</title></g>)}</svg>}
  </section>;
}

function downloadCsv(groups, dimension, currency, from, to) {
  const headers = ['comparison_group','currency','trips','revenue_minor','cost_minor','profit_minor','margin_pct','total_miles','loaded_miles','empty_miles','deadhead_pct','revenue_per_mile_minor','cost_per_mile_minor','profit_per_mile_minor'];
  const lines = [headers.map(csvCell).join(',')];
  groups.forEach(row => lines.push([row.label,row.currency,row.trips,row.revenue_minor,row.cost_minor,row.profit_minor,row.margin_pct,row.total_miles,row.loaded_miles,row.empty_miles,row.deadhead_pct,row.revenue_per_mile_minor,row.cost_per_mile_minor,row.profit_per_mile_minor].map(csvCell).join(',')));
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type:'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `ifm-profitability-${dimension}-${currency}-${from}-to-${to}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}

export default function ProfitabilityAnalytics({ account, refresh = 0 }) {
  const today = dateKey();
  const [from, setFrom] = useState(today.slice(0, 8) + '01'), [to, setTo] = useState(today), [dimension, setDimension] = useState('truck');
  const valid = validDateKey(from) && validDateKey(to) && to >= from && (new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86400000 <= 365;
  const request = usePlanningRequest('fleet-intelligence', { account_id: account.account_id, from, to, dimension }, valid, refresh);
  const currencies = useMemo(() => [...new Set((request.data?.groups || []).map(row => row.currency))].sort(), [request.data]);
  return <section className="planning-panel profitability-analytics" aria-label="Profitability analytics">
    <div className="planning-section-title"><div><p className="planning-eyebrow">PROFITABILITY INTELLIGENCE</p><h2>Rate, cost and margin analytics</h2></div><Link to="/triplist">Open trip profitability →</Link></div>
    <p className="planning-note">Latest saved estimates only. These figures are operational planning evidence, not issued revenue, audited profit, or customs/compliance approval.</p>
    <div className="profitability-filters"><label>Period from<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>Period to<input type="date" value={to} onChange={event => setTo(event.target.value)} /></label><label>Compare by<select value={dimension} onChange={event => setDimension(event.target.value)}>{dimensions.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    {!valid && <div className="planning-error" role="alert">Choose a valid period of at most 366 days.</div>}
    <RequestState request={request} />
    {valid && request.data && <>
      {request.data.estimated_trip_count === 0 && <p className="planning-empty">No valid saved profitability estimates match this period.</p>}
      {currencies.map(currency => {
        const groups = request.data.groups.filter(row => row.currency === currency);
        const total = totalsFor(groups, currency);
        const invalidAmounts = groups.reduce((count,row) => count + Number(row.invalid_amounts || 0),0);
        const missingMileage = groups.reduce((count,row) => count + Number(row.missing_mileage || 0),0);
        const positiveProfit = groups.reduce((count,row) => count + (Number(row.profit_minor || 0) > 0 ? Number(row.trips || 0) : 0),0);
        const negativeProfit = groups.reduce((count,row) => count + (Number(row.profit_minor || 0) < 0 ? Number(row.trips || 0) : 0),0);
        return <article className="profitability-currency" key={currency}>
          <header><h3>{currency} profitability snapshot</h3><span>{total.trips} estimated trips · {request.data.estimated_trip_count} saved estimates loaded</span><button type="button" onClick={() => downloadCsv(groups,dimension,currency,from,to)} disabled={!groups.length}>Export comparison CSV</button></header>
          <div className="profitability-kpis">
            {[['Revenue / all miles', rate(total.ratePerMile,currency), 'rate'],['Revenue / loaded mile', rate(total.loadedRatePerMile,currency), 'rate'],['Cost / total mile', rate(total.costPerMile,currency), 'cost'],['Profit / total mile', rate(total.profitPerMile,currency), total.profitPerMile < 0 ? 'negative' : 'profit'],['Profit margin', pct(total.margin), total.margin < 0 ? 'negative' : 'profit'],['Deadhead share', pct(total.deadhead), 'attention'],['Total estimated revenue', amount(total.revenue,currency), 'rate'],['Estimated profit / loss', amount(total.profit,currency), total.profit < 0 ? 'negative' : 'profit']].map(([label,value,tone]) => <div className={`profitability-kpi ${tone}`} key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </div>
          <div className="profitability-charts">
            <MetricChart title={`${currency} revenue, cost and profit`} unit={currency} scope="Estimated totals for the selected saved-estimate period." rows={[['Estimated revenue',total.revenue],['Estimated cost',total.cost],['Estimated profit',total.profit]].map(([label,value]) => ({label,value:integer(value) ? value / 100 : null}))} />
            <ProfitabilityChart groups={groups} field="revenue_per_mile_minor" title="Revenue per total mile" unit="rate" currency={currency} />
            <ProfitabilityChart groups={groups} field="margin_pct" title="Profit margin by comparison group" unit="percent" currency={currency} />
            <ProfitabilityChart groups={groups} field="deadhead_pct" title="Deadhead by comparison group" unit="percent" currency={currency} />
            <MonthlyTrend rows={request.data.monthly || []} currency={currency} />
          </div>
          <div className="profitability-diagnostics" aria-label={`${currency} profitability data quality`}>
            <div><span>Profitable groups' trips</span><strong>{positiveProfit}</strong></div>
            <div className="warning"><span>Loss-making groups' trips</span><strong>{negativeProfit}</strong></div>
            <div className="warning"><span>Incomplete amount estimates</span><strong>{invalidAmounts}</strong></div>
            <div className="warning"><span>Missing mileage estimates</span><strong>{missingMileage}</strong></div>
            <div><span>Coverage</span><strong>{request.data.trip_count ? Math.round(request.data.estimated_trip_count / request.data.trip_count * 100) : 0}%</strong></div>
          </div>
          <div className="profitability-matrix-scroll"><table className="profitability-matrix"><caption>{currency} profitability comparison matrix · {dimension}</caption><thead><tr><th>Comparison group</th><th>Trips</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Margin</th><th>Total miles</th><th>Loaded miles</th><th>Deadhead</th><th>Revenue / mi</th><th>Cost / mi</th><th>Profit / mi</th></tr></thead><tbody>{groups.map(row => <tr key={row.key}><th scope="row">{row.label}</th><td>{row.trips}</td><td>{amount(row.revenue_minor,currency)}</td><td>{amount(row.cost_minor,currency)}</td><td className={Number(row.profit_minor) < 0 ? 'negative' : ''}>{amount(row.profit_minor,currency)}</td><td>{pct(row.margin_pct)}</td><td>{miles(row.total_miles)}</td><td>{miles(row.loaded_miles)}</td><td>{pct(row.deadhead_pct)}</td><td>{rate(row.revenue_per_mile_minor,currency)}</td><td>{rate(row.cost_per_mile_minor,currency)}</td><td className={Number(row.profit_per_mile_minor) < 0 ? 'negative' : ''}>{rate(row.profit_per_mile_minor,currency)}</td></tr>)}</tbody><tfoot><tr><th scope="row">Total / weighted</th><td>{total.trips}</td><td>{amount(total.revenue,currency)}</td><td>{amount(total.cost,currency)}</td><td>{amount(total.profit,currency)}</td><td>{pct(total.margin)}</td><td>{miles(total.totalMiles)}</td><td>{miles(total.loadedMiles)}</td><td>{pct(total.deadhead)}</td><td>{rate(total.ratePerMile,currency)}</td><td>{rate(total.costPerMile,currency)}</td><td>{rate(total.profitPerMile,currency)}</td></tr></tfoot></table></div>
        </article>;
      })}
      <p className="planning-note">{request.data.basis}</p><p className="planning-note">{request.data.limitations}</p>
    </>}
  </section>;
}
