import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BASE_URL } from "../config";
import "./shipment-tracking.css";

export default function ShipmentTracking() {
  const { token } = useParams();
  const [data, setData] = useState(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}api/tracking/${encodeURIComponent(token)}`, { credentials: "omit", signal: controller.signal, cache: "no-store" })
      .then(async response => { const body = await response.json(); if (!response.ok || body.status !== true || body.contract !== "customer-shipment-tracking.v1") throw new Error(body.message || "Tracking unavailable."); return body; })
      .then(body => { if (!controller.signal.aborted) setData(body); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);
  if (loading) return <main className="shipment-tracking"><div className="shipment-tracking-card" role="status">Loading secure shipment timeline…</div></main>;
  if (error) return <main className="shipment-tracking"><div className="shipment-tracking-card" role="alert"><h1>Tracking unavailable</h1><p>{error}</p><Link to="/">Return to Isovia</Link></div></main>;
  return <main className="shipment-tracking">
    <header className="shipment-tracking-header"><div><p>ISOVIA / SECURE SHIPMENT TRACKING</p><h1>{data.reference}</h1><span>{data.milestone.replaceAll("_"," ")}</span></div><Link to="/">Isovia home</Link></header>
    <section className="shipment-tracking-grid">
      <article className="shipment-tracking-card"><p className="shipment-tracking-label">Current shipment</p><h2>{data.shipment.pickup}</h2><p className="shipment-tracking-arrow">↓</p><h2>{data.shipment.delivery}</h2><dl><div><dt>Pickup date</dt><dd>{data.shipment.pickup_date || "Not supplied"}</dd></div><div><dt>Delivery date</dt><dd>{data.shipment.delivery_date || "Not supplied"}</dd></div><div><dt>Link expires</dt><dd>{new Date(data.tracking_expires_at).toLocaleString()}</dd></div></dl></article>
      <article className="shipment-tracking-card"><p className="shipment-tracking-label">Recorded stops</p>{data.stops.length ? <ol className="shipment-tracking-stops">{data.stops.map((stop,index)=><li key={index}><span>{stop.type}</span><strong>{stop.location || "Location withheld"}</strong><small>{stop.status}</small></li>)}</ol> : <p>No stop details are available.</p>}</article>
      <article className="shipment-tracking-card shipment-tracking-timeline-card"><p className="shipment-tracking-label">Operational timeline</p>{data.timeline.length ? <ol className="shipment-tracking-timeline">{data.timeline.map((item,index)=><li key={index}><time>{new Date(item.at).toLocaleString()}</time><strong>{item.to.replaceAll("_"," ")}</strong>{item.from && <span>From {item.from.replaceAll("_"," ")}</span>}</li>)}</ol> : <p>No status events have been recorded yet.</p>}</article>
    </section>
    <p className="shipment-tracking-notice">{data.notice}</p>
  </main>;
}
