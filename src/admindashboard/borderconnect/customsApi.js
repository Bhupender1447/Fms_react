import axios from 'axios';
import { BASE_URL } from '../../config';

export const customsError = error => error.response?.data?.message || error.message || 'The customs workspace is unavailable.';
export const newCustomsKey = () => window.crypto.randomUUID();

export async function customsRequest(path, { accountId, body, signal } = {}) {
  const config = { withCredentials: true, signal, params: { account_id: accountId } };
  let response;
  if (body === undefined) response = await axios.get(`${BASE_URL}api/customs/${path}`, config);
  else {
    const token = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true, signal });
    response = await axios.post(`${BASE_URL}api/customs/${path}`, { ...body, account_id: accountId }, { ...config, headers: { 'X-IFM-CSRF': token.data.token } });
  }
  const result = response.data;
  if (result?.status !== true || (accountId && String(result.account_id) !== String(accountId))) throw new Error('The company customs response could not be verified.');
  return result;
}
