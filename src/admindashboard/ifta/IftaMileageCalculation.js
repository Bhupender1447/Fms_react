import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { GoogleMap, MarkerF, PolylineF, useJsApiLoader } from "@react-google-maps/api";
import { BASE_URL } from "../../config";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_LIBRARIES } from "../../mapConfig";
import { IftaFilterBar, IftaSubNav, KMS_PER_MILE, loadIftaFilters, toMiles } from "./iftaState";
import "./IftaTable.css";

const MAP_CENTER = { lat: 43.7, lng: -79.4 };

export default function IftaMileageCalculation() {
  const [filters, setFilters] = useState(loadIftaFilters);
  const [trucks, setTrucks] = useState([]);
  const [trips, setTrips] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deadheadEnabled, setDeadheadEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcResult, setCalcResult] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [newStopInputs, setNewStopInputs] = useState({});
  const [customLeg, setCustomLeg] = useState({ pickup_address: "", delivery_address: "", deadhead_kms: "" });
  const mapRef = useRef(null);

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    id: "isovia-google-maps-script",
    googleMapsApiKey: GOOGLE_MAPS_API_KEY || "missing-google-maps-api-key",
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}distanceapi/getMileageWorkspace`, {
        params: {
          period_mode: filters.period_mode,
          month: filters.month,
          quarter: filters.quarter,
          year: filters.year,
          from_date: filters.from_date,
          to_date: filters.to_date,
          truck_unit: filters.truck_unit || undefined,
        },
        withCredentials: true,
      });
      if (res.data?.status) {
        const loadedTrips = (res.data.trips || []).map((t) => ({
          ...t,
          stops: Array.isArray(t.stops) ? t.stops : [],
          actual_kms_input: String(t.actual_kms || t.estimated_kms || ""),
        }));
        setTrucks(res.data.trucks || []);
        setTrips(loadedTrips);
        setSelectedIds(loadedTrips.map((t) => t.trip_id));
      } else {
        toast.error(res.data?.message || "Failed to load IFTA mileage trips.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error loading IFTA mileage workspace.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const selectedTrips = trips.filter((t) => selectedIds.includes(t.trip_id));

  const toggleSelectAll = (checked) => {
    setSelectedIds(checked ? trips.map((t) => t.trip_id) : []);
  };

  const toggleOneTrip = (tripId) => {
    setSelectedIds((prev) =>
      prev.includes(tripId) ? prev.filter((id) => id !== tripId) : [...prev, tripId]
    );
  };

  const moveTrip = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= trips.length || fromIndex === toIndex) return;
    setTrips((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleDropTrip = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      return;
    }
    moveTrip(dragIdx, targetIdx);
    setDragIdx(null);
  };

  const handleAddStop = (tripId) => {
    const val = (newStopInputs[tripId] || "").trim();
    if (!val) return;
    setTrips((prev) =>
      prev.map((t) =>
        t.trip_id === tripId
          ? {
              ...t,
              stops: [
                ...(t.stops || []),
                { id: `local-${Date.now()}`, stoptype: "Intermediate Stop", location: val, address: val },
              ],
            }
          : t
      )
    );
    setNewStopInputs((prev) => ({ ...prev, [tripId]: "" }));
  };

  const handleUpdateStop = (tripId, stopIdx, value) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.trip_id === tripId
          ? {
              ...t,
              stops: (t.stops || []).map((s, idx) =>
                idx === stopIdx ? { ...s, address: value, location: value } : s
              ),
            }
          : t
      )
    );
  };

  const handleRemoveStop = (tripId, stopIdx) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.trip_id === tripId
          ? { ...t, stops: (t.stops || []).filter((_, idx) => idx !== stopIdx) }
          : t
      )
    );
  };

  const handleAddEmptyLeg = (e) => {
    e.preventDefault();
    if (!customLeg.pickup_address.trim() || !customLeg.delivery_address.trim()) {
      toast.warning("Enter both origin and destination addresses for the empty/deadhead leg.");
      return;
    }
    const legId = `EMPTY_${Date.now()}`;
    const newEmpty = {
      trip_id: legId,
      loadno: "DEADHEAD",
      truck_unit: filters.truck_unit || "Empty Move",
      driver_name: "Empty / Connecting Move",
      pickup_address: customLeg.pickup_address.trim(),
      delivery_address: customLeg.delivery_address.trim(),
      pickup_date: filters.from_date || new Date().toISOString().slice(0, 10),
      pickuptime: "",
      deliver_date: "",
      deliverytime: "",
      stops: [],
      is_empty: true,
      is_custom_stop: true,
      estimated_kms: Number(customLeg.deadhead_kms || 0),
      actual_kms_input: customLeg.deadhead_kms || "",
    };
    setTrips((prev) => [...prev, newEmpty]);
    setSelectedIds((prev) => [...prev, legId]);
    setCustomLeg({ pickup_address: "", delivery_address: "", deadhead_kms: "" });
  };

  const handleCalculateMileage = async () => {
    if (!selectedTrips.length) {
      toast.warning("Select at least one trip to calculate mileage.");
      return;
    }
    setCalculating(true);
    try {
      const payload = {
        truck_unit: filters.truck_unit || selectedTrips[0]?.truck_unit || "",
        from_date: filters.from_date,
        to_date: filters.to_date,
        include_connecting_empty: deadheadEnabled,
        save: true,
        reason: `Verified route sequence for ${filters.truck_unit || "Fleet"} (${filters.from_date} to ${filters.to_date})`,
        sequence: selectedTrips.map((t) => ({
          trip_id: t.trip_id,
          truck_id: t.truck_id,
          truck_unit: t.truck_unit,
          pickup_date: t.pickup_date,
          pickup_address: t.pickup_address,
          delivery_address: t.delivery_address,
          is_empty: Boolean(t.is_empty),
          is_custom_stop: Boolean(t.is_custom_stop),
          actual_kms: t.actual_kms_input ? Number(t.actual_kms_input) : null,
          stops: (t.stops || []).map((s) => ({
            address: s.address || s.location,
            location: s.location || s.address,
          })),
        })),
      };

      const res = await axios.post(`${BASE_URL}distanceapi/calculateMileage`, payload, { withCredentials: true });
      if (res.data?.status) {
        setCalcResult(res.data);
        toast.success(res.data.message || "Mileage calculated and saved to Final IFTA Report.");
        if (mapRef.current && window.google?.maps && Array.isArray(res.data.polylines) && res.data.polylines.length) {
          const bounds = new window.google.maps.LatLngBounds();
          let anyPt = false;
          res.data.polylines.forEach((pl) => {
            (pl.points || []).forEach((pt) => {
              if (pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lng))) {
                bounds.extend({ lat: Number(pt.lat), lng: Number(pt.lng) });
                anyPt = true;
              }
            });
          });
          if (anyPt) mapRef.current.fitBounds(bounds);
        }
      } else {
        toast.error(res.data?.message || "Failed to calculate IFTA mileage.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error calculating IFTA mileage.");
    } finally {
      setCalculating(false);
    }
  };

  const mapMarkers = [];
  if (calcResult?.polylines?.length) {
    calcResult.polylines.forEach((pl, idx) => {
      const pts = pl.points || [];
      if (pts.length >= 2) {
        mapMarkers.push({ position: pts[0], label: String(idx * 2 + 1), title: `${pl.label} (Start)` });
        mapMarkers.push({ position: pts[pts.length - 1], label: String(idx * 2 + 2), title: `${pl.label} (End)` });
      }
    });
  }

  return (
    <div className="content-wrapper p-3 p-md-4 ifta-container" style={{ minHeight: 540 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="mb-1">IFTA Mileage Calculation &amp; Route Sequencing</h2>
          <p className="text-muted mb-0">
            Select truck &amp; reporting period, drag-and-drop same-day trip sequence, manage intermediate/empty stops, verify GPS/odometer miles, and update the Final IFTA Report.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-success"
            disabled={calculating || !selectedTrips.length}
            onClick={handleCalculateMileage}
          >
            {calculating ? "Calculating..." : "Calculate Mileage & Update IFTA Report"}
          </button>
          <Link to="/ifta/report" className="btn btn-outline-primary">
            View Final IFTA Report →
          </Link>
        </div>
      </div>

      <IftaSubNav />
      <IftaFilterBar
        filters={filters}
        onChange={setFilters}
        trucks={trucks}
        onApply={loadWorkspace}
        loading={loading}
        actionLabel="Load Truck Trips"
      />

      <div className="row g-3">
        {/* Left: Scrollable Drag-and-Drop Trips & Stops Arrangement Panel */}
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <strong>Trip Sequence &amp; Stops ({selectedTrips.length}/{trips.length} selected)</strong>
                <div className="small text-muted">Drag rows or use ▲/▼ to fix trip order (especially same-date trips)</div>
              </div>
              <div className="d-flex align-items-center gap-3">
                <label className="small mb-0 d-flex align-items-center gap-1">
                  <input
                    type="checkbox"
                    checked={deadheadEnabled}
                    onChange={(e) => setDeadheadEnabled(e.target.checked)}
                  />
                  <span>Include Empty / Deadhead Connecting Miles</span>
                </label>
                <label className="small mb-0 d-flex align-items-center gap-1 fw-semibold">
                  <input
                    type="checkbox"
                    checked={trips.length > 0 && selectedIds.length === trips.length}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                  />
                  <span>Select All</span>
                </label>
              </div>
            </div>

            <div className="card-body p-2" style={{ maxHeight: 560, overflowY: "auto" }}>
              {loading ? (
                <div className="text-center text-muted py-4">Loading trips for period...</div>
              ) : trips.length === 0 ? (
                <div className="text-center text-muted py-4">No carrier trips found for this truck/period.</div>
              ) : (
                trips.map((trip, idx) => {
                  const checked = selectedIds.includes(trip.trip_id);
                  return (
                    <div
                      key={trip.trip_id}
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropTrip(idx)}
                      className={`border rounded p-2 mb-2 ${checked ? "border-primary bg-light" : "bg-white"}`}
                      style={{ cursor: "grab" }}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div className="d-flex align-items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            onChange={() => toggleOneTrip(trip.trip_id)}
                            aria-label={`Select trip ${trip.trip_id}`}
                          />
                          <div>
                            <div className="fw-bold">
                              #{idx + 1} · {trip.trip_id} {trip.loadno ? `(Load ${trip.loadno})` : ""}{" "}
                              {trip.is_empty && <span className="badge bg-warning text-dark">Empty / Deadhead</span>}
                              {trip.verified && <span className="badge bg-success ms-1">Verified</span>}
                            </div>
                            <div className="small text-muted">
                              Truck: <strong>{trip.truck_unit}</strong> · Driver: <strong>{trip.driver_name}</strong>
                            </div>
                            <div className="small mt-1">
                              <span className="text-success fw-semibold">Pickup:</span> {trip.pickup_address} ({trip.pickup_date} {trip.pickuptime || ""})
                            </div>
                            <div className="small">
                              <span className="text-danger fw-semibold">Delivery:</span> {trip.delivery_address} ({trip.deliver_date || "—"} {trip.deliverytime || ""})
                            </div>
                          </div>
                        </div>

                        <div className="d-flex flex-column align-items-end gap-1">
                          <div className="btn-group btn-group-sm">
                            <button type="button" className="btn btn-outline-secondary" onClick={() => moveTrip(idx, idx - 1)} disabled={idx === 0} title="Move Up">▲</button>
                            <button type="button" className="btn btn-outline-secondary" onClick={() => moveTrip(idx, idx + 1)} disabled={idx === trips.length - 1} title="Move Down">▼</button>
                          </div>
                          <div className="small text-end">
                            Est: <strong>{toMiles(trip.estimated_kms)} mi</strong> ({trip.estimated_kms || 0} km)
                          </div>
                          <div className="input-group input-group-sm" style={{ width: 145 }}>
                            <span className="input-group-text">Act km</span>
                            <input
                              type="number"
                              step="0.1"
                              className="form-control"
                              value={trip.actual_kms_input}
                              placeholder="GPS/ELD"
                              onChange={(e) =>
                                setTrips((prev) =>
                                  prev.map((row) =>
                                    row.trip_id === trip.trip_id ? { ...row, actual_kms_input: e.target.value } : row
                                  )
                                )
                              }
                            />
                          </div>
                        </div>
                      </div>

                      {/* Intermediate Stops Editor */}
                      <div className="mt-2 ps-4">
                        {(trip.stops || []).map((st, sIdx) => (
                          <div className="input-group input-group-sm mb-1" key={st.id || sIdx}>
                            <span className="input-group-text">Stop {sIdx + 1}</span>
                            <input
                              type="text"
                              className="form-control"
                              value={st.address || st.location || ""}
                              onChange={(e) => handleUpdateStop(trip.trip_id, sIdx, e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleRemoveStop(trip.trip_id, sIdx)}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <div className="input-group input-group-sm">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Add intermediate stop (e.g. Detroit, MI)..."
                            value={newStopInputs[trip.trip_id] || ""}
                            onChange={(e) => setNewStopInputs((p) => ({ ...p, [trip.trip_id]: e.target.value }))}
                          />
                          <button type="button" className="btn btn-outline-primary" onClick={() => handleAddStop(trip.trip_id)}>
                            + Add Stop
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Add Empty / Deadhead Leg Form */}
              <form onSubmit={handleAddEmptyLeg} className="border-top pt-2 mt-2">
                <div className="small fw-semibold mb-1">+ Add Empty / Deadhead Connecting Leg</div>
                <div className="row g-1">
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="From yard / previous delivery"
                      value={customLeg.pickup_address}
                      onChange={(e) => setCustomLeg((p) => ({ ...p, pickup_address: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="To next pickup / yard"
                      value={customLeg.delivery_address}
                      onChange={(e) => setCustomLeg((p) => ({ ...p, delivery_address: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-2">
                    <button type="submit" className="btn btn-sm btn-outline-warning w-100">Add Empty</button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right: Interactive Combined Route Map + Jurisdiction Output */}
        <div className="col-lg-6">
          <div className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <strong>Interactive Combined Route Map</strong>
              <span className="small text-muted">Blue: Loaded Trips · Orange: Empty / Deadhead</span>
            </div>
            <div className="card-body p-0" style={{ height: 340 }}>
              {mapsLoaded ? (
                <GoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={MAP_CENTER}
                  zoom={5}
                  onLoad={(m) => {
                    mapRef.current = m;
                  }}
                >
                  {(calcResult?.polylines || []).map((pl, idx) => (
                    <PolylineF
                      key={idx}
                      path={pl.points || []}
                      options={{
                        strokeColor: pl.type === "EMPTY_DEADHEAD" ? "#fd7e14" : "#0d6efd",
                        strokeOpacity: 0.9,
                        strokeWeight: pl.type === "EMPTY_DEADHEAD" ? 4 : 5,
                      }}
                    />
                  ))}
                  {mapMarkers.map((mk, i) => (
                    <MarkerF key={i} position={mk.position} label={mk.label} title={mk.title} />
                  ))}
                </GoogleMap>
              ) : (
                <div className="p-4 text-center text-muted">Loading Interactive Map...</div>
              )}
            </div>
          </div>

          {calcResult && (
            <div className="card border-success">
              <div className="card-header bg-success text-white d-flex justify-content-between align-items-center">
                <strong>Verified Mileage Calculation Result (Run #{calcResult.run_id})</strong>
                <span>{toMiles(calcResult.totals?.actual_kms)} mi / {calcResult.totals?.actual_kms} km</span>
              </div>
              <div className="card-body">
                {calcResult.warnings?.length > 0 && (
                  <div className="alert alert-warning py-2 small">{calcResult.warnings.join(" ")}</div>
                )}
                <div className="row g-2 mb-3 text-center">
                  <div className="col-3">
                    <div className="border rounded p-2">
                      <div className="small text-muted">Loaded</div>
                      <strong>{toMiles(calcResult.totals?.loaded_kms)} mi</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="border rounded p-2">
                      <div className="small text-muted">Empty / Deadhead</div>
                      <strong>{toMiles(calcResult.totals?.empty_deadhead_kms)} mi</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="border rounded p-2">
                      <div className="small text-muted">Estimated</div>
                      <strong>{toMiles(calcResult.totals?.estimated_kms)} mi</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="border rounded p-2">
                      <div className="small text-muted">Actual Verified</div>
                      <strong className="text-success">{toMiles(calcResult.totals?.actual_kms)} mi</strong>
                    </div>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-sm table-bordered mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>State / Province</th>
                        <th>Country</th>
                        <th>Loaded (mi)</th>
                        <th>Empty (mi)</th>
                        <th>Total Miles</th>
                        <th>Total KMs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(calcResult.jurisdictions || []).map((j) => (
                        <tr key={j.jurisdiction}>
                          <td className="fw-semibold">{j.name} ({j.jurisdiction})</td>
                          <td>{j.country}</td>
                          <td>{(Number(j.loaded_kms || 0) / KMS_PER_MILE).toFixed(2)}</td>
                          <td>{(Number(j.empty_kms || 0) / KMS_PER_MILE).toFixed(2)}</td>
                          <td className="fw-bold">{j.total_miles}</td>
                          <td>{j.total_kms}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
