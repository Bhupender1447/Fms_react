import React from 'react';

// Shared workbook columns for dispatch and trip management. Unknown values stay unknown.
export const profitabilityColumns = [
  ['rate_confirmation_total','Rate confirmation','inputs','money'],
  ['additional_revenue','Additional revenue','inputs','money'],
  ['total_trip_revenue','Total revenue','result','money'],
  ['loaded_miles','Loaded miles','inputs','number'],
  ['empty_miles','Deadhead / empty miles','inputs','number'],
  ['total_trip_miles','Total miles','result','number'],
  ['deadhead_percentage','Deadhead %','derived','percentage'],
  ['fuel_price_per_us_gallon','Fuel price / US gallon','inputs','money','rate'],
  ['gallons_needed','Fuel gallons','result','number'],
  ['fuel_cost','Fuel cost','result','money'],
  ['driver_pay_method','Driver pay method','inputs','text'],
  ['driver_payable_miles','Driver payable miles','inputs','number'],
  ['driver_rate_per_mile','Driver rate / mile','inputs','money','rate'],
  ['flat_driver_pay','Flat driver pay','inputs','money'],
  ['driver_base_pay','Driver base pay','result','money'],
  ['driver_pay_including_employer_costs','Driver pay incl. employer costs','result','money'],
  ['tolls','Tolls','inputs','money'],
  ['other_direct_costs','Other direct costs','inputs','money'],
  ['maintenance_and_tire_reserves','Maintenance & tire reserves','result','money'],
  ['revenue_less_direct_costs','Revenue less direct costs','result','money'],
  ['allocated_insurance','Allocated insurance','result','money'],
  ['allocated_equipment_expense','Allocated equipment expense','result','money'],
  ['allocated_other_overhead','Allocated other overhead','result','money'],
  ['total_allocated_expenses','Total allocated expenses','result','money'],
  ['total_estimated_cost','Total estimated cost','result','money'],
  ['estimated_trip_profit','Estimated profit','result','money'],
  ['profit_margin','Profit margin','result','fraction'],
  ['allocated_equipment_payments','Allocated equipment payments','result','money'],
  ['surplus_after_equipment_payments','Surplus after equipment payments','result','money'],
  ['break_even_total_revenue','Break-even revenue','result','money'],
  ['revenue_for_target_margin','Revenue for target margin','result','money'],
  ['profit_per_total_mile','Profit / total mile','result','money','rate'],
  ['cost_per_total_mile','Cost / total mile','result','money','rate'],
];

const number = value => value !== '' && value !== null && value !== undefined && typeof value !== 'boolean' && Number.isFinite(Number(value)) ? Number(value) : null;
export function breakdownValue(row, column) {
  const [key,, source] = column;
  if (source === 'derived') {
    const empty = number(row.inputs?.empty_miles), total = number(row.result?.total_trip_miles);
    return empty !== null && total !== null && total > 0 ? empty / total * 100 : total === 0 && empty === 0 ? 0 : null;
  }
  return row[source]?.[key];
}
export function breakdownTotal(rows, column) {
  const [key,,,type,mode] = column;
  if (type === 'text') return [...new Set(rows.map(row => breakdownValue(row,column)).filter(Boolean))].join(' / ') || null;
  const sum = (source, field) => {
    const values = rows.map(row => number(row[source]?.[field]));
    return values.length && values.every(value => value !== null) ? values.reduce((total,value)=>total+value,0) : null;
  };
  const ratio = (numerator,denominator,factor=1) => numerator !== null && denominator !== null && denominator > 0 ? numerator / denominator * factor : null;
  if (key === 'profit_margin') return ratio(sum('result','estimated_trip_profit'),sum('result','total_trip_revenue'));
  if (key === 'deadhead_percentage') return ratio(sum('inputs','empty_miles'),sum('result','total_trip_miles'),100);
  if (key === 'profit_per_total_mile') return ratio(sum('result','estimated_trip_profit'),sum('result','total_trip_miles'));
  if (key === 'cost_per_total_mile') return ratio(sum('result','total_estimated_cost'),sum('result','total_trip_miles'));
  if (mode === 'rate') {
    if (key === 'fuel_price_per_us_gallon') return ratio(sum('result','fuel_cost'),sum('result','gallons_needed'));
    // A common pay rate is meaningful; mixed methods/rates are displayed explicitly rather than summed.
    const values=rows.map(row=>number(breakdownValue(row,column)));
    return values.length && values.every(value=>value!==null && value===values[0]) ? values[0] : null;
  }
  return sum(column[2],key);
}
export function formatBreakdown(value, type, currency) {
  if (type === 'text') return value || 'Unavailable';
  const amount=number(value);
  if (amount===null) return 'Unavailable';
  if (type==='money') return `${currency} ${amount.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  if (type==='fraction' || type==='percentage') return `${(type==='fraction' ? amount*100 : amount).toFixed(2)}%`;
  return amount.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
}

export default function ProfitabilityBreakdown({ rows, showTotals = true, collectiveOnly = false }) {
  const currencies=[...new Set(rows.map(row=>row.currency).filter(currency=>/^[A-Z]{3}$/.test(currency||'')))];
  return <section className="profitability-breakdown" aria-label="Full profitability breakdown">
    <p>{collectiveOnly ? 'Combined inputs and calculated amounts for this group of trips.' : 'All trip inputs and calculated amounts.'} Scroll across to see every column. Unavailable amounts need source data or calculator inputs.</p>
    <div className="profitability-breakdown-scroll" tabIndex={0} role="region" aria-label="All profitability columns">
      <table><caption>Estimated trip profitability · full workbook breakdown</caption>
        <thead><tr><th scope="col">{collectiveOnly ? 'Collective total' : 'Trip'}</th><th scope="col">Currency</th><th scope="col">Calculation status</th>
          {profitabilityColumns.map(([key,label])=><th key={key} scope="col">{label}</th>)}
        </tr></thead>
        <tbody>{!collectiveOnly && rows.map(row=><tr key={row.key}><th scope="row">{row.label}</th><td>{row.currency || 'Unavailable'}</td><td>{row.loading ? 'Loading…' : row.error || (row.preview ? 'Editable preview' : row.result?.total_estimated_cost == null ? 'Incomplete inputs' : 'Calculated estimate')}</td>
          {profitabilityColumns.map(column=><td key={column[0]}>{row.loading ? 'Loading…' : formatBreakdown(breakdownValue(row,column),column[3],row.currency)}</td>)}
        </tr>)}</tbody>
        {showTotals && <tfoot>{currencies.map(currency=>{
          const group=rows.filter(row=>row.currency===currency);
          return <tr key={currency}><th scope="row">{collectiveOnly ? 'Combined total' : 'Selected total'} · {currency}</th><td>{currency}</td><td>{group.length} trips · each column requires complete inputs</td>
            {profitabilityColumns.map(column=><td key={column[0]}>{formatBreakdown(breakdownTotal(group,column),column[3],currency)}</td>)}
          </tr>;
        })}</tfoot>}
      </table>
    </div>
  </section>;
}
