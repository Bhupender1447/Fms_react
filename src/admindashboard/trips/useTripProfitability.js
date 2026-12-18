import { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

export const profitabilityKey = trip => `${trip.account_id || ''}:${trip.tmsTriptId || trip.id}`;

export default function useTripProfitability(trips, refresh = 0) {
  const [records, setRecords] = useState({});
  const requests = JSON.stringify([...new Map(trips.map(trip => [profitabilityKey(trip), {
    key: profitabilityKey(trip), account: trip.account_id, trip: String(trip.tmsTriptId || trip.id),
  }])).values()]);
  useEffect(() => {
    const controller = new AbortController();
    const queue = JSON.parse(requests);
    setRecords(Object.fromEntries(queue.map(item => [item.key, { loading: true }])));
    const worker = async () => {
      while (queue.length && !controller.signal.aborted) {
        const item = queue.shift();
        try {
          const { data } = await axios.get(`${BASE_URL}api/dispatch/trip-pnl/${encodeURIComponent(item.trip)}`, {
            withCredentials: true, signal: controller.signal, timeout: 15000,
            params: item.account ? { account_id: item.account } : {},
          });
          if (!data?.status || !data.data?.workbook_estimate
            || ![data.data?.trip?.tms_trip_id, data.data?.trip?.order_id].some(id => String(id) === item.trip)) {
            throw new Error('The profitability response could not be matched to this trip.');
          }
          if (data.data.currency !== data.data.workbook_estimate.reporting_currency) {
            throw new Error('Trip revenue and the company cost profile use different currencies. Review the cost profile before calculating profitability.');
          }
          if (!controller.signal.aborted) setRecords(current => ({ ...current, [item.key]: { data: data.data } }));
        } catch (error) {
          const message = error.response?.status === 404 && !item.account
            ? 'This trip has no verified account context. Confirm its owning account before calculating profitability.'
            : error.response?.data?.message || error.message || 'Profitability unavailable.';
          if (!controller.signal.aborted) setRecords(current => ({ ...current, [item.key]: { error: message } }));
        }
      }
    };
    Promise.all([worker(), worker(), worker(), worker()]);
    return () => controller.abort();
  }, [requests, refresh]);
  return records;
}
