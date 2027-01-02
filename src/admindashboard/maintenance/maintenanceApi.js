import axios from "axios";
import { BASE_URL } from "../../config";

export async function postProtected(path, body, config = {}) {
  const tokenResponse = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
  const token = tokenResponse.data?.token;
  if (!/^[a-f0-9]{64}$/i.test(token || "")) {
    throw new Error("A valid request token was not issued. Refresh your session and try again.");
  }
  return axios.post(`${BASE_URL}${path}`, body, {
    ...config,
    withCredentials: true,
    headers: { ...(config.headers || {}), "X-IFM-CSRF": token },
  });
}

export function postMaintenance(path, body) {
  return postProtected(`api/maintenance/${path}`, body);
}
