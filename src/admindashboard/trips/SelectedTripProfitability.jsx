import React, { useState } from 'react';
import useTripProfitability, { profitabilityKey } from './useTripProfitability';
import { totalSelectedProfitability } from './selectedProfitTotals';
import { profitMoney } from './TripProfitabilityPanel';
import './dispatch-profitability.css';
import ProfitabilityBreakdown from './ProfitabilityBreakdown';

export default function SelectedTripProfitability({ trips: selectedTrips, pageTrips = [], hiddenCount, onClear, drafts = {} }) {
  const hasSelection = selectedTrips.length > 0;
  const trips = hasSelection ? selectedTrips : pageTrips;
  const [refresh, setRefresh] = useState(0);
  const records = useTripProfitability(trips, refresh);
  const previews = Object.fromEntries(Object.entries(drafts).map(([key, draft]) => [key, { data: { workbook_estimate: draft.result } }]));
  const totals = totalSelectedProfitability(trips, { ...records, ...previews }, profitabilityKey);
  const [expanded, setExpanded] = useState(false);
  const rows = trips.map(trip => {
    const key=profitabilityKey(trip), record=records[key], draft=drafts[key], data=record?.data;
    return {key,label:trip.customer_orderno || trip.loadno || trip.tmsTriptId || trip.id,
      currency:draft?.result?.reporting_currency || data?.workbook_estimate?.reporting_currency || trip.currency,
      result:draft?.result || data?.workbook_estimate, inputs:draft?.inputs || data?.workbook_inputs || {
        rate_confirmation_total:trip.rate ?? trip.gross_amount,
        loaded_miles:trip.planned_miles,
      },
      loading:!draft && (!record || record.loading), error:!draft ? record?.error : '', preview:!!draft};
  });
  return <aside className={`dispatch-profit-dock iso-ui${expanded ? ' is-expanded' : ''}`} aria-label="Selected trips profitability">
    <header><div><strong>{trips.length} {hasSelection ? 'selected trips' : 'trips on this page'} · collective estimated profitability</strong><p>{hasSelection && hiddenCount > 0 ? `${hiddenCount} selected trips are outside the current filters. ` : ''}{hasSelection ? 'Showing selected trips.' : 'Showing all trips on the current page. Select trips to narrow the totals.'} Totals grouped by currency.</p></div>
      <div><button type="button" className="btn btn-sm btn-default" disabled={!trips.length} onClick={() => setRefresh(value => value + 1)}>Refresh totals</button>{' '}
        <button type="button" className="btn btn-sm btn-default" disabled={!trips.length} aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>{expanded ? 'Reduce tile' : 'Expand full breakdown'}</button>{' '}
        <button type="button" className="btn btn-sm btn-default" disabled={!hasSelection} onClick={onClear}>Clear selection</button></div>
    </header>
    {!trips.length && <p>Select trips using the checkboxes to compare their combined revenue, cost, profit and margin.</p>}
    {trips.some(trip => drafts[profitabilityKey(trip)]) && <p>Includes editable preview estimates from the map calculator.</p>}
    <div className="dispatch-profit-totals" aria-live="polite">
      {totals.groups.map(group => <div className="dispatch-profit-currency" key={group.currency}>
        <strong>{group.currency} · {group.trips} calculated trips</strong>
        <dl className="trip-profit-metrics">
          <div><dt>Revenue</dt><dd>{profitMoney(group.revenue, group.currency)}</dd></div>
          <div><dt>Estimated cost</dt><dd>{profitMoney(group.cost, group.currency)}</dd></div>
          <div><dt>Estimated profit</dt><dd>{profitMoney(group.profit, group.currency)}</dd></div>
          <div><dt>Margin</dt><dd>{group.revenue > 0 ? `${(group.profit / group.revenue * 100).toFixed(1)}%` : 'Unavailable'}</dd></div>
        </dl>
      </div>)}
      {totals.pending > 0 && <p role="status">Calculating {totals.pending} trips…</p>}
      {totals.unavailable > 0 && <p role="alert">{totals.unavailable} trips have unavailable or incomplete profitability and are excluded from totals. Open their map for details.</p>}
    </div>
    {trips.length > 0 && <ProfitabilityBreakdown rows={rows} collectiveOnly />}
  </aside>;
}
