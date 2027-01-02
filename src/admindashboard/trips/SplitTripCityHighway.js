import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { postProtected } from "../maintenance/maintenanceApi";
import MapService from "../../services/MapService";
import "./split-trip.css";

const miles = value => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0";
};

export default function SplitTripCityHighway() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [trip, setTrip] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [yards, setYards] = useState([]);
  const [routeLoading, setRouteLoading] = useState(false);
  const [existingSplit, setExistingSplit] = useState(null);
  const [form, setForm] = useState({
    transfer_address: "",
    leg_a_miles: "",
    leg_b_miles: "",
    leg_b_driver_id: "",
    handoff_note: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    axios.get(`${BASE_URL}api/trips/split/${encodeURIComponent(tripId)}`, { withCredentials: true, signal: controller.signal })
      .then(({ data }) => {
        setTrip(data.trip);
        setDrivers(data.drivers || []);
        setYards(data.yards || []);
        setExistingSplit(data.split);
        if (data.trip?.planned_miles) {
          const total = Number(data.trip.planned_miles);
          const first = Math.round((total / 2) * 100) / 100;
          setForm(current => ({ ...current, leg_a_miles: first, leg_b_miles: Math.round((total - first) * 100) / 100 }));
        }
      })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || "Trip split details could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tripId]);

  const enteredTotal = Number(form.leg_a_miles || 0) + Number(form.leg_b_miles || 0);
  const savedTotal = Number(trip?.planned_miles || 0);
  const mileageDifference = savedTotal > 0 ? enteredTotal - savedTotal : 0;
  const mileageReady = Number(form.leg_a_miles) > 0 && Number(form.leg_b_miles) > 0;
  const canSubmit = useMemo(() => !loading && !saving && !existingSplit && form.transfer_address.trim().length >= 5
    && Number(form.leg_a_miles) > 0 && Number(form.leg_b_miles) > 0
    && form.leg_b_driver_id && mileageReady && !routeLoading, [loading, saving, existingSplit, form, mileageReady, routeLoading]);

  const change = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  };

  useEffect(() => {
    if (!trip?.pickup_address || !trip?.delivery_address || form.transfer_address.trim().length < 5) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRouteLoading(true);
      setError("");
      try {
        const [pickup, transfer, delivery] = await Promise.all([
          MapService.geocode(trip.pickup_address),
          MapService.geocode(form.transfer_address),
          MapService.geocode(trip.delivery_address),
        ]);
        const point = place => ({ lat: Number(place.lat), lng: Number(place.lng) });
        const [legA, legB] = await Promise.all([
          MapService.getRoute(point(pickup), point(transfer)),
          MapService.getRoute(point(transfer), point(delivery)),
        ]);
        if (controller.signal.aborted) return;
        const a = Number(legA.distanceMiles);
        const b = Number(legB.distanceMiles);
        if (!(a > 0) || !(b > 0)) throw new Error("A route distance was not returned for one of the split legs.");
        setForm(current => ({ ...current, leg_a_miles: Number(a.toFixed(2)), leg_b_miles: Number(b.toFixed(2)) }));
      } catch (failure) {
        if (!controller.signal.aborted) {
          setForm(current => ({ ...current, leg_a_miles: "", leg_b_miles: "" }));
          setError(failure.message || "The split leg distances could not be calculated.");
        }
      } finally {
        if (!controller.signal.aborted) setRouteLoading(false);
      }
    }, 650);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [trip, form.transfer_address]);

  const submit = async event => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError("");
    try {
      const response = await postProtected(`api/trips/split/${encodeURIComponent(tripId)}`, {
        trip_id: trip?.tmsTriptId || tripId,
        ...form,
        leg_a_miles: Number(form.leg_a_miles),
        leg_b_miles: Number(form.leg_b_miles),
        leg_b_driver_id: Number(form.leg_b_driver_id),
      });
      setExistingSplit(response.data.split);
      toast.success(response.data.message || "Trip split into legs A and B.");
      window.setTimeout(() => navigate("/triplist"), 900);
    } catch (failure) {
      setError(failure.response?.data?.message || "The trip could not be split.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="content-wrapper"><div className="split-trip-state">Loading trip and available drivers…</div></div>;

  return (
    <div className="content-wrapper iso-ui iso-workspace split-trip-page" data-iso-theme="light">
      <header className="split-trip-header">
        <div><span>Dispatch handoff</span><h1>Split trip into Leg A and Leg B</h1><p>Create two independently assigned trips at a yard or agreed transfer location.</p></div>
        <Link to="/triplist" className="btn btn-default">Back to Manage Trips</Link>
      </header>

      <section className="split-trip-origin" aria-label="Original trip">
        <div><span>Original trip</span><strong>{trip?.tmsTriptId || tripId}</strong></div>
        <div><span>Pickup</span><strong>{trip?.pickup_address || "Not recorded"}</strong></div>
        <div><span>Delivery</span><strong>{trip?.delivery_address || "Not recorded"}</strong></div>
        <div><span>Load / equipment</span><strong>{trip?.loadno || trip?.customer_orderno || "No load number"} · {trip?.trailortype || trip?.equipments || "Equipment not recorded"}</strong></div>
        <div><span>Pickup schedule</span><strong>{trip?.pickup_date || "Date not recorded"} · {trip?.pickuptime || "Time not recorded"}</strong></div>
        <div><span>Delivery schedule</span><strong>{trip?.deliver_date || trip?.delivery_date || "Date not recorded"} · {trip?.deliverytime || "Time not recorded"}</strong></div>
        <div><span>Customer / load</span><strong>{trip?.company || "Customer not recorded"} · {trip?.customer_orderno || trip?.loadno || "Reference not recorded"}</strong></div>
        <div><span>Truck / trailer</span><strong>{trip?.truckunitnumber || trip?.truck_id || "Truck not recorded"} · {trip?.trailor_id || trip?.trailortype || "Trailer not recorded"}</strong></div>
      </section>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {existingSplit ? (
        <section className="split-trip-complete" role="status">
          <h2>This trip has been split</h2>
          <p>Leg A: <strong>{existingSplit.leg_a_tms_trip_id}</strong> · {miles(existingSplit.leg_a_miles)} mi</p>
          <p>Leg B: <strong>{existingSplit.leg_b_tms_trip_id}</strong> · {miles(existingSplit.leg_b_miles)} mi</p>
          <p>Transfer: {existingSplit.transfer_address}</p>
        </section>
      ) : (
        <form onSubmit={submit} className="split-trip-form">
          <label className="split-trip-transfer">
            Transfer / exchange location
            <input name="transfer_address" value={form.transfer_address} onChange={change} placeholder="Yard, terminal, rest area or exact address" required />
            <small>The end of Leg A must exactly match the start of Leg B.</small>
          </label>
          {!!yards.length && <label className="split-trip-yard">
            <span><i className="fa fa-warehouse" /> Select saved yard</span>
            <select value="" onChange={event => setForm(current => ({ ...current, transfer_address: event.target.value }))}>
              <option value="">Choose a yard, terminal or facility</option>
              {yards.map(yard => {
                const address = [yard.location, yard.address1, yard.city, yard.state, yard.zip, yard.country].filter(Boolean).join(", ");
                return <option key={yard.id} value={address}>{yard.location} — {address}</option>;
              })}
            </select>
          </label>}

          <div className="split-trip-legs">
            <article>
              <header><span>A</span><div><h2>Pickup driver's leg</h2><p>{trip?.pickup_address || "Original pickup"} → {form.transfer_address || "transfer point"}</p></div></header>
              <div className="split-trip-leg-fact"><span>Driver</span><strong>{trip?.driver_name || `Current driver ${trip?.driver_id || "assigned"}`}</strong></div>
              <div className="split-trip-leg-fact"><span>Automatically calculated miles</span><strong>{routeLoading ? "Calculating…" : form.leg_a_miles ? `${miles(form.leg_a_miles)} mi` : "Select transfer location"}</strong></div>
              <dl className="split-trip-detail-list"><dt>Pickup appointment</dt><dd>{trip?.pickup_date || "—"} {trip?.pickuptime || ""}</dd><dt>Pickup reference</dt><dd>{trip?.pickup_refno || "—"}</dd><dt>Pickup instructions</dt><dd>{trip?.pickup_desc || "No pickup instructions recorded"}</dd></dl>
              <small>Leg A inherits the pickup, load, trailer, paperwork, appointments, and original trip instructions.</small>
            </article>
            <div className="split-trip-connector" aria-hidden="true"><i className="fa fa-exchange" /></div>
            <article>
              <header><span>B</span><div><h2>Replacement driver's leg</h2><p>{form.transfer_address || "Transfer point"} → {trip?.delivery_address || "final delivery"}</p></div></header>
              <label>Second driver<select name="leg_b_driver_id" value={form.leg_b_driver_id} onChange={change} required><option value="">Select replacement driver</option>{drivers.map(driver => <option key={driver.id} value={driver.id}>{driver.fname} {driver.lname}</option>)}</select></label>
              <div className="split-trip-leg-fact"><span>Automatically calculated miles</span><strong>{routeLoading ? "Calculating…" : form.leg_b_miles ? `${miles(form.leg_b_miles)} mi` : "Select transfer location"}</strong></div>
              <dl className="split-trip-detail-list"><dt>Delivery appointment</dt><dd>{trip?.deliver_date || trip?.delivery_date || "—"} {trip?.deliverytime || ""}</dd><dt>Delivery reference</dt><dd>{trip?.delivery_refno || "—"}</dd><dt>Delivery instructions</dt><dd>{trip?.delivery_desc || "No delivery instructions recorded"}</dd></dl>
              <small>Leg B inherits the transfer handoff, delivery address, paperwork, appointments, load, trailer, and final-delivery instructions.</small>
            </article>
          </div>

          <div className={`split-trip-mileage${mileageReady ? " is-valid" : " is-invalid"}`} aria-live="polite">
            <strong>Total leg miles: {miles(enteredTotal)}</strong>
            <span>{routeLoading ? "Calculating both truck-route segments…" : savedTotal > 0 ? `${miles(savedTotal)} mi original route · split route ${mileageDifference === 0 ? "matches" : `difference ${miles(Math.abs(mileageDifference))} mi due to transfer location`}` : "No original planned mileage is saved; calculated split mileage will be stored for both legs."}</span>
          </div>
          <label className="split-trip-note">Handoff instructions<textarea name="handoff_note" value={form.handoff_note} onChange={change} maxLength={500} rows={3} placeholder="HOS reason, trailer/seal exchange, yard contact, arrival window or other handoff instructions" /></label>

          <footer>
            <button type="button" className="btn btn-default" onClick={() => navigate(-1)} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>{saving ? "Creating Trip A and B…" : "Split into Trip A and B"}</button>
          </footer>
        </form>
      )}
    </div>
  );
}
