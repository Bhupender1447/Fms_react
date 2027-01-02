import { useCallback } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import React, { useEffect, useRef, useState } from 'react';
import FinancialReportCharts from '../../design-system/FinancialReportCharts';
import ReactPaginate from 'react-paginate';

const RevenueExpensesList = () => {
  const [data, setData] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [itemsPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const summaryRequest = useRef(null);
  const detailsRequest = useRef(null);

  // Filter states
  const [filterType, setFilterType] = useState('monthly'); // daily, weekly, monthly, quarterly, yearly
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchSummary = useCallback(async () => {
    summaryRequest.current?.abort();
    detailsRequest.current?.abort();
    const controller = new AbortController();
    summaryRequest.current = controller;
    setError('');
    setNeedsSignIn(false);
    setDetailsError('');
    setSelectedPeriod(null);
    setTransactions([]);
    if (fromDate && toDate && fromDate > toDate) {
      setError('The start date must be on or before the end date.');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let url = `${BASE_URL}api/getRevenueExpenseslist?type=${filterType}`;
      if (fromDate) url += `&from=${fromDate}`;
      if (toDate) url += `&to=${toDate}`;

      const res = await axios.get(url, { withCredentials: true, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!Array.isArray(res.data)) throw new Error('The report returned an invalid response.');
      if (res.data) {
        // Calculate profit for each row
        const withProfit = res.data.map(item => ({
          ...item,
          profit: (Number(item.revenue) || 0) - (Number(item.expenses) || 0)
        }));
        setData(withProfit);
        setCurrentPage(0);
        setSelectedPeriod(null);
        setTransactions([]);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setData([]);
        setNeedsSignIn(error.response?.status === 401);
        setError(error.response?.status === 401 ? 'Your session has expired. Sign in again to load your revenue and expense report.' : error.response?.data?.message || error.message || 'Revenue and expense information could not be loaded.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [filterType, fromDate, toDate]);
  useEffect(() => {
    fetchSummary();
    return () => { summaryRequest.current?.abort(); detailsRequest.current?.abort(); };
  }, [fetchSummary, filterType, fromDate, toDate]);

  // Fetch filtered summary
  

  // Fetch transactions for a specific period
  const fetchTransactions = async (period, currency) => {
    detailsRequest.current?.abort();
    const controller = new AbortController();
    detailsRequest.current = controller;
    setDetailsError('');
    try {
      let url = `${BASE_URL}api/getRevenueExpenseslist?type=details&group_by=${filterType}&period=${encodeURIComponent(period)}`;
      if (currency) url += `&currency=${encodeURIComponent(currency)}`;
      if (fromDate) url += `&from=${fromDate}`;
      if (toDate) url += `&to=${toDate}`;

      const res = await axios.get(url, { withCredentials: true, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!Array.isArray(res.data)) throw new Error('The transaction details returned an invalid response.');
      if (res.data) {
        // Calculate profit for each transaction
        const withProfit = res.data.map(t => ({
          ...t,
          profit: (Number(t.income) || 0) - (Number(t.expense) || 0)
        }));
        setSelectedPeriod(`${period}${currency ? ` · ${currency}` : ''}`);
        setTransactions(withProfit);
      }
    } catch (error) {
      if (!controller.signal.aborted) setDetailsError(error.response?.data?.message || error.message || 'Transaction details could not be loaded.');
    }
  };

  const handlePageClick = (event) => setCurrentPage(event.selected);
  const offset = currentPage * itemsPerPage;
  const currentData = data.slice(offset, offset + itemsPerPage);

  // Calculate totals for summary table
  const currencyTotals = Object.values(data.reduce((totals, row) => {
    const currency = row.currency || 'Unspecified';
    const total = totals[currency] || { currency, revenue: 0, expenses: 0, profit: 0, orders: 0 };
    total.revenue += Number(row.revenue || 0);
    total.expenses += Number(row.expenses || 0);
    total.profit += Number(row.profit || 0);
    total.orders += Number(row.total_orders || 0);
    totals[currency] = total;
    return totals;
  }, {}));

  return (
    <div className="content-wrapper" style={{ minHeight: 440 }}>
      <section className="content-header">
        <h1>Reports <small>Revenue & Expenses</small></h1>
        <p>Active orders in your authorized accounts. Revenue uses gross order amounts; expenses use recorded commissions and additional charges.</p>
      </section>

      <section className="content">
        <div className="row">
          <div className="col-md-12 col-xs-12">

            {/* FILTERS */}
            <div className="box" style={{ padding: '15px', marginBottom: '15px' }}>
              <div className="row">
                <div className="col-md-3">
                  <label htmlFor="revenue-report-period">View By:</label>
                  <select id="revenue-report-period" className="form-control" value={filterType} onChange={e => setFilterType(e.target.value)}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <label htmlFor="revenue-report-from">From:</label>
                  <input id="revenue-report-from" type="date" className="form-control" value={fromDate} onChange={e => setFromDate(e.target.value)} />
                </div>
                <div className="col-md-3">
                  <label htmlFor="revenue-report-to">To:</label>
                  <input id="revenue-report-to" type="date" className="form-control" value={toDate} onChange={e => setToDate(e.target.value)} />
                </div>
                <div className="col-md-3" style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button className="btn btn-primary" onClick={fetchSummary}>Apply</button>
                </div>
              </div>
            </div>

            <FinancialReportCharts title="Revenue & recorded expenses" rows={data} measures={[{key:'revenue',label:'Gross order revenue'},{key:'expenses',label:'Recorded commission and charges'}]} loading={loading} unavailable={!!error} scope="Current loaded report periods and date filters. These are order-based values, not a reconciled actual-profit statement."/>
            {/* SUMMARY TABLE */}
            <div className="box">
              <div className="box-body">
                {loading ? (
                  <div className="text-center"><h4>Loading...</h4></div>
                ) : error ? <div className="alert alert-danger" role="alert">{error} {needsSignIn ? <a href="/admin-login">Sign in</a> : 'Use Apply to retry.'}</div> : (
                  <>
                    <table className="table table-bordered table-striped dataTable no-footer">
                      <thead>
                        <tr>
                          <th>Period</th>
                          <th>Revenue</th>
                          <th>Expenses</th>
                          <th>Profit</th>
                          <th>Total Orders</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentData.length === 0 && <tr><td colSpan="5">No active orders were found for these dates and accounts.</td></tr>}
                        {currentData.map((item, i) => (
                          <tr key={i}>
                            <td><button type="button" className="btn btn-link" onClick={() => fetchTransactions(item.period, item.currency)}>{item.period} · {item.currency || 'Unspecified'}</button></td>
                            <td>${item.revenue}</td>
                            <td>${item.expenses}</td>
                            <td style={{ color: item.profit >= 0 ? 'green' : 'red' }}>${item.profit}</td>
                            <td>{item.total_orders}</td>
                          </tr>
                        ))}

                        {/* TOTAL ROW */}
                        {currencyTotals.map(total => <tr key={total.currency} style={{ backgroundColor: '#e6f7ff', fontWeight: 'bold' }}>
                          <td>Overall total · {total.currency}</td>
                          <td>${total.revenue.toFixed(2)}</td>
                          <td>${total.expenses.toFixed(2)}</td>
                          <td style={{ color: total.profit >= 0 ? 'green' : 'red' }}>${total.profit.toFixed(2)}</td>
                          <td>{total.orders}</td>
                        </tr>)}
                      </tbody>
                    </table>

                    {/* PAGINATION */}
                    <div className="row">
                      <div className="col-sm-5">
                        <div className="dataTables_info">
                          Showing {data.length ? offset + 1 : 0} to {offset + currentData.length} of {data.length} entries
                        </div>
                      </div>
                      <div className="col-sm-7">
                        <ReactPaginate
                          previousLabel={"Previous"}
                          nextLabel={"Next"}
                          breakLabel={"..."}
                          pageCount={Math.ceil(data.length / itemsPerPage)}
                          marginPagesDisplayed={2}
                          pageRangeDisplayed={5}
                          onPageChange={handlePageClick}
                          containerClassName={"pagination"}
                          activeClassName={"active"}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* TRANSACTIONS DRILLDOWN */}
            {detailsError && <div className="alert alert-danger" role="alert">{detailsError}</div>}
            {selectedPeriod && (
              <div className="box">
                <div className="box-header">
                  <h3>Transactions for {selectedPeriod}</h3>
                  <button className="btn btn-danger btn-sm pull-right" onClick={() => setSelectedPeriod(null)}>Close</button>
                </div>
                <div className="box-body">
                  <table className="table table-bordered table-striped">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Order ID</th>
                        <th>Driver</th>
                        <th>Customer</th>
                        <th>Income</th>
                        <th>Expense</th>
                        <th>Profit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.length > 0 ? (
                        transactions.map((t, i) => (
                          <tr key={i}>
                            <td>{t.createdat}</td>
                            <td>{t.order_number}</td>
                            <td>{t.driver_name || 'Unavailable'}</td>
                            <td>{t.customer_name}</td>
                            <td style={{ color: 'green' }}>${t.income}</td>
                            <td style={{ color: 'red' }}>${t.expense}</td>
                            <td style={{ color: t.profit >= 0 ? 'green' : 'red' }}>${t.profit}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="text-center">No transactions found</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>
        </div>
      </section>
    </div>
  );
};

export default RevenueExpensesList;
