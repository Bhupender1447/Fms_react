import React, { useCallback, useState } from 'react';
import useTripProfitability, { profitabilityKey } from './useTripProfitability';
import TripProfitabilityCalculator from './TripProfitabilityCalculator';
import { kmToMiles } from './tripProfitabilityMath';
import './dispatch-profitability.css';
import { DeadheadSummary } from './DeadheadMileage';
import ProfitabilityBreakdown from './ProfitabilityBreakdown';

export const profitMoney = (value, currency) => Number.isFinite(value) ? `${currency} ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Unavailable';

export default function TripProfitabilityPanel({ trip, initialDraft, onEstimateChange }) {
  const [refresh, setRefresh] = useState(0);
  const [preview, setPreview] = useState(initialDraft);
  const records = useTripProfitability([trip], refresh);
  const record = records[profitabilityKey(trip)];
  const data = record?.data;
  const reportEstimate = useCallback(draft => {
    setPreview(draft);
    onEstimateChange?.(profitabilityKey(trip), draft);
  }, [trip, onEstimateChange]);
  const availableRevenue = [trip.rate, trip.gross_amount, trip.net_amount].find(value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)));
  const routedMiles = trip.planned_miles ?? kmToMiles(trip.total_distance);
  const inputs = initialDraft?.inputs || (data?.workbook_inputs
    ? Object.fromEntries(Object.entries(data.workbook_inputs).map(([key, value]) => [key, value ?? '']))
    : { rate_confirmation_total: availableRevenue ?? '', loaded_miles: routedMiles ?? '', driver_payable_miles: routedMiles ?? '' });

  return <section className="trip-profit-panel" aria-label="Trip profitability">
    <header><div><h3>Trip profitability calculator</h3><p>Trip inputs, company settings and calculations follow the profitability workbook.</p></div>
      <button type="button" className="btn btn-sm btn-default" onClick={() => { setPreview(null); setRefresh(value => value + 1); }}>Reload saved information</button>
    </header>
    {(!record || record.loading) && <p role="status">Loading saved trip information…</p>}
    {data?.deadhead && <DeadheadSummary data={data.deadhead} />}
    {record && !record.loading && <ProfitabilityBreakdown showTotals={false} rows={[{key:profitabilityKey(trip),label:trip.customer_orderno || trip.loadno || trip.tmsTriptId || trip.id,
      currency:preview?.result?.reporting_currency || data?.workbook_estimate?.reporting_currency || trip.currency,
      inputs:preview?.inputs || data?.workbook_inputs || inputs, result:preview?.result || data?.workbook_estimate, preview:!!preview}]} />}
    {record?.error && <p className="trip-profit-source-notice">Saved profitability is unavailable. Enter the trip inputs below to calculate a preview. {record.error}</p>}
    {record && !record.loading && <TripProfitabilityCalculator
      key={refresh}
      initialRevenue={inputs.rate_confirmation_total ?? ''}
      initialLoadedMiles={inputs.loaded_miles ?? ''}
      initialInputs={inputs}
      initialSettings={initialDraft?.settings || data?.company_settings || null}
      initialCurrency={trip.currency || 'CAD'}
      companyName={trip.company || ''}
      allowSave={false}
      loadCompanySettings={false}
      onEstimateChange={reportEstimate}
    />}
    <p>Edits are previews for this visit and update selected-trip totals. Company defaults are adjustable. Enter all monetary amounts in one currency, including fuel and driver pay.</p>
  </section>;
}
