// Local development uses its local database/API unless explicitly overridden.
// Matching localhost/127.0.0.1 also keeps cookie sessions on the same site.
export function resolveApiUrl(configuredUrl, environment, hostname, pathname = '') {
  const localHosts = ['localhost', '127.0.0.1'];
  const local = environment === 'development' && localHosts.includes(hostname);
  const stagingFallback = typeof pathname === 'string' && pathname.startsWith('/newisoviatest')
    ? 'https://isovia.ca/newisoviatest/fms_api/'
    : 'https://isovia.ca/fms_api/';
  let safeConfigured = configuredUrl;
  if (safeConfigured && !localHosts.includes(hostname)) {
    try {
      const parsedConfigured = new URL(safeConfigured);
      if (localHosts.includes(parsedConfigured.hostname)) {
        safeConfigured = '';
      }
    } catch { /* Relative URLs retain their existing behavior. */ }
  }
  const apiUrl = safeConfigured || (local ? `http://${hostname}:8080/` : stagingFallback);
  if (local) {
    try {
      const parsed = new URL(apiUrl);
      if (localHosts.includes(parsed.hostname)) { parsed.hostname = hostname; return parsed.toString(); }
    } catch { /* Relative URLs retain their existing behavior. */ }
  }
  return apiUrl;
}
export const BASE_URL = resolveApiUrl(
  process.env.REACT_APP_API_URL,
  process.env.NODE_ENV,
  typeof window !== 'undefined' ? window.location.hostname : undefined,
  typeof window !== 'undefined' ? window.location.pathname : ''
);
