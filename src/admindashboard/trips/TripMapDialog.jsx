import React, { useEffect, useRef } from 'react';
import { Button } from '../../design-system/components';
import TripRouteMapPanel from './TripRouteMapPanel';
import TripProfitabilityPanel from './TripProfitabilityPanel';
import { profitabilityKey } from './useTripProfitability';
import './trip-map-dialog.css';

export default function TripMapDialog({ trip, trips, onSelect, onClose, profitabilityDrafts = {}, onEstimateChange }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const index = trips.findIndex(item => String(item.id) === String(trip.id));
  useEffect(() => {
    const modal = dialog.current;
    const origin = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      modal.close();
      document.body.style.overflow = previousOverflow;
      if (origin?.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);

  return <dialog className="trip-map-dialog iso-ui" ref={dialog} aria-labelledby="trip-map-dialog-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
  }}>
    <header className="trip-map-dialog-header">
      <div><h2 id="trip-map-dialog-title">Trip map · {trip.customer_orderno || trip.loadno || trip.tmsTriptId || trip.id}</h2><p>Trip ID {trip.tmsTriptId || trip.id}</p></div>
      <button ref={closeButton} type="button" className="iso-button iso-button--secondary" aria-label="Close trip map" onClick={onClose}>Close ×</button>
    </header>
    <div className="trip-map-dialog-navigation">
      <Button variant="secondary" disabled={index <= 0} onClick={() => onSelect(trips[index - 1])}>Previous trip</Button>
      <span aria-live="polite">{index >= 0 ? `${index + 1} of ${trips.length} trips on this page` : 'Selected trip'}</span>
      <Button variant="secondary" disabled={index < 0 || index >= trips.length - 1} onClick={() => onSelect(trips[index + 1])}>Next trip</Button>
    </div>
    <div className="trip-map-analysis">
      <TripRouteMapPanel key={String(trip.id)} selectedTrip={trip} />
      <TripProfitabilityPanel key={`profit-${trip.id}`} trip={trip} initialDraft={profitabilityDrafts[profitabilityKey(trip)]} onEstimateChange={onEstimateChange} />
    </div>
  </dialog>;
}
