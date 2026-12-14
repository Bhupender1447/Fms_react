import React from "react";
import { Link, useLocation } from "react-router-dom";

const TABS = [
  { to: "/maintenance", label: "Overview & Vehicle Costs", desc: "KPIs, reminders & per-truck/trailer spend" },
  { to: "/maintenance/records", label: "Service History & Work Orders", desc: "Repairs, parts, labour & OCR invoice links" },
  { to: "/maintenance/defects", label: "Defects & Inspections", desc: "ELD faults, CVIP/DOT inspections & work orders" },
  { to: "/maintenance/schedules", label: "Schedules & Reminders", desc: "Odometer, date & engine-hour intervals + SIS" },
];

export function MaintenanceSubNav() {
  const { pathname } = useLocation();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10, marginBottom: 18 }}>
      {TABS.map((t) => {
        const active = pathname === t.to;
        return (
          <Link
            key={t.to}
            to={t.to}
            style={{
              display: "block",
              padding: "12px 14px",
              borderRadius: 8,
              border: active ? "2px solid #2563eb" : "1px solid #d1d5db",
              background: active ? "#2563eb" : "#ffffff",
              color: active ? "#ffffff" : "#111827",
              textDecoration: "none",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.label}</div>
            <div style={{ fontSize: 12, opacity: active ? 0.9 : 0.7, marginTop: 2 }}>{t.desc}</div>
          </Link>
        );
      })}
    </div>
  );
}

export function formatAssetLabel(asset) {
  if (!asset) return "";
  if (asset.trailor !== undefined) {
    return `${asset.trailor || asset.plateno || `Trailer #${asset.id}`}${asset.plateno ? ` (${asset.plateno})` : ""}`;
  }
  return `${asset.truckunitnumber || asset.unitno || asset.name || `Truck #${asset.id}`}${asset.plateno ? ` (${asset.plateno})` : ""}`;
}
