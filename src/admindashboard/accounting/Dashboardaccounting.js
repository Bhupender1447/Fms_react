/* eslint-disable react/jsx-no-undef */
// components/Dashboard.js
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { Link } from 'react-router-dom';
import RevenueExpenses from './RevenueExpenses';
import NetIncomeChart from './NetIncomeChart';
import PayrollChart from './PayrollChart';
import AccountsPayableReceivableChart from './AccountsPayableReceivable';
import './accounting.css';

const accountViews = [
  { label: 'Balance sheet', detail: 'Assets, liabilities & equity', icon: 'fa fa-balance-scale', to: '/accounting/balance-sheet', tone: 'blue' },
  { label: 'Profit & loss', detail: 'Revenue & expense statement', icon: 'fa fa-line-chart', to: '/accounting/profit-loss', tone: 'green' },
  { label: 'Accounts receivable', detail: 'Customer invoices & overdue balances', icon: 'fa fa-arrow-circle-down', to: '/accountspayablereceivablelist', tone: 'teal' },
  { label: 'Accounts payable', detail: 'Vendor and driver obligations', icon: 'fa fa-arrow-circle-up', to: '/accountspayablereceivablelist', tone: 'amber' },
  { label: 'General ledger', detail: 'Double-entry journal & trial balance', icon: 'fa fa-book', to: '/accounting/general-ledger', tone: 'slate' },
  { label: 'Trial balance', detail: 'Debit vs credit verification', icon: 'fa fa-check-square-o', to: '/accounting/trial-balance', tone: 'teal' },
  { label: 'Chart of accounts', detail: 'Account codes & balances', icon: 'fa fa-list-alt', to: '/accounting/chart-of-accounts', tone: 'blue' },
  { label: 'Revenue & expenses', detail: 'Operating activity', icon: 'fa fa-exchange', to: '/revenuerxpenseslist', tone: 'green' },
  { label: 'Location income', detail: 'Income by delivery location', icon: 'fa fa-map-marker', to: '/netincometable', tone: 'blue' },
  { label: 'Driver payroll', detail: 'Driver pay records', icon: 'fa fa-id-card-o', to: '/driverpaylist', tone: 'slate' },
  { label: 'Agent payroll', detail: 'Agent pay records', icon: 'fa fa-users', to: '/agentpaylist', tone: 'rose' },
  { label: 'Trip income', detail: 'Earned vs invoiced trip revenue', icon: 'fa fa-road', to: '/gettripIncome', tone: 'green' },
  { label: 'Expenses', detail: 'Expense records', icon: 'fa fa-file-text-o', to: '/getexpense', tone: 'amber' },
];

