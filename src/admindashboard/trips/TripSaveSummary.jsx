import React from 'react';

const locationText = (facility, address) => {
  const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return facility && address && clean(facility) === clean(address) ? address : [facility, address].filter(Boolean).join(' — ') || 'Not specified';
};
export default function TripSaveSummary({formData,broker,carrier,pickupFacility,deliveryFacility,equipment,currency}) {
  const rate=formData.rate || formData.gross_amount || formData.net_amount;
  return <section className="trip-save-summary" aria-label="Trip save summary">
    <dl className="trip-save-facts">
      {[['IFM Company',formData.company||'Not selected'],['Load #',formData.loadno||'Not specified'],['Broker',broker||'Not specified'],['Carrier',carrier||'Not specified'],['Equipment',equipment||'Not specified'],['Rate / Total',rate?`${rate} ${currency||''}`.trim():'Not specified']].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="trip-save-schedule">
      <article><span className="trip-save-stop-marker">A</span><div><h3>Pickup</h3><p>{locationText(pickupFacility,formData.pickup_address)}</p><time>{[formData.pickupdate,formData.pickuptime].filter(Boolean).join(' · ')||'Schedule not specified'}</time></div></article>
      <article><span className="trip-save-stop-marker">B</span><div><h3>Delivery</h3><p>{locationText(deliveryFacility,formData.delivery_address)}</p><time>{[formData.deliverydate,formData.deliverytime].filter(Boolean).join(' · ')||'Schedule not specified'}</time></div></article>
    </div>
  </section>;
}
