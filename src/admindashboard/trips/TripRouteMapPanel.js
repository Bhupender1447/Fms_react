import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { GoogleMap, MarkerF, PolylineF, useJsApiLoader } from "@react-google-maps/api";
import { BASE_URL } from "../../config";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_LIBRARIES } from "../../mapConfig";
import MapService from "../../services/MapService";

const DEFAULT_CENTER = { lat: 43.710513, lng: -79.828695 };

export default function TripRouteMapPanel({ selectedTrip, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [markers, setMarkers] = useState([]);
  const [routePath, setRoutePath] = useState([]);
  const [distanceText, setDistanceText] = useState("");
  const mapRef = useRef(null);

  const { isLoaded } = useJsApiLoader({
    id: "isovia-google-maps-script",
    googleMapsApiKey: GOOGLE_MAPS_API_KEY || "missing-google-maps-api-key",
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const tripKey = selectedTrip?.tmsTriptId || selectedTrip?.id;

  const loadTripRoute = useCallback(async () => {
    if (!tripKey) return;
    setLoading(true);
    setError("");
    setRoutePath([]);
    setMarkers([]);
    setDistanceText("");

    try {
      const res = await axios.get(`${BASE_URL}api/trip/${encodeURIComponent(tripKey)}`, {
        withCredentials: true,
      });
      const data = res.data?.data || selectedTrip;
      setDetail(data);

      const originAddr = data?.pickup_address || selectedTrip?.pickup_address;
      const destAddr = data?.delivery_address || selectedTrip?.delivery_address;
      if (!originAddr || !destAddr) {
        setError("Pickup or delivery address is missing for this trip.");
        return;
      }

      const originGeo = data.origin_coords || (await MapService.geocode(originAddr));
      const destGeo = data.destination_coords || (await MapService.geocode(destAddr));
      const stops = Array.isArray(data.stops) ? data.stops : [];

      const stopPoints = [];
      for (let i = 0; i < stops.length; i += 1) {
        const st = stops[i];
        const addr = st.full_address || st.address1 || st.location;
        if (st.coords && Number.isFinite(Number(st.coords.lat))) {
          stopPoints.push({
            lat: Number(st.coords.lat),
            lng: Number(st.coords.lng),
            label: `S${i + 1}`,
            title: `${st.stoptype || "Stop"}: ${addr || ""}`,
          });
        } else if (addr) {
          try {
            const g = await MapService.geocode(addr);
            if (g && Number.isFinite(Number(g.lat))) {
              stopPoints.push({
                lat: Number(g.lat),
                lng: Number(g.lng),
                label: `S${i + 1}`,
                title: `${st.stoptype || "Stop"}: ${addr}`,
              });
            }
          } catch {
            // Skip unresolvable intermediate stop without blocking trip route
          }
        }
      }

      const origin = {
        lat: Number(originGeo.lat),
        lng: Number(originGeo.lng),
        label: "P",
        title: `Pickup: ${originAddr}`,
      };
      const dest = {
        lat: Number(destGeo.lat),
        lng: Number(destGeo.lng),
        label: "D",
        title: `Delivery: ${destAddr}`,
      };

      const allMarkers = [origin, ...stopPoints, dest];
      setMarkers(allMarkers);

      const savedRoute = data?.saved_route;
      if (savedRoute && savedRoute.is_route_locked && Array.isArray(savedRoute.route_geometry) && savedRoute.route_geometry.length >= 2) {
        const restoredPath = MapService.parseRoutePath(savedRoute.route_geometry);
        setRoutePath(restoredPath.length >= 2 ? restoredPath : allMarkers.map((m) => ({ lat: m.lat, lng: m.lng })));
        setDistanceText(`${savedRoute.planned_miles || 0} mi (${savedRoute.planned_kms || 0} km) · Saved Route`);
        return;
      }

      const truckId = data.truck_id || selectedTrip?.truck_id || null;
      const routeRes = await MapService.getRoute(
        { lat: origin.lat, lng: origin.lng, address: originAddr },
        { lat: dest.lat, lng: dest.lng, address: destAddr },
        stopPoints.map((s) => ({ lat: s.lat, lng: s.lng, address: s.title })),
        truckId ? { type: "truck", id: truckId } : { type: "car" },
        "fast",
        true,
        {
          countryRestriction: data.default_country_restriction || undefined,
        }
      );

      const parsedPath = MapService.parseRoutePath(routeRes?.path);
      if (parsedPath.length >= 2) {
        setRoutePath(parsedPath);
      } else {
        setRoutePath(allMarkers.map((m) => ({ lat: m.lat, lng: m.lng })));
      }
      if (routeRes?.distanceMiles || routeRes?.distanceKms) {
        setDistanceText(`${routeRes.distanceMiles || 0} mi (${routeRes.distanceKms || 0} km)`);
      }
    } catch (err) {
      setError(err.message || "Could not load synchronized trip route.");
    } finally {
      setLoading(false);
    }
  }, [tripKey, selectedTrip]);

  useEffect(() => {
    loadTripRoute();
  }, [loadTripRoute]);

  useEffect(() => {
    if (!mapRef.current || !window.google?.maps) return;
    if (!markers.length && !routePath.length) return;
    const bounds = new window.google.maps.LatLngBounds();
    markers.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
    routePath.forEach((p, idx) => {
      if (idx % 10 === 0) bounds.extend(p);
    });
    mapRef.current.fitBounds(bounds);
  }, [markers, routePath]);

  if (!selectedTrip) {
    return null;
  }

  const active = detail || selectedTrip;
  const stops = Array.isArray(active.stops) ? active.stops : [];

  return (
    <div className="box box-primary mb-3" data-testid="trip-sync-map-panel">
      <div className="box-header with-border d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h3 className="box-title mb-0">
            Synchronized Trip Map — {active.customer_orderno || active.loadno || active.tmsTriptId}
          </h3>
          <div className="small text-muted">
            Trip ID: <strong>{active.tmsTriptId || active.id}</strong> · Driver:{" "}
            <strong>{active.driver_name || selectedTrip.driver_name || "Unassigned"}</strong> · Truck:{" "}
            <strong>{active.truck_number || selectedTrip.truck_number || active.truckunitnumber || "—"}</strong>
            {distanceText ? ` · Route Distance: ${distanceText}` : ""}
          </div>
        </div>
        <div className="d-flex gap-2">
          {active.tmsTriptId && (
            <Link to={`/tripviewer/${active.tmsTriptId}`} className="btn btn-sm btn-outline-primary">
              Full Trip Viewer
            </Link>
          )}
          {onClose && (
            <button type="button" className="btn btn-sm btn-default" onClick={onClose}>
              Hide Map
            </button>
          )}
        </div>
      </div>

      <div className="box-body">
        <div className="row g-3">
          <div className="col-md-4">
            <div className="p-2 border rounded bg-light h-100" style={{ maxHeight: 340, overflowY: "auto" }}>
              <div className="mb-2">
                <span className="badge bg-success me-1">P</span>
                <strong>Pickup</strong>
                <div className="small">{active.pickup_address || "—"}</div>
                <div className="small text-muted">
                  Date/Time: <strong>{active.pickup_date ? String(active.pickup_date).slice(0, 10) : "—"}</strong>{" "}
                  {active.pickuptime || ""}
                </div>
              </div>

              {stops.map((st, idx) => (
                <div className="mb-2 ps-2 border-start border-warning" key={st.id || idx}>
                  <span className="badge bg-warning text-dark me-1">S{idx + 1}</span>
                  <strong>{st.stoptype || "Intermediate Stop"}</strong>
                  <div className="small">{st.full_address || st.location || st.address1 || "—"}</div>
                </div>
              ))}

              <div className="mb-2">
                <span className="badge bg-danger me-1">D</span>
                <strong>Delivery</strong>
                <div className="small">{active.delivery_address || "—"}</div>
                <div className="small text-muted">
                  Date/Time:{" "}
                  <strong>
                    {active.deliver_date || active.delivery_date
                      ? String(active.deliver_date || active.delivery_date).slice(0, 10)
                      : "—"}
                  </strong>{" "}
                  {active.deliverytime || ""}
                </div>
              </div>

              {loading && <div className="small text-primary mt-2">Calculating synchronized route...</div>}
              {error && <div className="small text-danger mt-2">{error}</div>}
            </div>
          </div>

          <div className="col-md-8">
            <div style={{ height: 340, width: "100%", border: "1px solid #dee2e6", borderRadius: 6, overflow: "hidden" }}>
              {isLoaded ? (
                <GoogleMap
                  mapContainerStyle={{ width: "100%", height: "100%" }}
                  center={markers[0] ? { lat: markers[0].lat, lng: markers[0].lng } : DEFAULT_CENTER}
                  zoom={6}
                  onLoad={(map) => {
                    mapRef.current = map;
                  }}
                >
                  {routePath.length >= 2 && (
                    <PolylineF
                      path={routePath}
                      options={{ strokeColor: "#0055ff", strokeOpacity: 0.9, strokeWeight: 5 }}
                    />
                  )}
                  {markers.map((m, i) => (
                    <MarkerF
                      key={`${m.label}-${i}`}
                      position={{ lat: m.lat, lng: m.lng }}
                      label={m.label}
                      title={m.title}
                    />
                  ))}
                </GoogleMap>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100 text-muted small">
                  {loading ? "Loading trip route map..." : "Interactive Map ready"}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
