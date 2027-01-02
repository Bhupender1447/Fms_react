import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

const condition = code => ({
  0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Heavy freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Freezing rain', 67: 'Heavy freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
  77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail',
}[Number(code)] || 'Forecast available');

const validPoint = point => Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng));

export default function TripWeatherPanel({ route, pickupDate, deliveryDate }) {
  const [forecast, setForecast] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const points = useMemo(() => {
    const origin = route?.origin;
    const destination = route?.destination;
    if (!validPoint(origin) || !validPoint(destination)) return [];
    const path = Array.isArray(route?.routePath) ? route.routePath.filter(validPoint) : [];
    const middle = path.length ? path[Math.floor((path.length - 1) / 2)] : { lat: (Number(origin.lat) + Number(destination.lat)) / 2, lng: (Number(origin.lng) + Number(destination.lng)) / 2 };
    return [
      { ...origin, label: 'Pickup', date: pickupDate || '' },
      { ...middle, label: 'Route midpoint', date: pickupDate || deliveryDate || '' },
      { ...destination, label: 'Delivery', date: deliveryDate || pickupDate || '' },
    ];
  }, [route, pickupDate, deliveryDate]);

  useEffect(() => {
    const controller = new AbortController();
    if (!points.length) { setForecast([]); setStatus('idle'); setError(''); return () => controller.abort(); }
    setStatus('loading');
    setError('');
    axios.post(`${BASE_URL}api/mapsapi/open-meteo-forecast`, { points }, { withCredentials: true, signal: controller.signal, timeout: 25000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data?.status !== true || data.provider !== 'OPEN_METEO' || !Array.isArray(data.forecast)) throw new Error(data?.message || 'Weather forecast could not be verified.');
        setForecast(data.forecast);
        setStatus('ready');
      })
      .catch(failure => {
        if (controller.signal.aborted) return;
        setForecast([]);
        setStatus('error');
        setError(failure.response?.data?.message || failure.message);
      });
    return () => controller.abort();
  }, [points]);

  return <section className="trip-weather-panel" aria-label="Open-Meteo route weather advisory">
    <header className="trip-save-panel-header"><div><span>OPEN-SOURCE WEATHER</span><h3>Route forecast check</h3></div><span className="trip-save-panel-badge">Open-Meteo</span></header>
    {status === 'idle' && <div className="trip-weather-state">Calculate the route to load pickup, midpoint and delivery weather.</div>}
    {status === 'loading' && <div className="trip-weather-state" role="status">Checking current conditions and available 16-day forecasts…</div>}
    {status === 'error' && <div className="trip-weather-state is-error" role="alert">{error}</div>}
    {status === 'ready' && <div className="trip-weather-grid">
      {forecast.map(item => <article key={item.label} className={`trip-weather-card is-${item.advisory?.level?.toLowerCase() || 'normal'}`}>
        <div className="trip-weather-title"><div><strong>{item.label}</strong><span>{item.requested_date || item.date || 'Current conditions'}</span></div><span>{Math.round(item.daily?.high_f ?? item.current?.temperature_f ?? 0)}°F</span></div>
        <p>{condition(item.daily?.weather_code ?? item.current?.weather_code)}</p>
        <dl>
          <div><dt>High / low</dt><dd>{item.daily?.high_f == null ? 'Unavailable' : `${Math.round(item.daily.high_f)}° / ${Math.round(item.daily.low_f)}°F`}</dd></div>
          <div><dt>Precipitation</dt><dd>{item.daily?.precipitation_mm == null ? 'Unavailable' : `${item.daily.precipitation_mm.toFixed(1)} mm`}</dd></div>
          <div><dt>Snow</dt><dd>{item.daily?.snowfall_cm == null ? 'Unavailable' : `${item.daily.snowfall_cm.toFixed(1)} cm`}</dd></div>
          <div><dt>Wind / gust</dt><dd>{item.daily?.wind_max_kmh == null ? 'Unavailable' : `${Math.round(item.daily.wind_max_kmh)} / ${Math.round(item.daily.wind_gust_max_kmh)} km/h`}</dd></div>
        </dl>
        {!item.daily_available && <small>Requested date is outside the available forecast. Current model conditions shown for context.</small>}
        <ul>{(item.advisory?.messages || []).map(message => <li key={message}>{message}</li>)}</ul>
      </article>)}
    </div>}
    <p className="trip-weather-disclaimer">Advisory forecast only. Open-Meteo does not verify road closures, visibility, restrictions, load limits, official alerts or dispatch clearance. Recheck near departure and use official 511/carrier sources.</p>
  </section>;
}