const Dashboardaccounting = () => {
  const [showAlertPopup, setShowAlertPopup] = useState(false);
  const [alertData, setAlertData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [balanceTotals, setBalanceTotals] = useState({
    receivables: 0,
    payables: 0,
    revenue: 0,
    expenses: 0,
  });

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      axios.get(`${BASE_URL}api/getpayableReceivable`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/getRevenueExpenses`, { withCredentials: true }),
    ]).then(([prRes, reRes]) => {
      if (!active) return;
      const prRows = prRes.status === 'fulfilled' && Array.isArray(prRes.value?.data) ? prRes.value.data : [];
      const reRows = reRes.status === 'fulfilled' && Array.isArray(reRes.value?.data) ? reRes.value.data : [];
      const receivables = prRows.filter((r) => r.type === 'Receivable').reduce((s, r) => s + (Number(r.amount) || 0), 0);
      const payables = prRows.filter((r) => r.type === 'Payable').reduce((s, r) => s + (Number(r.amount) || 0), 0);
      const revenue = reRows.reduce((s, r) => s + (Number(r.Revenue) || 0), 0);
      const expenses = reRows.reduce((s, r) => s + (Number(r.Expenses) || 0), 0);
      setBalanceTotals({ receivables, payables, revenue, expenses });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    // Check if user just logged in (you might want to use your actual auth logic)
    const hasJustLoggedIn = localStorage.getItem('hasJustLoggedIn') === 'true' ||
      sessionStorage.getItem('hasJustLoggedIn') === 'true';

    if (hasJustLoggedIn) {
      fetchDriverAlerts();
      // Clear the login flag
      localStorage.removeItem('hasJustLoggedIn');
      sessionStorage.removeItem('hasJustLoggedIn');
    }
  }, []);

  const fetchDriverAlerts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BASE_URL}api/getdriverAlerts`, { withCredentials: true });

      if (response.data.status === 'success' && response.data.data.length > 0) {
        setAlertData(response.data);
        setShowAlertPopup(true);
      }
    } catch (err) {
      console.error('Error fetching driver alerts:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const badgeClasses = {
      expired: 'bg-danger',
      active: 'bg-success',
      expiring_today: 'bg-warning',
      not_provided: 'bg-secondary',
      default: 'bg-info'
    };

    const className = badgeClasses[status] || badgeClasses.default;
    const statusText = status.replace('_', ' ').toUpperCase();

    return (
      <span className={`badge ${className}`}>
        {statusText}
      </span>
    );
  };

  const getDaysLeftText = (daysLeft) => {
    if (daysLeft === null) return 'N/A';
    if (daysLeft < 0) return `${Math.abs(daysLeft)} days ago`;
    if (daysLeft === 0) return 'Today';
    return `${daysLeft} days`;
  };

  const getPriorityAlerts = () => {
    if (!alertData?.data) return [];

    // Priority order: expired > expiring_today > active > not_provided
    const priorityOrder = {
      'expired': 1,
      'expiring_today': 2,
      'active': 3,
      'not_provided': 4
    };

    return alertData.data
      .filter(alert => alert.alert_status === 'expired' || alert.alert_status === 'expiring_today')
      .sort((a, b) => priorityOrder[a.alert_status] - priorityOrder[b.alert_status])
      .slice(0, 10); // Show only top 10 priority alerts
  };

  const handleClosePopup = () => {
    setShowAlertPopup(false);
    setAlertData(null);
  };

  return (
    <main className="content-wrapper accounting-page">
      {/* Alert Popup Modal */}
      {showAlertPopup && (
        <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '95%' }}>
            <div className="modal-content">
              <div className="modal-header bg-warning">
                <h4 className="modal-title">
                  <i className="fa fa-exclamation-triangle mr-2"></i>
                  Driver Document Expiry Alerts
                </h4>
                <button
                  type="button"
                  className="close"
                  onClick={handleClosePopup}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                {loading ? (
                  <div className="text-center py-4">
                    <div className="spinner-border text-warning" role="status">
                      <span className="sr-only">Loading alerts...</span>
                    </div>
                    <p className="mt-2">Loading document alerts...</p>
                  </div>
                ) : (
                  <div>
                    <div className="alert alert-info">
                      <strong>Total Alerts: {alertData.alert_count}</strong> |
                      <strong className="text-danger ml-2">
                        Expired: {alertData.data.filter(a => a.alert_status === 'expired').length}
                      </strong> |
                      <strong className="text-warning ml-2">
                        Expiring Today: {alertData.data.filter(a => a.alert_status === 'expiring_today').length}
                      </strong>
                    </div>

                    <h5>Priority Alerts (Expired & Expiring Today):</h5>
                    <div className="table-responsive">
                      <table className="table table-bordered table-striped table-sm">
                        <thead className="thead-dark">
                          <tr>
                            <th>Driver Name</th>
                            <th>Document Type</th>
                            <th>Expiry Date</th>
                            <th>Days Left</th>
                            <th>Status</th>
                            <th>Contact</th>
                          </tr>
                        </thead>
                        <tbody>
                          {getPriorityAlerts().map((alert, index) => (
                            <tr key={index} className={alert.alert_status === 'expired' ? 'table-danger' : 'table-warning'}>
                              <td>
                                <strong>{alert.driver_name}</strong>
                                <br />
                                <small className="text-muted">ID: {alert.driver_id}</small>
                              </td>
                              <td>{alert.document_type}</td>
                              <td>
                                {alert.expiry_date === 'Not Provided' ? (
                                  <span className="text-muted">Not Provided</span>
                                ) : (
                                  new Date(alert.expiry_date).toLocaleDateString()
                                )}
                              </td>
                              <td>
                                <strong className={
                                  alert.alert_status === 'expired' ? 'text-danger' :
                                    alert.alert_status === 'expiring_today' ? 'text-warning' : 'text-success'
                                }>
                                  {getDaysLeftText(alert.days_left)}
                                </strong>
                              </td>
                              <td>{getStatusBadge(alert.alert_status)}</td>
                              <td>
                                <small>
                                  <div>{alert.driver_email}</div>
                                  <div>{alert.driver_phone}</div>
                                </small>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {getPriorityAlerts().length === 0 && (
                      <div className="alert alert-success text-center">
                        <i className="fa fa-check-circle mr-2"></i>
                        No priority alerts found! All documents are up to date.
                      </div>
                    )}

                    <div className="mt-3">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          // Navigate to driver management page or open detailed view
                          window.location.href = '/drivers'; // Adjust URL as needed
                        }}
                      >
                        <i className="fa fa-list mr-1"></i>
                        View All Driver Documents
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleClosePopup}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-warning"
                  onClick={() => {
                    // Option to snooze the alert for 24 hours
                    localStorage.setItem('alertSnoozedUntil', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
                    handleClosePopup();
                  }}
                >
                  <i className="fa fa-bell-slash mr-1"></i>
                  Snooze for 24 Hours
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Dashboard Content */}
      <header className="accounting-heading">
        <div>
          <span className="accounting-eyebrow">Finance workspace</span>
          <h1>Accounting overview</h1>
          <p>Review operating activity and open any account ledger.</p>
        </div>
        <div className="accounting-heading-actions">
          <a
            className="btn btn-default"
            href={`${process.env.PUBLIC_URL}/templates/isovia-account-update-workbook.xlsx`}
            download
          >
            <i className="fa fa-download" aria-hidden="true" /> Update worksheet
          </a>
          <Link className="btn btn-primary" to="/revenuerxpenseslist">
            <i className="fa fa-bar-chart" aria-hidden="true" /> Reports
          </Link>
        </div>
      </header>

      {/* Quick Alert Summary (if alerts exist) */}
      {alertData && alertData.alert_count > 0 && (
        <div className="alert alert-warning alert-dismissible">
          <button type="button" className="close" data-dismiss="alert" aria-label="Close">
            <span aria-hidden="true">×</span>
          </button>
          <strong>
            <i className="fa fa-exclamation-triangle mr-1"></i>
            Document Alerts:
          </strong>
          You have {alertData.alert_count} document expiry alerts.
          <button
            className="btn btn-warning btn-sm ml-2"
            onClick={() => setShowAlertPopup(true)}
          >
            View Details
          </button>
        </div>
      )}

      <section aria-label="Balance Sheet & Financial Summary" className="accounting-kpi-grid">
        <div className="accounting-kpi-card">
          <span>Accounts Receivable (Assets)</span>
          <strong>$ {balanceTotals.receivables.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          <small>Active customer receivables</small>
        </div>
        <div className="accounting-kpi-card">
          <span>Accounts Payable (Liabilities)</span>
          <strong>$ {balanceTotals.payables.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          <small>Carrier &amp; vendor obligations</small>
        </div>
        <div className="accounting-kpi-card">
          <span>Operating Revenue</span>
          <strong>$ {balanceTotals.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          <small>YTD gross order revenue</small>
        </div>
        <div className="accounting-kpi-card">
          <span>Net Balance Position</span>
          <strong style={{ color: (balanceTotals.receivables + balanceTotals.revenue - balanceTotals.payables - balanceTotals.expenses) >= 0 ? '#15803d' : '#b91c1c' }}>
            $ {(balanceTotals.receivables + balanceTotals.revenue - balanceTotals.payables - balanceTotals.expenses).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
          <small>Assets + Revenue minus Payables &amp; Expenses</small>
        </div>
      </section>

      <section aria-labelledby="account-list-title" className="accounting-account-section">
        <div className="accounting-section-heading">
          <h2 id="account-list-title">Accounts</h2>
          <span>Open a ledger or report</span>
        </div>
        <div className="accounting-account-grid">
          {accountViews.map((account) => (
            <Link className={`accounting-account-link tone-${account.tone}`} key={account.label} to={account.to}>
              <span className="accounting-account-icon" aria-hidden="true">
                <i className={account.icon} />
              </span>
              <span className="accounting-account-copy">
                <strong>{account.label}</strong>
                <small>{account.detail}</small>
              </span>
              <i className="fa fa-angle-right accounting-account-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="financial-activity-title" className="accounting-chart-section">
        <div className="accounting-section-heading">
          <h2 id="financial-activity-title">Financial activity</h2>
          <span>Figures from current accounting feeds</span>
        </div>
        <div className="accounting-chart-grid">
          <div className="accounting-panel accounting-panel-wide"><RevenueExpenses /></div>
          <div className="accounting-panel"><AccountsPayableReceivableChart /></div>
          <div className="accounting-panel"><NetIncomeChart /></div>
          <div className="accounting-panel accounting-panel-wide"><PayrollChart /></div>
        </div>
      </section>
    </main>
  );
};

export default Dashboardaccounting;