import React, { useEffect, useId, useRef, useState } from 'react';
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
  const [minimized, setMinimized] = useState(false);
  const breakdownId = useId();
  const summaryId = useId();
  const dockRef = useRef(null);
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--ifm-profit-dock-height', `${dockRef.current?.getBoundingClientRect().height || 140}px`);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (dockRef.current) observer?.observe(dockRef.current);
    return () => { observer?.disconnect(); root.style.removeProperty('--ifm-profit-dock-height'); };
  }, [minimized, expanded]);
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
  return <aside ref={dockRef} className={`dispatch-profit-dock iso-ui${expanded ? ' is-expanded' : ''}${minimized ? ' is-minimized' : ''}`} aria-label="Selected trips profitability">
    <header><div className="dispatch-profit-heading"><span className="dispatch-profit-signal" aria-hidden="true"/><strong>Collective profitability</strong><span className="dispatch-profit-scope">{trips.length} {hasSelection ? 'selected trips' : 'trips on this page'}</span><span className="dispatch-profit-estimate">ESTIMATE</span></div>
      <div className="dispatch-profit-actions"><button type="button" disabled={!trips.length} onClick={() => setRefresh(value => value + 1)}>Refresh totals</button>
        {hasSelection && <button type="button" onClick={onClear}>Clear selection</button>}
        {!minimized && <button type="button" className="dispatch-profit-expand" disabled={!trips.length} aria-expanded={expanded} aria-controls={breakdownId} onClick={()=>setExpanded(value=>!value)}>{expanded ? 'Collapse breakdown' : 'Full breakdown'} <span aria-hidden="true">{expanded ? '⌄' : '⌃'}</span></button>}
        <button type="button" aria-label={minimized ? 'Restore collective profitability panel' : 'Minimize collective profitability panel'} aria-expanded={!minimized} aria-controls={summaryId} onClick={()=>{setMinimized(value=>!value);setExpanded(false);}}>{minimized ? 'Restore' : 'Minimize'} <span aria-hidden="true">{minimized ? '+' : '−'}</span></button></div>
    </header>
    {!minimized && <div id={summaryId} className="dispatch-profit-body" role="region" aria-label="Collective profitability summary and breakdown" tabIndex={0}>
    <div className="dispatch-profit-totals" aria-live="polite">
      {totals.groups.map(group => <div className="dispatch-profit-currency" key={group.currency}>
        <div className="dispatch-profit-unit"><strong>{group.currency}</strong><small>{group.trips} calculated</small></div>
        <dl className="trip-profit-metrics">
          <div><dt>Revenue</dt><dd>{profitMoney(group.revenue, group.currency)}</dd></div>
          <div><dt>Estimated cost</dt><dd>{profitMoney(group.cost, group.currency)}</dd></div>
          <div className={`dispatch-profit-net${group.profit < 0 ? ' is-loss' : ''}`}><dt>Estimated profit</dt><dd>{profitMoney(group.profit, group.currency)}</dd></div>
          <div><dt>Margin</dt><dd>{group.revenue > 0 ? `${(group.profit / group.revenue * 100).toFixed(1)}%` : 'Unavailable'}</dd></div>
        </dl>
      </div>)}
      {!totals.groups.length && <div className="dispatch-profit-empty">{trips.length ? 'Combined totals appear when trip estimates are complete.' : 'Select trips to compare revenue, cost, profit and margin.'}</div>}
    </div>
    <div className="dispatch-profit-footnote">
      <span>{hasSelection ? 'Selected trips' : 'Current page'} · currencies kept separate{hasSelection && hiddenCount > 0 ? ` · ${hiddenCount} selected outside filters` : ''}{trips.some(trip => drafts[profitabilityKey(trip)]) ? ' · includes editable previews' : ''}</span>
      {trips.some(trip => drafts[profitabilityKey(trip)]) && <span>Includes editable preview estimates from the map calculator.</span>}
      {totals.pending > 0 && <span role="status">Calculating {totals.pending}…</span>}
      {totals.unavailable > 0 && <span className="dispatch-profit-incomplete" role="status">{totals.unavailable} incomplete · excluded from totals</span>}
    </div>
    {expanded && trips.length > 0 && <div id={breakdownId} className="dispatch-profit-detail"><ProfitabilityBreakdown rows={rows} collectiveOnly /></div>}
    </div>}
  </aside>;
}
