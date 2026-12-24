import { addDays, spanInRange } from './planningData';
export const colorOf = value => /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#738398';
export function initials(driver) { return `${driver.fname?.[0] || ''}${driver.lname?.[0] || ''}`.toUpperCase() || 'DR'; }
export function dateList(range) { const days = []; for (let day = range.from; day <= range.to; day = addDays(day, 1)) days.push(day); return days; }
export function packedWeek(events, from, to) {
  const ends = [], layout = [];
  const sorted = events.map(event => ({ event, span: spanInRange(event, from, to) })).filter(item => item.span).sort((a, b) => a.span.column - b.span.column || String(a.event.pickup_at || '').localeCompare(String(b.event.pickup_at || '')) || String(a.event.id).localeCompare(String(b.event.id), undefined, { numeric: true }));
  for (const item of sorted) { const start = item.span.column, end = start + item.span.span - 1; let lane = ends.findIndex(last => last < start); if (lane < 0) lane = ends.length; ends[lane] = end; layout.push({ ...item, lane }); }
  return { items: layout, lanes: Math.max(1, ends.length) };
}
export function dispatchStats(events, drivers, complete) {
  const assigned = events.filter(event => event.assignment_status === 'assigned').length;
  return { total: events.length, assigned, unassigned: events.length - assigned, available: drivers.filter(driver => driver.available_declared).length, onTrip: drivers.filter(driver => driver.on_trip).length, complete };
}
export function safeAppointment(event, kind) { const value = event[`${kind}_at`]; if (!value) return `${event[`${kind}_date`] || 'Date missing'} · time unknown`; try { return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: event[`${kind}_timezone`] || event.timezone || 'America/Toronto' }).format(new Date(value)); } catch { return 'Appointment time unavailable'; } }
