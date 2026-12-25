import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

export function readStoredLoginDetail() {
  try {
    const raw = localStorage.getItem('logindetail');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const role = String(parsed.role || '').trim().toLowerCase();
    const id = parsed.id ?? parsed.user_id;
    if (!role || id === undefined || id === null || id === '') return null;
    return { ...parsed, role, id };
  } catch {
    return null;
  }
}

export default function ProtectedRoute({ allowedRoles = [], redirectTo = '/admin-login' }) {
  const location = useLocation();
  const session = readStoredLoginDetail();

  if (!session) {
    const target = redirectTo === '/admin-login'
      ? `${redirectTo}?returnTo=${encodeURIComponent(location.pathname)}`
      : redirectTo;
    return <Navigate to={target} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const allowed = allowedRoles.map((r) => String(r).toLowerCase());
    if (!allowed.includes(session.role)) {
      const roleHome = session.role === 'driver'
        ? '/driverdashboard'
        : session.role === 'agent'
          ? '/agentdashboard'
          : '/admin';
      return <Navigate to={roleHome} replace />;
    }
  }

  return <Outlet />;
}
