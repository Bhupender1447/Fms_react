import React, { useState } from 'react';
import useTripProfitability, { profitabilityKey } from './useTripProfitability';
import { totalSelectedProfitability } from './selectedProfitTotals';
import { profitMoney } from './TripProfitabilityPanel';
import './dispatch-profitability.css';

export default function SelectedTripProfitability({ trips, hiddenCount, onClear, drafts = {} }) {
  const [refresh, setRefresh] = useState(0);
  const records = useTripProfitability(trips, refresh);
  const previews = Object.fromEntries(Object.entries(drafts).map(([key, draft]) => [key, { data: { workbook_estimate: draft.result } }]));
  const totals = totalSelectedProfitability(trips, { ...records, ...previews }, profitabilityKey);
  return <aside className="dispatch-profit-dock iso-ui" aria-label="Selected trips profitability">
    <header><div><strong>{trips.length} selected trips · estimated profitability</strong><p>{hiddenCount > 0 ? `${hiddenCount} selected trips are outside the current filters. ` : ''}Totals grouped by currency.</p></div>
      <div><button type="button" className="btn btn-sm btn-default" disabled={!trips.length} onClick={() => setRefresh(value => value + 1)}>Refresh totals</button>{' '}
        <button type="button" className="btn btn-sm btn-default" disabled={!trips.length} onClick={onClear}>Clear selection</button></div>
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
  </aside>;
}
