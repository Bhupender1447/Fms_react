import React from 'react';

export default function DriverPerformance({ driver }) {
  const metrics = driver.performance;
  if (!metrics) return <p className="dcc-performance-empty">Trip performance is unavailable until this driver has a verified account login link.</p>;
  const rate = metrics.assigned > 0 ? Math.round(metrics.completed / metrics.assigned * 100) : null;
  return <section className="dcc-performance" aria-label="Driver trip performance">
    <div className="dcc-performance-heading"><h3>Trip performance</h3><span>All saved trips · current assignee</span></div>
    <div className="dcc-performance-grid">
      {[
        ['Assigned trips', metrics.assigned], ['Completed trips', metrics.completed],
        ['In progress', metrics.in_progress], ['Paused trips', metrics.paused], ['Active trips', metrics.active],
        ['Completion share', rate === null ? 'No trips yet' : `${rate}%`],
      ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    {rate !== null && <progress max="100" value={rate} aria-label="Completed share of assigned trips" />}
    <p>Completion share includes open trips in its total. Reassigned trips count toward their current driver. Updated {new Date(metrics.as_of).toLocaleString()}.</p>
  </section>;
}
