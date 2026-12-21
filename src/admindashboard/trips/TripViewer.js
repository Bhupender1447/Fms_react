import React, { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import { useParams, Link } from "react-router-dom";
import { GoogleMap, PolylineF, MarkerF, useJsApiLoader } from '@react-google-maps/api';
import { toast } from 'react-toastify';
import MapService from "../../services/MapService";
import { BASE_URL } from "../../config";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_LIBRARIES } from "../../mapConfig";
import "bootstrap/dist/css/bootstrap.min.css";
import DeadheadMileage from './DeadheadMileage';

const containerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '560px',
  borderRadius: '8px',
};

const defaultCenter = {
  lat: 43.710513,
  lng: -79.828695
};

const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const sampleRoute = (path, maxPoints = 10) => {
  if (path.length <= maxPoints) return path;
  const count = Math.max(2, maxPoints);
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const distance = (left, right) => {
    const latDelta = toRadians(right.lat - left.lat);
    const lngDelta = toRadians(right.lng - left.lng);
    const a = Math.sin(latDelta / 2) ** 2
      + Math.cos(toRadians(left.lat)) * Math.cos(toRadians(right.lat)) * Math.sin(lngDelta / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  const cumulative = [0];
  for (let index = 1; index < path.length; index += 1) cumulative.push(cumulative[index - 1] + distance(path[index - 1], path[index]));
  const totalDistance = cumulative[cumulative.length - 1];
  if (!totalDistance) return Array.from({ length: count }, (_, index) => path[Math.round(index * (path.length - 1) / (count - 1))]);
  return Array.from({ length: count }, (_, sampleIndex) => {
    const targetDistance = totalDistance * sampleIndex / (count - 1);
    let closestIndex = 0;
    for (let index = 1; index < cumulative.length; index += 1) {
      if (Math.abs(cumulative[index] - targetDistance) < Math.abs(cumulative[closestIndex] - targetDistance)) closestIndex = index;
    }
    return path[closestIndex];
  });
};

const TripViewer = () => {
  const { tripId } = useParams();
  const [error, setError] = useState(null);
  const [tripDetail, setTripDetail] = useState(null);
  const [originInfo, setOriginInfo] = useState(null);
  const [destInfo, setDestInfo] = useState(null);
  const [orderedStops, setOrderedStops] = useState([]);
  const [newStopText, setNewStopText] = useState('');
  const [addingStop, setAddingStop] = useState(false);

  const [routePath, setRoutePath] = useState([]);
  const [markers, setMarkers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSavingRoute, setIsSavingRoute] = useState(false);

  const [provider, setProvider] = useState('milemaker');
  const [routeChoice, setRouteChoice] = useState('fast');
  const [countryRestriction, setCountryRestriction] = useState('AUTO');
  const [tripScope, setTripScope] = useState('UNKNOWN');
  const [routeOptions, setRouteOptions] = useState([]);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [savedRouteMeta, setSavedRouteMeta] = useState(null);
  const [borderConfirmed, setBorderConfirmed] = useState(false);

  const [truckId, setTruckId] = useState(null);
  const [conditions, setConditions] = useState(null);
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [conditionsLoading, setConditionsLoading] = useState(false);
  const [conditionsError, setConditionsError] = useState('');
  const [plannedDepartureAt, setPlannedDepartureAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [weatherAssessment, setWeatherAssessment] = useState(null);
  const [weatherAssessmentLoading, setWeatherAssessmentLoading] = useState(false);
  const [weatherAssessmentError, setWeatherAssessmentError] = useState('');
  const [routeDurationSeconds, setRouteDurationSeconds] = useState(0);

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'isovia-google-maps-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY || 'missing-google-maps-api-key',
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const mapRef = useRef(null);
  const polylineRef = useRef(null);

  const fitBounds = useCallback((map, path, markList) => {
    if (!map || !window.google || !window.google.maps) return;
    const bounds = new window.google.maps.LatLngBounds();
    let hasPoints = false;
    if (path && path.length > 0) {
      const step = Math.max(1, Math.floor(path.length / 200));
      for (let i = 0; i < path.length; i += step) {
        bounds.extend(path[i]);
        hasPoints = true;
      }
      bounds.extend(path[path.length - 1]);
    }
    if (markList && markList.length > 0) {
      markList.forEach(m => {
        bounds.extend({ lat: m.lat, lng: m.lng });
        hasPoints = true;
      });
    }
    if (hasPoints) {
      map.fitBounds(bounds);
    }
  }, []);

  const drawPolylineOnMap = useCallback((map, path, currentProvider) => {
    if (!map || !window.google || !window.google.maps) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (path && path.length > 0) {
      const polyline = new window.google.maps.Polyline({
        path: path,
        geodesic: true,
        strokeColor: currentProvider === 'milemaker' ? '#28a745' : '#0055ff',
        strokeOpacity: 0.85,
        strokeWeight: 6,
        map: map
      });
      polylineRef.current = polyline;
    }
  }, []);

  const onLoadMap = useCallback((map) => {
    mapRef.current = map;
    if (routePath && routePath.length > 0) {
      drawPolylineOnMap(map, routePath, provider);
      fitBounds(map, routePath, markers);
    } else if (markers && markers.length > 0) {
      fitBounds(map, [], markers);
    }
  }, [routePath, markers, provider, drawPolylineOnMap, fitBounds]);

  useEffect(() => {
    if (mapRef.current) {
      drawPolylineOnMap(mapRef.current, routePath, provider);
      if (routePath.length > 0 || markers.length > 0) {
        fitBounds(mapRef.current, routePath, markers);
      }
    }
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [routePath, markers, provider, drawPolylineOnMap, fitBounds]);

  const calculateRouteOptions = useCallback(async ({
    origin,
    destination,
    stops,
    activeProvider,
    activeChoice,
    activeRestriction,
    activeTruckId,
    allowBorder = false,
    departureInput,
  }) => {
    setIsCalculating(true);
    setError(null);
    try {
      const waypoints = stops
        .filter((s) => Number.isFinite(Number(s.coords?.lat)) && Number.isFinite(Number(s.coords?.lng)))
        .map((s) => ({
          lat: Number(s.coords.lat),
          lng: Number(s.coords.lng),
          address: s.full_address || s.location || s.address1,
          country: s.country || undefined,
        }));

      const resolvedRestriction = activeRestriction === 'AUTO' ? undefined : activeRestriction;
      let routeResult;
      try {
        const vehicleProfile = activeProvider === 'milemaker' ? { type: 'truck', id: activeTruckId } : { type: 'car' };
        routeResult = await MapService.getRoute(
          origin,
          destination,
          waypoints,
          vehicleProfile,
          activeChoice,
          true,
          { countryRestriction: resolvedRestriction, allowBorderCrossing: allowBorder }
        );
      } catch (primaryErr) {
        if (activeProvider === 'milemaker') {
          routeResult = await MapService.getRoute(
            origin,
            destination,
            waypoints,
            { type: 'car' },
            activeChoice,
            true,
            { countryRestriction: resolvedRestriction, allowBorderCrossing: allowBorder }
          );
          setProvider('google');
        } else {
          throw primaryErr;
        }
      }

      if (routeResult.tripScope) setTripScope(routeResult.tripScope);
      if (routeResult.countryRestriction && activeRestriction === 'AUTO') {
        setCountryRestriction(routeResult.countryRestriction);
      }

      const primaryOption = {
        id: 'primary',
        label: routeResult.label || 'Recommended Domestic / Truck Route',
        distance: routeResult.distance || 0,
        distanceMiles: routeResult.distanceMiles || 0,
        distanceKms: routeResult.distanceKms || 0,
        duration: routeResult.duration || 0,
        durationText: routeResult.durationText || '',
        tolls: routeResult.tolls || { tollAvailable: false },
        countries: routeResult.countries || [],
        jurisdictions: routeResult.jurisdictions || [],
        stateMileage: routeResult.stateBreakdown || routeResult.stateMileage || [],
        crossesInternationalBorder: Boolean(routeResult.crossesInternationalBorder),
        matchesCountryRestriction: routeResult.matchesCountryRestriction !== false,
        requiresBorderConfirmation: Boolean(routeResult.requiresBorderConfirmation),
        path: MapService.parseRoutePath(routeResult.path),
      };

      const alts = Array.isArray(routeResult.alternatives)
        ? routeResult.alternatives.map((a, idx) => ({
            ...a,
            id: a.id || `alt-${idx + 1}`,
            stateMileage: a.stateBreakdown || a.stateMileage || [],
            path: MapService.parseRoutePath(a.path),
          }))
        : [];

      const allOpts = [primaryOption, ...alts].filter((o) => o.path && o.path.length >= 2);
      if (allOpts.length === 0) {
        throw new Error('Road route geometry is unavailable or invalid.');
      }

      setRouteOptions(allOpts);
      setSelectedOptionIndex(0);
      setRoutePath(allOpts[0].path);
      setMarkers([origin, ...waypoints, destination]);
      setBorderConfirmed(false);

      const dur = Number(allOpts[0].duration || 0);
      setRouteDurationSeconds(Number.isFinite(dur) ? dur : 0);

      if (departureInput) {
        setWeatherAssessmentLoading(true);
        try {
          const weather = await MapService.assessRouteWeather(
            sampleRoute(allOpts[0].path),
            new Date(departureInput).toISOString(),
            Number.isFinite(dur) ? dur : 0
          );
          setWeatherAssessment(weather);
        } catch (weatherErr) {
          setWeatherAssessmentError(weatherErr.message || 'Weather forecast could not be checked.');
        } finally {
          setWeatherAssessmentLoading(false);
        }
      }
    } finally {
      setIsCalculating(false);
    }
  }, []);

  const loadTripAndSavedRoute = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      setConditions(null);
      setConditionsOpen(false);
      setConditionsError('');
      setWeatherAssessment(null);
      setWeatherAssessmentError('');
      setRouteDurationSeconds(0);

      const response = await axios.get(`${BASE_URL}api/trip/${encodeURIComponent(tripId)}`, {
        withCredentials: true,
      });
      if (response.data && response.data.status === 'error') {
        throw new Error(response.data.message || "Trip not found.");
      }
      const tripData = response.data.data || response.data;
      if (!tripData || tripData.status === 'error') {
        throw new Error(tripData?.message || "Trip not found.");
      }
      setTripDetail(tripData);

      const departureCandidates = [tripData.pickup_datetime, tripData.departure_time, tripData.pickup_date, tripData.pickupdate];
      const departureInput = departureCandidates.map(toLocalDateTimeInput).find(Boolean) || toLocalDateTimeInput(new Date());
      setPlannedDepartureAt(departureInput);
      const assignedTruck = tripData.truck_id || tripData.truckId || tripData.truckid || tripData.truck?.id || null;
      setTruckId(assignedTruck);

      const originAddress = tripData.pickup_address || tripData.origin;
      if (!tripData.origin_coords && !originAddress) {
        throw new Error("Trip origin address is missing.");
      }
      const originCoords = tripData.origin_coords
        ? tripData.origin_coords
        : await MapService.geocode(originAddress);

      const destAddress = tripData.delivery_address || tripData.destination;
      if (!tripData.destination_coords && !destAddress) {
        throw new Error("Trip destination address is missing.");
      }
      const destCoords = tripData.destination_coords
        ? tripData.destination_coords
        : await MapService.geocode(destAddress);

      const originObj = {
        lat: parseFloat(originCoords.lat),
        lng: parseFloat(originCoords.lng),
        address: originAddress,
      };
      const destObj = {
        lat: parseFloat(destCoords.lat),
        lng: parseFloat(destCoords.lng),
        address: destAddress,
      };
      setOriginInfo(originObj);
      setDestInfo(destObj);

      const resolvedStops = [];
      if (Array.isArray(tripData.stops)) {
        for (const st of tripData.stops) {
          const stopAddr = st.full_address || st.location || st.address1;
          let coords = st.coords;
          if ((!coords || !Number.isFinite(Number(coords.lat))) && stopAddr) {
            try {
              coords = await MapService.geocode(stopAddr);
            } catch {
              coords = null;
            }
          }
          resolvedStops.push({
            ...st,
            full_address: stopAddr,
            coords: coords && Number.isFinite(Number(coords.lat))
              ? { lat: parseFloat(coords.lat), lng: parseFloat(coords.lng) }
              : null,
          });
        }
      }
      setOrderedStops(resolvedStops);

      if (tripData.trip_scope) setTripScope(tripData.trip_scope);
      const saved = tripData.saved_route;
      if (saved && saved.is_route_locked && Array.isArray(saved.route_geometry) && saved.route_geometry.length >= 2) {
        const restoredPath = MapService.parseRoutePath(saved.route_geometry);
        const restoredOpt = {
          id: 'saved-route',
          label: saved.selected_route_label || 'Saved Route',
          distance: saved.distance_meters || 0,
          distanceMiles: saved.planned_miles || 0,
          distanceKms: saved.planned_kms || 0,
          duration: saved.duration_seconds || 0,
          durationText: saved.duration_text || '',
          tolls: saved.estimated_tolls || { tollAvailable: false },
          countries: saved.countries || [],
          jurisdictions: saved.jurisdictions || [],
          crossesInternationalBorder: (saved.countries || []).length > 1,
          matchesCountryRestriction: true,
          requiresBorderConfirmation: false,
          path: restoredPath,
        };
        const alts = Array.isArray(saved.alternatives)
          ? saved.alternatives.map((a, idx) => ({
              ...a,
              id: a.id || `saved-alt-${idx}`,
              path: MapService.parseRoutePath(a.path),
            }))
          : [];
        setSavedRouteMeta(saved);
        setProvider(saved.provider === 'milemaker_truck' || saved.provider === 'ptv_truck' ? 'milemaker' : 'google');
        setRouteChoice(saved.route_choice || 'fast');
        setCountryRestriction(saved.country_restriction || tripData.default_country_restriction || 'AUTO');
        setBorderConfirmed(Boolean(saved.border_confirmed));
        setRouteOptions([restoredOpt, ...alts]);
        setSelectedOptionIndex(0);
        setRoutePath(restoredPath);
        const stopWps = resolvedStops
          .filter((s) => s.coords)
          .map((s) => ({ lat: s.coords.lat, lng: s.coords.lng }));
        setMarkers([originObj, ...stopWps, destObj]);
        setRouteDurationSeconds(Number(saved.duration_seconds || 0));
      } else {
        const initialRestriction = tripData.default_country_restriction || 'AUTO';
        setCountryRestriction(initialRestriction);
        await calculateRouteOptions({
          origin: originObj,
          destination: destObj,
          stops: resolvedStops,
          activeProvider: provider,
          activeChoice: routeChoice,
          activeRestriction: initialRestriction,
          activeTruckId: assignedTruck,
          allowBorder: false,
          departureInput,
        });
      }
    } catch (err) {
      console.error("Error loading trip map:", err);
      setRoutePath([]);
      setError(err);
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  useEffect(() => {
    if (tripId) {
      loadTripAndSavedRoute();
    }
  }, [tripId, loadTripAndSavedRoute]);

  const handleSelectOption = (idx) => {
    const opt = routeOptions[idx];
    if (!opt) return;
    setSelectedOptionIndex(idx);
    setRoutePath(opt.path || []);
    setRouteDurationSeconds(Number(opt.duration || 0));
    setBorderConfirmed(false);
  };

  const handleRecalculate = async () => {
    if (!originInfo || !destInfo) return;
    try {
      await calculateRouteOptions({
        origin: originInfo,
        destination: destInfo,
        stops: orderedStops,
        activeProvider: provider,
        activeChoice: routeChoice,
        activeRestriction: countryRestriction,
        activeTruckId: truckId,
        allowBorder: countryRestriction === 'CA,US',
        departureInput: plannedDepartureAt,
      });
      toast.info("Route options updated. Click 'Save Route & Stops' to persist your selection.");
    } catch (err) {
      toast.error(err.message || "Could not calculate route options.");
    }
  };

  const handleAddIntermediateStop = async () => {
    const addr = newStopText.trim();
    if (!addr) return;
    setAddingStop(true);
    try {
      const geo = await MapService.geocode(addr);
      const newStop = {
        stoptype: 'Stop',
        location: addr,
        address1: addr,
        country: /canada|,\s*(ON|MB|AB|BC|QC|SK|NB|NS|PE|NL)\b/i.test(addr) ? 'Canada' : 'USA',
        full_address: addr,
        coords: { lat: parseFloat(geo.lat), lng: parseFloat(geo.lng) },
      };
      const updatedStops = [...orderedStops, newStop];
      setOrderedStops(updatedStops);
      setNewStopText('');
      if (originInfo && destInfo) {
        await calculateRouteOptions({
          origin: originInfo,
          destination: destInfo,
          stops: updatedStops,
          activeProvider: provider,
          activeChoice: routeChoice,
          activeRestriction: countryRestriction,
          activeTruckId: truckId,
          allowBorder: countryRestriction === 'CA,US',
          departureInput: plannedDepartureAt,
        });
      }
      toast.success("Stop added to route sequence. Save Route & Stops to lock it.");
    } catch (err) {
      toast.error(err.message || "Could not geocode the intermediate stop.");
    } finally {
      setAddingStop(false);
    }
  };

  const moveStop = (index, delta) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= orderedStops.length) return;
    const copy = [...orderedStops];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setOrderedStops(copy);
  };

  const removeStop = (index) => {
    setOrderedStops((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveSelectedRoute = async () => {
    const chosen = routeOptions[selectedOptionIndex];
    if (!chosen || !chosen.path || chosen.path.length < 2) {
      toast.error("Calculate a valid route before saving.");
      return;
    }
    if (chosen.requiresBorderConfirmation && !borderConfirmed) {
      toast.warning("Please check the border-crossing confirmation box before saving this international shortcut.");
      return;
    }

    setIsSavingRoute(true);
    try {
      const res = await MapService.saveTripRoute({
        tms_trip_id: tripDetail?.tmsTriptId || tripId,
        trip_scope: tripScope,
        country_restriction: countryRestriction === 'AUTO' ? (tripScope === 'CA_DOMESTIC' ? 'CA' : tripScope === 'US_DOMESTIC' ? 'US' : 'CA,US') : countryRestriction,
        provider: provider === 'milemaker' ? 'milemaker_truck' : 'google_routes',
        selected_route_label: chosen.label,
        route_choice: routeChoice,
        include_tolls: true,
        allow_border_crossing: Boolean(chosen.crossesInternationalBorder),
        border_confirmed: Boolean(!chosen.requiresBorderConfirmation || borderConfirmed),
        origin: originInfo,
        destination: destInfo,
        stops: orderedStops,
        replace_stops: true,
        waypoints: orderedStops.filter((s) => s.coords).map((s) => ({
          lat: s.coords.lat,
          lng: s.coords.lng,
          address: s.full_address || s.location,
        })),
        route_geometry: chosen.path,
        distance_meters: chosen.distance,
        planned_miles: chosen.distanceMiles,
        planned_kms: chosen.distanceKms,
        duration_seconds: chosen.duration,
        duration_text: chosen.durationText,
        estimated_tolls: chosen.tolls,
        countries: chosen.countries,
        jurisdictions: chosen.jurisdictions,
        alternatives: routeOptions.filter((_, idx) => idx !== selectedOptionIndex),
        is_route_locked: true,
      });

      if (res.saved_route) {
        setSavedRouteMeta(res.saved_route);
      }
      if (Array.isArray(res.stops)) {
        setOrderedStops(res.stops.map((st) => ({
          ...st,
          full_address: st.location || st.address1,
          coords: (Number.isFinite(Number(st.lat)) && Number.isFinite(Number(st.lng)))
            ? { lat: Number(st.lat), lng: Number(st.lng) }
            : null,
        })));
      }
      toast.success("Selected route and ordered intermediate stops saved permanently.");
    } catch (err) {
      toast.error(err.message || "Failed to save trip route.");
    } finally {
      setIsSavingRoute(false);
    }
  };

  const reassessWeather = useCallback(async () => {
    if (routePath.length < 2 || !plannedDepartureAt) return;
    setWeatherAssessmentLoading(true);
    setWeatherAssessmentError('');
    try {
      const assessment = await MapService.assessRouteWeather(
        sampleRoute(routePath),
        new Date(plannedDepartureAt).toISOString(),
        routeDurationSeconds
      );
      setWeatherAssessment(assessment);
    } catch (weatherErr) {
      setWeatherAssessmentError(weatherErr.message || 'Weather forecast could not be checked.');
    } finally {
      setWeatherAssessmentLoading(false);
    }
  }, [plannedDepartureAt, routeDurationSeconds, routePath]);

  const loadRouteConditions = useCallback(async () => {
    if (conditions) {
      setConditionsOpen((open) => !open);
      return;
    }
    if (markers.length < 2) return;
    setConditionsOpen(true);
    setConditionsLoading(true);
    setConditionsError('');
    try {
      const sampleStep = Math.max(1, Math.ceil(routePath.length / 50));
      const path = routePath.filter((_, index) => index % sampleStep === 0);
      setConditions(await MapService.getRouteConditions(markers[0], markers[markers.length - 1], path));
    } catch (err) {
      setConditionsError(err.message || 'Could not load route conditions.');
    } finally {
      setConditionsLoading(false);
    }
  }, [conditions, markers, routePath]);

  const conditionSummary = (stopConditions) => {
    const weather = stopConditions?.weather?.current;
    const weatherText = weather?.weatherCondition?.description?.text || weather?.weatherCondition?.type || 'Unavailable';
    const temperature = weather?.temperature?.degrees;
    const tempText = Number.isFinite(Number(temperature)) ? `${Math.round(Number(temperature))}°` : '';
    const forecastHours = stopConditions?.weather?.forecast;
    const forecastHigh = Array.isArray(forecastHours)
      ? forecastHours.reduce((high, hour) => Math.max(high, Number(hour?.temperature?.degrees ?? -Infinity)), -Infinity)
      : -Infinity;
    const airIndex = stopConditions?.airQuality?.current?.indexes?.[0];
    const pollenInfo = stopConditions?.pollen?.dailyInfo?.[0]?.pollenTypeInfo || [];
    const pollenSummary = pollenInfo.length
      ? pollenInfo.map((item) => `${item.displayName || item.code}: ${item.indexInfo?.category || 'no data'}`).join(' · ')
      : 'Unavailable';
    return { weather: [weatherText, tempText].filter(Boolean).join(' '), forecastHigh, airIndex, pollenSummary };
  };

  const assessmentMatchesDeparture = weatherAssessment?.departureAt && plannedDepartureAt
    ? Math.abs(new Date(weatherAssessment.departureAt).getTime() - new Date(plannedDepartureAt).getTime()) < 1000
    : false;

  const selectedRoute = routeOptions[selectedOptionIndex] || null;
  const stopsOutOfSyncWithSaved = Boolean(
    savedRouteMeta &&
    Array.isArray(savedRouteMeta.waypoints) &&
    orderedStops.filter((s) => s.coords).length !== savedRouteMeta.waypoints.length
  );

  if (error) {
    return (
      <div className="content-wrapper">
        <div className="container-fluid py-3">
          <div className="alert alert-danger mb-0">Error loading map: {error.message || "Unknown error"}</div>
          <DeadheadMileage tripId={tripId} />
        </div>
      </div>
    );
  }

  return (
    <div className="content-wrapper">
      <div className="container-fluid py-3 px-3">
        <DeadheadMileage tripId={tripDetail?.tmsTriptId || tripId} />
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 bg-white border rounded shadow-sm px-3 py-2 mb-3">
          <div className="min-w-0">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <h5 className="m-0 fw-bold">Trip #{tripId} Route Planner</h5>
              <span className={`badge ${savedRouteMeta?.is_route_locked ? 'bg-success' : 'bg-secondary'}`}>
                {savedRouteMeta?.is_route_locked ? 'Saved & Locked' : tripScope}
              </span>
              {tripDetail?.customer_orderno && (
                <span className="badge bg-light text-dark border">Load: {tripDetail.customer_orderno}</span>
              )}
              {(tripDetail?.truck_number || tripDetail?.driver_name) && (
                <span className="badge bg-light text-dark border">
                  {[tripDetail?.truck_number ? `Truck #${tripDetail.truck_number}` : '', tripDetail?.driver_name || ''].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
            {(originInfo?.address || destInfo?.address) && (
              <div className="small text-muted text-truncate mt-1">
                <strong>From:</strong> {originInfo?.address || 'N/A'} <span className="mx-1">→</span> <strong>To:</strong> {destInfo?.address || 'N/A'}
              </div>
            )}
          </div>
          <Link to="/triplist" className="btn btn-outline-secondary btn-sm flex-shrink-0">
            ← Back to Trips
          </Link>
        </div>

        <div className="row g-3 align-items-stretch">
          <div className="col-lg-5 col-xl-4">
            <div className="bg-white border rounded shadow-sm p-3 h-100" style={{ maxHeight: 'calc(100vh - 165px)', overflowY: 'auto' }}>

        {stopsOutOfSyncWithSaved && (
          <div className="alert alert-warning py-2 px-2 small mb-2">
            Intermediate stops changed since the last route save. Click <strong>Calculate Routes</strong> and then <strong>Save Route &amp; Stops</strong> to update geometry.
          </div>
        )}

        <div className="row g-2 mb-2">
          <div className="col-6">
            <label className="form-label small fw-bold mb-1">Map Provider</label>
            <select className="form-select form-select-sm" value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="milemaker">MileMaker Truck Routing (Guide 20)</option>
              <option value="google">Google Routes (Multi-Alt)</option>
            </select>
          </div>
          <div className="col-6">
            <label className="form-label small fw-bold mb-1" htmlFor="trip-route-choice">Preference</label>
            <select id="trip-route-choice" className="form-select form-select-sm" value={routeChoice} onChange={(event) => setRouteChoice(event.target.value)}>
              <option value="fast">{provider === 'milemaker' ? 'Practical (Truck)' : 'Fastest'}</option>
              <option value="shortest">Shortest</option>
              {provider === 'milemaker' && <option value="fastest">Fastest (Truck)</option>}
            </select>
          </div>
        </div>

        <div className="mb-2">
          <label className="form-label small fw-bold mb-1">Country / Border Policy</label>
          <select className="form-select form-select-sm" value={countryRestriction} onChange={(e) => setCountryRestriction(e.target.value)}>
            <option value="AUTO">Auto Domestic Policy ({tripScope})</option>
            <option value="CA">Canada Only (Stay inside Canada)</option>
            <option value="US">United States Only (Stay inside US)</option>
            <option value="CA,US">Allow Cross-Border (CA &amp; US)</option>
          </select>
        </div>

        <div className="border rounded p-2 mb-2 bg-light">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <strong className="small">Ordered Stops &amp; Waypoints ({orderedStops.length})</strong>
            <span className="small text-muted">Sequence preserved on save</span>
          </div>
          {orderedStops.length === 0 ? (
            <div className="small text-muted mb-2">Direct pickup to delivery (no intermediate stops).</div>
          ) : (
            <div className="d-grid gap-1 mb-2">
              {orderedStops.map((st, idx) => (
                <div key={st.id || `${st.full_address}-${idx}`} className="d-flex align-items-center justify-content-between bg-white border rounded px-2 py-1 small">
                  <div className="text-truncate me-2">
                    <strong>S{idx + 1}.</strong> {st.full_address || st.location || st.address1}
                  </div>
                  <div className="btn-group btn-group-sm flex-shrink-0">
                    <button type="button" className="btn btn-outline-secondary py-0 px-1" disabled={idx === 0} onClick={() => moveStop(idx, -1)}>↑</button>
                    <button type="button" className="btn btn-outline-secondary py-0 px-1" disabled={idx === orderedStops.length - 1} onClick={() => moveStop(idx, 1)}>↓</button>
                    <button type="button" className="btn btn-outline-danger py-0 px-1" onClick={() => removeStop(idx)}>×</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control"
              placeholder="Add stop (e.g. Thunder Bay, ON)"
              value={newStopText}
              onChange={(e) => setNewStopText(e.target.value)}
            />
            <button type="button" className="btn btn-outline-primary" disabled={addingStop || !newStopText.trim()} onClick={handleAddIntermediateStop}>
              {addingStop ? '...' : 'Add Stop'}
            </button>
          </div>
        </div>

        <div className="d-flex gap-2 mb-2">
          <button type="button" className="btn btn-primary btn-sm flex-fill" onClick={handleRecalculate} disabled={isCalculating || isLoading}>
            {isCalculating ? 'Calculating...' : 'Calculate Routes'}
          </button>
          <button type="button" className="btn btn-success btn-sm flex-fill" onClick={handleSaveSelectedRoute} disabled={isSavingRoute || !selectedRoute}>
            {isSavingRoute ? 'Saving...' : 'Save Route & Stops'}
          </button>
        </div>

        {routeOptions.length > 0 && (
          <div className="mb-2">
            <div className="small fw-bold mb-1">Route Options ({routeOptions.length})</div>
            <div className="d-grid gap-2">
              {routeOptions.map((opt, idx) => {
                const isSelected = idx === selectedOptionIndex;
                return (
                  <button
                    key={opt.id || idx}
                    type="button"
                    onClick={() => handleSelectOption(idx)}
                    className={`text-start p-2 rounded border ${isSelected ? 'border-primary bg-primary bg-opacity-10' : 'bg-white'}`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="d-flex justify-content-between align-items-center">
                      <strong className="small">{opt.label || `Option ${idx + 1}`}</strong>
                      {opt.requiresBorderConfirmation ? (
                        <span className="badge bg-warning text-dark">Crosses Border</span>
                      ) : (
                        <span className="badge bg-success">{(opt.countries || []).join('+') || 'Route'}</span>
                      )}
                    </div>
                    <div className="small text-muted mt-1">
                      {opt.distanceMiles} mi ({opt.distanceKms} km) · {opt.durationText || `${Math.round((opt.duration || 0) / 3600)}h`}
                      {opt.tolls?.amount ? ` · Tolls ~${opt.tolls.currency || 'USD'} ${opt.tolls.amount.toFixed(2)}` : ''}
                    </div>
                    {Array.isArray(opt.jurisdictions) && opt.jurisdictions.length > 0 && (
                      <div className="small text-secondary mt-1">
                        Jurisdictions: {opt.jurisdictions.join(' → ')}
                      </div>
                    )}
                    {Array.isArray(opt.stateMileage) && opt.stateMileage.length > 0 && opt.stateMileage[0]?.stateCode && (
                      <div className="d-flex flex-wrap gap-1 mt-1">
                        {opt.stateMileage.map((st, sIdx) => (
                          <span key={`${st.stateCode}-${sIdx}`} className="badge bg-light text-dark border fw-normal">
                            {st.stateCode}: {st.miles} mi
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {selectedRoute?.requiresBorderConfirmation && (
          <div className="alert alert-warning py-2 px-2 small mb-2">
            <div className="fw-bold mb-1">International Border Crossing Selected</div>
            <div>This domestic trip route crosses an international border. Dispatcher confirmation is required to save it.</div>
            <label className="form-check mt-1 mb-0">
              <input
                type="checkbox"
                className="form-check-input"
                checked={borderConfirmed}
                onChange={(e) => setBorderConfirmed(e.target.checked)}
              />
              <span className="form-check-label">I confirm using an international border crossing for this trip.</span>
            </label>
          </div>
        )}

        <label className="form-label small fw-bold mt-2 mb-1" htmlFor="planned-weather-departure">Planned departure</label>
        <input id="planned-weather-departure" className="form-control form-control-sm" type="datetime-local" value={plannedDepartureAt} onChange={(event) => setPlannedDepartureAt(event.target.value)} />
        <div className={`alert py-2 px-2 mt-2 mb-2 small ${weatherAssessmentError ? 'alert-danger' : !assessmentMatchesDeparture && weatherAssessment ? 'alert-info' : weatherAssessment?.requiresDispatchReview ? 'alert-warning' : weatherAssessment?.status === 'NO_HAZARDS_FOUND' ? 'alert-success' : 'alert-secondary'}`} role="status" aria-live="polite">
          {weatherAssessmentLoading ? 'Checking route weather and official alerts…' : (weatherAssessmentError || (!assessmentMatchesDeparture && weatherAssessment)) ? (weatherAssessmentError || 'Departure changed. Reassess weather before dispatch.') : weatherAssessment?.status === 'NO_HAZARDS_FOUND' ? 'No selected weather hazards found in the available forecast.' : weatherAssessment?.requiresDispatchReview ? 'Weather review required before dispatch.' : 'Weather review ready.'}
        </div>
        {weatherAssessment?.hazards?.length > 0 && (
          <ul className="small ps-3 mb-2">
            {weatherAssessment.hazards.map((hazard, index) => (
              <li key={`${hazard.type}-${hazard.point}-${index}`} className={hazard.level === 'HIGH' ? 'text-danger fw-bold' : 'text-dark'}>
                {hazard.message}{hazard.authorityUri ? <> · <a href={hazard.authorityUri} target="_blank" rel="noreferrer">{hazard.authority || 'Alert authority'}</a></> : null}
              </li>
            ))}
          </ul>
        )}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-outline-warning btn-sm flex-fill" onClick={reassessWeather} disabled={isLoading || weatherAssessmentLoading || routePath.length < 2 || !plannedDepartureAt}>
            {weatherAssessmentLoading ? 'Assessing…' : 'Check Weather'}
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm flex-fill" onClick={loadRouteConditions} disabled={isLoading || markers.length < 2 || conditionsLoading}>
            {conditionsLoading ? 'Loading…' : conditionsOpen ? 'Hide Conditions' : 'Conditions'}
          </button>
        </div>
        {conditionsOpen && (
          <div className="mt-2 border-top pt-2 small" aria-live="polite">
            {conditionsLoading ? <div className="text-muted">Loading forecasts…</div> : null}
            {conditionsError ? <div className="text-danger">{conditionsError}</div> : null}
            {conditions && !conditionsLoading && ['origin', 'destination'].map((key) => {
              const summary = conditionSummary(conditions[key]);
              return (
                <div className="mb-2" key={key}>
                  <strong>{key === 'origin' ? 'Origin' : 'Destination'}</strong>
                  <div>Weather: {summary.weather}{Number.isFinite(summary.forecastHigh) ? ` · 24h high ${Math.round(summary.forecastHigh)}°` : ''}</div>
                  <div>Air quality: {summary.airIndex ? `${summary.airIndex.aqiDisplay || summary.airIndex.aqi || ''} ${summary.airIndex.category || ''}`.trim() : 'Unavailable'}</div>
                  <div>Pollen: {summary.pollenSummary}</div>
                </div>
              );
            })}
          </div>
        )}
        </div>
          </div>

          <div className="col-lg-7 col-xl-8">
            <div className="bg-white border rounded shadow-sm p-2 h-100" style={{ minHeight: '580px', height: 'calc(100vh - 165px)' }}>
              {!GOOGLE_MAPS_API_KEY ? (
                <div className="d-flex align-items-center justify-content-center h-100 text-center p-4">
                  Google Maps is not configured. Add REACT_APP_GOOGLE_MAPS_API_KEY to the React environment and restart the app.
                </div>
              ) : loadError ? (
                <div className="d-flex align-items-center justify-content-center h-100 text-center p-4">
                  Google Maps could not load. Check the browser key, its referrer restrictions, and Maps JavaScript API access.
                </div>
              ) : isLoading || !isLoaded ? (
                <div className="d-flex align-items-center justify-content-center h-100">
                  <div className="spinner-border text-primary me-2" role="status"></div>
                  <p className="text-lg font-weight-bold m-0">Loading Saved Route &amp; Map...</p>
                </div>
              ) : (
                <GoogleMap
                  mapContainerStyle={containerStyle}
                  center={markers.length > 0 ? markers[0] : defaultCenter}
                  zoom={5}
                  onLoad={onLoadMap}
                  options={{
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: true,
                    gestureHandling: 'greedy',
                  }}
                >
                  {routePath.length > 0 && (
                    <PolylineF
                      key={`poly-${provider}-${selectedOptionIndex}-${routePath.length}`}
                      path={routePath}
                      options={{
                        strokeColor: provider === 'milemaker' ? '#28a745' : '#0055ff',
                        strokeWeight: 6,
                        strokeOpacity: 0.85
                      }}
                    />
                  )}
                  {markers.map((mark, index) => (
                    <MarkerF
                      key={`marker-${index}-${mark.lat}-${mark.lng}`}
                      position={{ lat: mark.lat, lng: mark.lng }}
                      label={{
                        text: index === 0 ? "A" : index === markers.length - 1 ? "B" : `S${index}`,
                        color: "white"
                      }}
                    />
                  ))}
                </GoogleMap>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TripViewer;
