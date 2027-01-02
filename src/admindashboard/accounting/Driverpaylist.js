import axios from 'axios';
import { BASE_URL } from '../../config';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ensurePdfBrandAssets,
  renderBrandedPdfHeader,
  applyBrandedWatermarkAndFooter,
} from '../../utils/pdfBranding';
import { downloadRows } from '../../utils/spreadsheet';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import PayrollInsights, { payrollInsights, payrollAmount } from './PayrollInsights';
import PayrollReadiness from './PayrollReadiness';

const Driverpaylist = () => {
  const { search: locationSearch } = useLocation();
  const initialPayrollScope = useMemo(() => {
    const query = new URLSearchParams(locationSearch);
    return { accountId: query.get('account_id') || '', driverId: Number(query.get('driver_id')) || 0 };
  }, [locationSearch]);
  const [account,setAccount]=useState(initialPayrollScope.accountId);
  const [payrollAccounts,setPayrollAccounts]=useState([]);
  const requestConfig=useMemo(()=>({withCredentials:true,params:account?{account_id:account}:{}}),[account]);
  const loadSettlements = useCallback(async () => {
    try {
      const res = await axios.get(`${BASE_URL}api/settlements`, requestConfig);
      if (res.data?.status && Array.isArray(res.data.settlements)) {
        setSettlements(res.data.settlements);
        setSettlementCaps(res.data.capabilities || {});
      }
    } catch (err) {
      console.error('Error loading settlements:', err);
    }
  }, [requestConfig]);
  useEffect(()=>{let active=true;axios.get(`${BASE_URL}api/payroll/context`,{withCredentials:true}).then(({data})=>{if(!active)return;const rows=Array.isArray(data?.accounts)?data.accounts:[];setPayrollAccounts(rows);if(rows.length===1&&!initialPayrollScope.accountId)setAccount(rows[0].account_id);}).catch(()=>{});return()=>{active=false;};},[initialPayrollScope.accountId]);
  const [payrollData, setPayrollData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [searchName, setSearchName] = useState('');
  const [searchRate, setSearchRate] = useState('');
  const [searchDate, setSearchDate] = useState('');
  const [sortField, setSortField] = useState(null);
  const [sortOrder, setSortOrder] = useState('asc');
  const [settlements, setSettlements] = useState([]);
  const [settlementCaps, setSettlementCaps] = useState({});
  const [settlementFilter, setSettlementFilter] = useState('ALL');
  const [settlementBusyId, setSettlementBusyId] = useState(null);
  const [settlementMessage, setSettlementMessage] = useState('');

  // Redesigned Payroll Runner State
  const [payrollTab, setPayrollTab] = useState('runner'); // runner | history | driver-history
  const [drivers, setDrivers] = useState([]);
  const [driverSearch, setDriverSearch] = useState('');
  const [selectedDriverIds, setSelectedDriverIds] = useState(() => initialPayrollScope.driverId ? [initialPayrollScope.driverId] : []);
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [previewTrips, setPreviewTrips] = useState([]);
  const [includedTripIds, setIncludedTripIds] = useState(new Set());
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [runNotes, setRunNotes] = useState('');
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [selectedRunDetail, setSelectedRunDetail] = useState(null);
  const [historyDriverId, setHistoryDriverId] = useState('');
  const [driverHistory, setDriverHistory] = useState({ items: [], adjustments: [] });
  const [payrollError, setPayrollError] = useState('');
  const previewScope=JSON.stringify([account,fromDate,toDate,selectedDriverIds]);
  const previewScopeRef=useRef(previewScope);previewScopeRef.current=previewScope;
  useEffect(()=>{setPreviewTrips([]);setIncludedTripIds(new Set());setReviewOpen(false);},[previewScope]);

  const loadDrivers = useCallback(async () => {
    setLoadingDrivers(true);
    try {
      const res = await axios.get(`${BASE_URL}api/payroll/drivers`, requestConfig);
      if (res.data?.status && Array.isArray(res.data.drivers)) {
        setDrivers(res.data.drivers);
        setPayrollError('');
      }
    } catch (error) {
      setDrivers([]);setPayrollError(error.response?.data?.message || 'Payroll driver data could not be loaded.');
    } finally {
      setLoadingDrivers(false);
    }
  }, [requestConfig]);

  const loadPayrollRuns = useCallback(async () => {
    try {
      const res = await axios.get(`${BASE_URL}api/payroll/runs`, requestConfig);
      if (res.data?.status && Array.isArray(res.data.runs)) {
        setPayrollRuns(res.data.runs);
      }
    } catch (error) {
      setPayrollRuns([]);setPayrollError(error.response?.data?.message || 'Payroll history could not be loaded.');
    }
  }, [requestConfig]);

  

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${BASE_URL}api/getdriverpay`, requestConfig);
        const data = Array.isArray(response.data) ? response.data : [];
        setPayrollData(data);
        setFilteredData(data);
      } catch (error) {
        console.error('Error fetching data:', error);
        setPayrollData([]);
        setFilteredData([]);
      }
    };
    fetchData();
    loadSettlements();
    loadDrivers();
    loadPayrollRuns();
  }, [loadSettlements, loadDrivers, loadPayrollRuns, requestConfig]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter((d) => [d.name, d.email, d.phone, d.pay_type, d.id]
      .some((v) => String(v || '').toLowerCase().includes(q)));
  }, [drivers, driverSearch]);

  const toggleDriver = (id) => {
    setSelectedDriverIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePreviewPayroll = async () => {
    const requestedScope=previewScope;
    if (selectedDriverIds.length === 0) {
      toast.warning('Select at least one driver first.');
      return;
    }
    setLoadingPreview(true);
    try {
      const res = await axios.post(`${BASE_URL}api/payroll/preview`, {
        driver_ids: selectedDriverIds,
        from_date: fromDate,
        to_date: toDate,
      }, requestConfig);
      const rows = Array.isArray(res.data?.trips) ? res.data.trips : [];
      if(previewScopeRef.current!==requestedScope)return;
      setPreviewTrips(rows);
      setIncludedTripIds(new Set(rows.filter((r) => !r.already_in_payroll).map((r) => r.tms_trip_id)));
      setReviewOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not fetch eligible trips.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const reviewDriverPayroll = (driverId) => {
    setSelectedDriverIds([Number(driverId)]);
    setPayrollTab('runner');
    setPreviewTrips([]);
    setIncludedTripIds(new Set());
    window.requestAnimationFrame(() => document.getElementById('payroll-runner')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const updateTripAdjustment = (tmsTripId, field, value) => {
    setPreviewTrips((prev) => prev.map((row) => {
      if (row.tms_trip_id !== tmsTripId) return row;
      const next = { ...row, [field]: value };
      const calc = Number(next.calculated_pay || 0);
      const add = Math.max(0, Number(next.additional_payment || 0));
      const ded = Math.max(0, Number(next.deduction_amount || 0));
      next.final_pay = Math.max(0, Number((calc + add - ded).toFixed(2)));
      return next;
    }));
  };

  const selectedItemsForPayroll = useMemo(
    () => previewTrips.filter((t) => !t.already_in_payroll && includedTripIds.has(t.tms_trip_id)),
    [previewTrips, includedTripIds]
  );

  const liveSummary = useMemo(() => {
    return selectedItemsForPayroll.reduce((acc, it) => {
      acc.totalTrips += 1;
      acc.totalMiles += Number(it.distance_miles || 0);
      acc.totalEarnings += Number(it.calculated_pay || 0);
      acc.additions += Math.max(0, Number(it.additional_payment || 0));
      acc.deductions += Math.max(0, Number(it.deduction_amount || 0));
      acc.finalPayable += Math.max(0, Number(it.final_pay || 0));
      return acc;
    }, { totalTrips: 0, totalMiles: 0, totalEarnings: 0, additions: 0, deductions: 0, finalPayable: 0 });
  }, [selectedItemsForPayroll]);
  const payrollReview=useMemo(()=>payrollInsights(selectedItemsForPayroll),[selectedItemsForPayroll]);
  const summaryMoney=key=>payrollReview.groups.length===1?`${payrollReview.groups[0].currency} ${payrollAmount(payrollReview.groups[0][key])}`:'See currency breakdown';

  const handleFinalizePayroll = async () => {
    if (!payrollInsights(selectedItemsForPayroll).canFinalize) {toast.warning('Resolve payroll review items and select one currency before finalizing.');return;}
    if (selectedItemsForPayroll.length === 0) {
      toast.warning('Select at least one eligible trip.');
      return;
    }
    setFinalizing(true);
    try {
      const res = await axios.post(`${BASE_URL}api/payroll/finalize`, {
        from_date: fromDate,
        to_date: toDate,
        notes: runNotes,
        items: selectedItemsForPayroll,
      }, requestConfig);
      if (res.data?.status) {
        toast.success(res.data.message || 'Payroll finalized successfully.');
        setReviewOpen(false);
        await loadPayrollRuns();
        await loadDrivers();
        await loadSettlements();
        await handlePreviewPayroll();
      } else {
        toast.error(res.data?.message || 'Could not finalize payroll.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error finalizing payroll.');
    } finally {
      setFinalizing(false);
    }
  };

  const exportPayrollExcel = async (itemsToExport, filenamePrefix = 'Driver_Payroll') => {
    const wsData = (itemsToExport || []).map((it) => ({
      'Trip ID': it.tms_trip_id,
      'Order ID': it.order_id || '',
      'Driver Name': it.driver_name,
      'Carrier Name': it.carrier_name || '',
      'Pickup Date': it.pickup_date || '',
      'Delivery Date': it.delivery_date || '',
      'Miles': Number(it.distance_miles || 0),
      'Trip Status': it.trip_status || '',
      'Pay Basis': `${it.pay_type} @ ${it.pay_rate}`,
      'Calculated Pay': Number(it.calculated_pay || 0),
      'Additional Payment': Number(it.additional_payment || 0),
      'Deductions': Number(it.deduction_amount || 0),
      'Final Payable': Number(it.final_pay || 0),
      'Currency': it.currency || 'CAD',
      'Reason': it.adjustment_reason || '',
    }));
    await downloadRows(wsData, 'Payroll', `${filenamePrefix}_${fromDate}_to_${toDate}.xlsx`);
  };

  const exportPreviewPDF = async () => {
    const assets = await ensurePdfBrandAssets();
    const doc = new jsPDF('l');
    renderBrandedPdfHeader(doc, assets, {
      title: `Driver Payroll Preview (${fromDate} to ${toDate})`,
      subtitle: `Generated: ${new Date().toLocaleString()}`,
    });
    autoTable(doc, {
      startY: 28,
      margin: { bottom: 16 },
      head: [['Trip ID', 'Order', 'Driver', 'Carrier', 'Pickup', 'Delivery', 'Miles', 'Rate', 'Calc', 'Add/Ded', 'Final Pay']],
      body: selectedItemsForPayroll.map((it) => [
        it.tms_trip_id,
        it.order_id ? `#${it.order_id}` : '-',
        it.driver_name,
        it.carrier_name || '-',
        it.pickup_date || '-',
        it.delivery_date || '-',
        Number(it.distance_miles || 0).toFixed(1),
        `${it.pay_type} @ ${it.pay_rate}`,
        Number(it.calculated_pay || 0).toFixed(2),
        `+${Number(it.additional_payment || 0).toFixed(2)} / -${Number(it.deduction_amount || 0).toFixed(2)}`,
        `${it.currency || 'CAD'} ${Number(it.final_pay || 0).toFixed(2)}`,
      ]),
      styles: { fontSize: 8 },
    });
    applyBrandedWatermarkAndFooter(doc, assets);
    doc.save(`Driver_Payroll_Preview_${fromDate}_${toDate}.pdf`);
  };

  const viewRunDetail = async (runId) => {
    try {
      const res = await axios.get(`${BASE_URL}api/payroll/runs/${runId}`, requestConfig);
      if (res.data?.status) {
        setSelectedRunDetail(res.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load payroll run details.');
    }
  };

  const loadDriverHistory = async (drvId) => {
    setHistoryDriverId(drvId);
    if (!drvId) {
      setDriverHistory({ items: [], adjustments: [] });
      return;
    }
    try {
      const res = await axios.get(`${BASE_URL}api/payroll/driver/${drvId}/history`, requestConfig);
      if (res.data?.status) {
        setDriverHistory({
          items: Array.isArray(res.data.items) ? res.data.items : [],
          adjustments: Array.isArray(res.data.adjustments) ? res.data.adjustments : [],
        });
      }
    } catch {
      toast.error('Could not load driver payroll history.');
    }
  };

  const handleSettlementAction = async (id, action) => {
    setSettlementBusyId(id);
    setSettlementMessage('');
    try {
      const body = action === 'pay' ? { payment_reference: `PAY-${Date.now()}` } : {};
      const res = await axios.post(`${BASE_URL}api/settlements/${id}/${action}`, body, requestConfig);
      if (res.data?.status) {
        setSettlementMessage(res.data.message || `Settlement ${action}d.`);
        await loadSettlements();
      } else {
        setSettlementMessage(res.data?.message || `Unable to ${action} settlement.`);
      }
    } catch (err) {
      setSettlementMessage(err.response?.data?.message || `Error during settlement ${action}.`);
    } finally {
      setSettlementBusyId(null);
    }
  };

  const formatDriverName = (entry) => {
    const joined = [entry?.driver_fname, entry?.driver_lname]
      .filter((v) => v && String(v).trim().toLowerCase() !== 'null')
      .map((v) => String(v).trim())
      .join(' ');
    if (joined) return joined;
    if (entry?.driver_name && String(entry.driver_name).trim().toLowerCase() !== 'null null') {
      return entry.driver_name;
    }
    return entry?.driver_id && String(entry.driver_id) !== '0'
      ? `Driver #${entry.driver_id}`
      : 'Unassigned';
  };

  const handleFilter = () => {
    let filtered = Array.isArray(payrollData) ? payrollData : [];
    if (searchName) {
      filtered = filtered.filter(entry =>
        formatDriverName(entry).toLowerCase().includes(searchName.toLowerCase())
      );
    }
    if (searchRate) {
      filtered = filtered.filter(entry =>
        entry.rate && entry.rate.toString().includes(searchRate)
      );
    }
    if (searchDate) {
      filtered = filtered.filter(entry =>
        entry.deliver_date && entry.deliver_date.includes(searchDate)
      );
    }
    setFilteredData(filtered);
  };

  const handleSort = (field) => {
    const order = sortField === field && sortOrder === 'asc' ? 'desc' : 'asc';
    const dataToSort = Array.isArray(filteredData) ? filteredData : [];
    const sortedData = [...dataToSort].sort((a, b) => {
      if (a[field] < b[field]) return order === 'asc' ? -1 : 1;
      if (a[field] > b[field]) return order === 'asc' ? 1 : -1;
      return 0;
    });
    setSortField(field);
    setSortOrder(order);
    setFilteredData(sortedData);
  };

  const exportPDF = async () => {
    const assets = await ensurePdfBrandAssets();
    const doc = new jsPDF('l');
    renderBrandedPdfHeader(doc, assets, {
      title: "Driver Payroll Report",
      subtitle: `Generated: ${new Date().toLocaleString()}`,
    });

    const tableColumn = [
      "Driver Name", "Account No", "Payment Method", "Company",
      "Pickup Address", "Delivery Address", "Delivery Date",
      "Delivery Time", "Rate", "Trailer Type"
    ];
    const tableRows = [];

    filteredData.forEach(entry => {
      const rowData = [
        formatDriverName(entry),
        entry.accountno || 'N/A',
        entry.payment_method || 'N/A',
        entry.company || 'N/A',
        entry.pickup_address || 'N/A',
        entry.delivery_address || 'N/A',
        entry.deliver_date || 'N/A',
        entry.deliverytime || 'N/A',
        entry.rate || 'N/A',
        entry.trailortype || 'N/A',
      ];
      tableRows.push(rowData);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 28,
      margin: { bottom: 16 },
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fontSize: 8 },
    });

    applyBrandedWatermarkAndFooter(doc, assets);
    doc.save("Driver_Payroll_Report.pdf");
  };



  return (
    <div className="content-wrapper p-4" style={{ minHeight: 440 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h2 className="mb-0">Driver Payroll Management</h2>
        <div className="btn-group">
          <button type="button" className={`btn btn-sm ${payrollTab === 'runner' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setPayrollTab('runner')}>
            Run Payroll Workflow
          </button>
          <button type="button" className={`btn btn-sm ${payrollTab === 'history' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setPayrollTab('history')}>
            Payroll Runs History ({payrollRuns.length})
          </button>
          <button type="button" className={`btn btn-sm ${payrollTab === 'driver-history' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setPayrollTab('driver-history')}>
            Driver History
          </button>
        </div>
      </div>
      {payrollError && <div className="alert alert-warning" role="alert">{payrollError}</div>}
      {payrollAccounts.length>0&&<label>Payroll company <select className="form-select" value={account} onChange={e=>{setAccount(e.target.value);setDrivers([]);setSettlements([]);setPayrollRuns([]);setSelectedDriverIds([]);setSelectedRunDetail(null);setDriverHistory({items:[],adjustments:[]});setPayrollError('');}}><option value="">Choose authorized company</option>{payrollAccounts.map(row=><option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</select></label>}
      <PayrollReadiness accountId={account} from={fromDate} to={toDate} onReview={reviewDriverPayroll} />
      <PayrollInsights rows={selectedItemsForPayroll} previewCount={previewTrips.length} duplicateCount={previewTrips.filter(row=>row.already_in_payroll).length} runs={payrollRuns} />

      {payrollTab === 'runner' && (
        <div id="payroll-runner" className="card mb-4 shadow-sm">
          <div className="card-header bg-light">
            <strong>Step 1 &amp; 2: Select Drivers &amp; Pay Period</strong>
            <div className="small text-muted">Choose one or more drivers, pick From/To dates, calculate eligible trips, review additions/deductions, and finalize payroll without duplicates.</div>
          </div>
          <div className="card-body">
            <div className="row g-3 mb-3 align-items-end">
              <div className="col-md-4">
                <label className="form-label small fw-bold">Search Drivers</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Name, email, phone, pay type..."
                  value={driverSearch}
                  onChange={(e) => setDriverSearch(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-bold">From Date</label>
                <input type="date" className="form-control form-control-sm" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-bold">To Date</label>
                <input type="date" className="form-control form-control-sm" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
              <div className="col-md-4 d-flex gap-2 flex-wrap">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setSelectedDriverIds(filteredDrivers.map((d) => d.id))}
                >
                  Select All Filtered ({filteredDrivers.length})
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setSelectedDriverIds([])}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handlePreviewPayroll}
                  disabled={loadingPreview || selectedDriverIds.length === 0}
                >
                  {loadingPreview ? 'Calculating Trips...' : `Fetch Eligible Trips (${selectedDriverIds.length})`}
                </button>
              </div>
            </div>

            <div className="table-responsive mb-3" style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: 6 }}>
              <table className="table table-sm table-hover mb-0">
                <thead className="table-light" style={{ position: 'sticky', top: 0 }}>
                  <tr>
                    <th style={{ width: 38 }}>Sel</th>
                    <th>Driver Name</th>
                    <th>Contact</th>
                    <th>Pay Rule</th>
                    <th>Trips in Prior Runs</th>
                    <th>Recorded Finalized Amounts</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingDrivers ? (
                    <tr><td colSpan={6} className="text-center text-muted py-3">Loading drivers...</td></tr>
                  ) : filteredDrivers.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-muted py-3">No drivers found.</td></tr>
                  ) : filteredDrivers.map((drv) => {
                    const checked = selectedDriverIds.includes(drv.id);
                    return (
                      <tr key={drv.id} style={{ background: checked ? '#eff6ff' : undefined, cursor: 'pointer' }} onClick={() => toggleDriver(drv.id)}>
                        <td>
                          <input type="checkbox" checked={checked} onChange={() => {}} />
                        </td>
                        <td><strong>{drv.name}</strong></td>
                        <td className="small text-muted">{drv.phone || drv.email || '—'}</td>
                        <td><span className="badge bg-secondary">{drv.pay_type}</span> @ {Number(drv.pay_rate || 0).toFixed(2)}</td>
                        <td>{drv.payroll_trips_count || 0}</td>
                        <td>{drv.payroll_recorded_currencies?.length ? drv.payroll_recorded_currencies.map(row=>`${row.currency} ${row.finalized_amount}`).join(' · ') : 'No finalized records'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {previewTrips.length > 0 && (
              <>
                <div className="row g-2 mb-3">
                  {[
                    ['Total Trips', liveSummary.totalTrips],
                    ['Total Miles', liveSummary.totalMiles.toFixed(1)],
                    ['Total Earnings', summaryMoney('base')],
                    ['Additional Payments', summaryMoney('add')],
                    ['Deductions', summaryMoney('ded')],
                    ['Final Payable Amount', summaryMoney('net')],
                  ].map(([lbl, val]) => (
                    <div className="col-md-2 col-sm-4" key={lbl}>
                      <div className="p-2 border rounded bg-light text-center">
                        <div className="small text-muted">{lbl}</div>
                        <div className="fw-bold">{val}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="table-responsive mb-3">
                  <table className="table table-sm table-bordered align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Include</th>
                        <th>Trip / Order</th>
                        <th>Driver / Carrier</th>
                        <th>Pickup / Delivery Date</th>
                        <th>Miles</th>
                        <th>Status</th>
                        <th>Pay Rate</th>
                        <th>Calculated</th>
                        <th>Add (+)</th>
                        <th>Deduct (-)</th>
                        <th>Reason</th>
                        <th>Final Pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewTrips.map((tr) => {
                        const checked = includedTripIds.has(tr.tms_trip_id);
                        return (
                          <tr key={tr.tms_trip_id} style={{ opacity: tr.already_in_payroll ? 0.65 : 1 }}>
                            <td>
                              {tr.already_in_payroll ? (
                                <span className="badge bg-secondary" title={`Already paid in ${tr.previous_payroll_run_number || 'previous run'}`}>
                                  Recorded ({tr.previous_payroll_run_number || 'Prev'})
                                </span>
                              ) : (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => setIncludedTripIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(tr.tms_trip_id)) next.delete(tr.tms_trip_id);
                                    else next.add(tr.tms_trip_id);
                                    return next;
                                  })}
                                />
                              )}
                            </td>
                            <td>
                              <strong>{tr.tms_trip_id}</strong>
                              <div className="small text-muted">{tr.order_id ? `Order #${tr.order_id}` : '—'}</div>
                            </td>
                            <td>
                              <div>{tr.driver_name}</div>
                              <div className="small text-muted">{tr.carrier_name || '—'}</div>
                            </td>
                            <td className="small">
                              <div>P: {tr.pickup_date || '—'}</div>
                              <div>D: {tr.delivery_date || '—'}</div>
                            </td>
                            <td>{Number(tr.distance_miles || 0).toFixed(1)} mi</td>
                            <td><span className="badge bg-info text-dark">{tr.trip_status}</span></td>
                            <td className="small">{tr.pay_type} @ {Number(tr.pay_rate || 0).toFixed(2)}</td>
                            <td>{tr.currency} {Number(tr.calculated_pay || 0).toFixed(2)}</td>
                            <td style={{ width: 95 }}>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="form-control form-control-sm"
                                disabled={tr.already_in_payroll}
                                value={tr.additional_payment}
                                onChange={(e) => updateTripAdjustment(tr.tms_trip_id, 'additional_payment', e.target.value)}
                              />
                            </td>
                            <td style={{ width: 95 }}>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="form-control form-control-sm"
                                disabled={tr.already_in_payroll}
                                value={tr.deduction_amount}
                                onChange={(e) => updateTripAdjustment(tr.tms_trip_id, 'deduction_amount', e.target.value)}
                              />
                            </td>
                            <td style={{ minWidth: 140 }}>
                              <input
                                type="text"
                                className="form-control form-control-sm"
                                placeholder="Reason (required if adjusted)"
                                disabled={tr.already_in_payroll}
                                value={tr.adjustment_reason}
                                onChange={(e) => updateTripAdjustment(tr.tms_trip_id, 'adjustment_reason', e.target.value)}
                              />
                            </td>
                            <td className="fw-bold">{tr.currency} {Number(tr.final_pay || 0).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-outline-success btn-sm" onClick={() => exportPayrollExcel(selectedItemsForPayroll)}>
                      Download Excel (.xlsx)
                    </button>
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={exportPreviewPDF}>
                      Download Preview PDF
                    </button>
                  </div>
                  <div className="d-flex gap-2 align-items-center">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Optional payroll run notes..."
                      value={runNotes}
                      onChange={(e) => setRunNotes(e.target.value)}
                      style={{ width: 240 }}
                    />
                    {!reviewOpen ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={selectedItemsForPayroll.length === 0}
                        onClick={() => setReviewOpen(true)}
                      >
                        Review Before Finalizing ({selectedItemsForPayroll.length} trips)
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        disabled={finalizing || !payrollReview.canFinalize}
                        onClick={handleFinalizePayroll}
                      >
                        {finalizing ? 'Finalizing...' : `Confirm & Finalize Payroll (${summaryMoney('net')})`}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {payrollTab === 'history' && (
        <div className="card mb-4 shadow-sm">
          <div className="card-header bg-light"><strong>Finalized Payroll Runs &amp; Statements</strong></div>
          <div className="table-responsive">
            <table className="table table-sm table-striped mb-0">
              <thead>
                <tr>
                  <th>Run #</th>
                  <th>Period</th>
                  <th>Drivers</th>
                  <th>Trips</th>
                  <th>Miles</th>
                  <th>Earnings</th>
                  <th>Add / Ded</th>
                  <th>Final Payable</th>
                  <th>Finalized At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollRuns.length === 0 ? (
                  <tr><td colSpan={10} className="text-center text-muted py-3">No payroll runs finalized yet.</td></tr>
                ) : payrollRuns.map((run) => (
                  <tr key={run.id}>
                    <td><strong>{run.run_number}</strong></td>
                    <td>{run.from_date} to {run.to_date}</td>
                    <td>{run.total_drivers}</td>
                    <td>{run.total_trips}</td>
                    <td>{Number(run.total_miles || 0).toFixed(1)} mi</td>
                    <td>{run.currency} {Number(run.total_earnings || 0).toFixed(2)}</td>
                    <td className="small">+{Number(run.total_additions || 0).toFixed(2)} / -{Number(run.total_deductions || 0).toFixed(2)}</td>
                    <td className="fw-bold">{run.currency} {Number(run.final_payable || 0).toFixed(2)}</td>
                    <td className="small">{String(run.finalized_at || run.created_at || '').slice(0, 16)}</td>
                    <td className="d-flex gap-1">
                      <button type="button" className="btn btn-xs btn-outline-primary" onClick={() => viewRunDetail(run.id)}>Details</button>
                      <a href={`${BASE_URL}api/payroll/runs/${run.id}/pdf${account ? `?account_id=${encodeURIComponent(account)}` : ''}`} target="_blank" rel="noreferrer" className="btn btn-xs btn-outline-danger">PDF</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selectedRunDetail && (
            <div className="card-body border-top bg-light">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Run {selectedRunDetail.run?.run_number} Breakdown ({selectedRunDetail.items?.length || 0} trips)</strong>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-xs btn-outline-success" onClick={() => exportPayrollExcel(selectedRunDetail.items, selectedRunDetail.run?.run_number || 'PayrollRun')}>Export Excel</button>
                  <button type="button" className="btn btn-xs btn-secondary" onClick={() => setSelectedRunDetail(null)}>Close</button>
                </div>
              </div>
              {Array.isArray(selectedRunDetail.adjustments) && selectedRunDetail.adjustments.length > 0 && (
                <div className="alert alert-warning py-2 small">
                  <strong>Adjustment Audit Log:</strong>{' '}
                  {selectedRunDetail.adjustments.map((a) => `${a.adjustment_type} ${Number(a.amount).toFixed(2)} (${a.reason})`).join(' | ')}
                </div>
              )}
              <table className="table table-xs table-bordered bg-white mb-0">
                <thead>
                  <tr><th>Trip</th><th>Order</th><th>Driver</th><th>Carrier</th><th>Miles</th><th>Calc</th><th>Add/Ded</th><th>Final</th></tr>
                </thead>
                <tbody>
                  {(selectedRunDetail.items || []).map((it) => (
                    <tr key={it.id}>
                      <td>{it.tms_trip_id}</td>
                      <td>{it.order_id ? `#${it.order_id}` : '—'}</td>
                      <td>{it.driver_name}</td>
                      <td>{it.carrier_name || '—'}</td>
                      <td>{Number(it.distance_miles || 0).toFixed(1)}</td>
                      <td>{Number(it.calculated_pay || 0).toFixed(2)}</td>
                      <td>+{Number(it.additional_payment || 0).toFixed(2)} / -{Number(it.deduction_amount || 0).toFixed(2)}</td>
                      <td className="fw-bold">{it.currency} {Number(it.final_pay || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {payrollTab === 'driver-history' && (
        <div className="card mb-4 shadow-sm">
          <div className="card-header bg-light d-flex flex-wrap justify-content-between align-items-center gap-2">
            <strong>Driver Payroll &amp; Adjustment Audit History</strong>
            <select className="form-control form-control-sm" style={{ width: 260 }} value={historyDriverId} onChange={(e) => loadDriverHistory(e.target.value)}>
              <option value="">Select Driver...</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div className="card-body">
            {driverHistory.items.length === 0 ? (
              <div className="text-muted small">Select a driver to view finalized payroll history.</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm table-bordered">
                  <thead><tr><th>Run #</th><th>Period</th><th>Trip ID</th><th>Miles</th><th>Calculated</th><th>Add / Ded</th><th>Final Pay</th></tr></thead>
                  <tbody>
                    {driverHistory.items.map((it) => (
                      <tr key={it.id}>
                        <td>{it.run_number}</td>
                        <td>{it.from_date} to {it.to_date}</td>
                        <td>{it.tms_trip_id}</td>
                        <td>{Number(it.distance_miles || 0).toFixed(1)}</td>
                        <td>{Number(it.calculated_pay || 0).toFixed(2)}</td>
                        <td>+{Number(it.additional_payment || 0).toFixed(2)} / -{Number(it.deduction_amount || 0).toFixed(2)}</td>
                        <td className="fw-bold">{it.currency} {Number(it.final_pay || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="card mb-4">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <strong>Driver Settlements Queue (Triggered by Completed Trips)</strong>
            <div className="small text-muted">Completed trips automatically enter Ready status and require Payroll Approval before payment release.</div>
          </div>
          <div className="btn-group btn-group-sm" role="group" aria-label="Settlement status filter">
            {['ALL', 'READY', 'APPROVED', 'PAID'].map((st) => (
              <button
                key={st}
                type="button"
                className={`btn ${settlementFilter === st ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => setSettlementFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        {settlementMessage && <div className="alert alert-info m-2 mb-0 py-2 small" role="status">{settlementMessage}</div>}
        <div className="table-responsive">
          <table className="table table-sm table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Trip ID</th>
                <th>Load #</th>
                <th>Driver</th>
                <th>Miles</th>
                <th>Pay Basis</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {settlements
                .filter((s) => settlementFilter === 'ALL' || s.settlement_status === settlementFilter)
                .map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.tms_trip_id}</strong></td>
                    <td>{s.loadno || '—'}</td>
                    <td>{s.driver_name || `Driver #${s.driver_user_id || ''}`}</td>
                    <td>{Number(s.distance_miles || 0) > 0 ? `${Number(s.distance_miles).toFixed(1)} mi` : '—'}</td>
                    <td>{s.pay_type} @ {s.pay_rate}</td>
                    <td>{s.currency} {Number(s.gross_amount || 0).toFixed(2)}</td>
                    <td>{s.currency} {Number(s.deductions || 0).toFixed(2)}</td>
                    <td className="fw-bold">{s.currency} {Number(s.net_pay || 0).toFixed(2)}</td>
                    <td>
                      <span className={`badge ${s.settlement_status === 'PAID' ? 'bg-success' : s.settlement_status === 'APPROVED' ? 'bg-info text-dark' : 'bg-warning text-dark'}`}>
                        {s.settlement_status}
                      </span>
                    </td>
                    <td>
                      {s.settlement_status !== 'PAID' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary me-1"
                          disabled={settlementBusyId === s.id}
                          onClick={() => handleSettlementAction(s.id, 'recalculate')}
                          title="Recalculate gross/net from trip distance and driver pay rate"
                        >
                          Recalc
                        </button>
                      )}
                      {s.settlement_status === 'READY' && settlementCaps.canIssue !== false && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary me-1"
                          disabled={settlementBusyId === s.id}
                          onClick={() => handleSettlementAction(s.id, 'approve')}
                        >
                          Approve
                        </button>
                      )}
                      {s.settlement_status === 'APPROVED' && settlementCaps.canRecordPayment !== false && (
                        <button
                          type="button"
                          className="btn btn-sm btn-success"
                          disabled={settlementBusyId === s.id}
                          onClick={() => handleSettlementAction(s.id, 'pay')}
                        >
                          Mark Paid
                        </button>
                      )}
                      {s.settlement_status === 'PAID' && <small className="text-muted">{s.payment_reference || 'Paid'}</small>}
                    </td>
                  </tr>
                ))}
              {settlements.filter((s) => settlementFilter === 'ALL' || s.settlement_status === settlementFilter).length === 0 && (
                <tr><td colSpan="10" className="text-center text-muted py-3">No settlements in {settlementFilter} queue.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <input
            type="text"
            className="form-control"
            placeholder="Search by Name"
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
          />
        </div>
        <div className="col-md-4">
          <input
            type="text"
            className="form-control"
            placeholder="Search by Rate"
            value={searchRate}
            onChange={(e) => setSearchRate(e.target.value)}
          />
        </div>
        <div className="col-md-4">
          <input
            type="date"
            className="form-control"
            value={searchDate}
            onChange={(e) => setSearchDate(e.target.value)}
          />
        </div>
      </div>
      <button className="btn btn-primary mb-3 me-2" onClick={handleFilter}>Filter</button>
      <button className="btn btn-success mb-3" onClick={exportPDF}>Export to PDF</button>

      <table className="table table-bordered table-striped">
        <thead className="table-dark">
          <tr>
            <th onClick={() => handleSort('fname')} style={{ cursor: 'pointer' }}>Driver Name {sortField === 'fname' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}</th>
            <th>Account No</th>
            <th>Payment Method</th>
            <th>Company</th>
            <th>Pickup Address</th>
            <th>Delivery Address</th>
            <th>Delivery Date</th>
            <th>Delivery Time</th>
            <th>Miles</th>
            <th onClick={() => handleSort('rate')} style={{ cursor: 'pointer' }}>Rate {sortField === 'rate' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}</th>
            <th>Trailer Type</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {filteredData.length > 0 ? (
            filteredData.map((entry, index) => (
              <tr key={index}>
                <td>{formatDriverName(entry)}</td>
                <td>{entry.accountno || 'N/A'}</td>
                <td>{entry.payment_method || 'N/A'}</td>
                <td>{entry.company || 'N/A'}</td>
                <td>{entry.pickup_address || 'N/A'}</td>
                <td>{entry.delivery_address || 'N/A'}</td>
                <td>{entry.deliver_date || 'N/A'}</td>
                <td>{entry.deliverytime || 'N/A'}</td>
                <td>{Number(entry.distance || 0) > 0 ? `${Number(entry.distance).toFixed(1)} mi` : '—'}</td>
                <td>{entry.rate || 'N/A'}</td>
                <td>{entry.trailortype || 'N/A'}</td>
                <td> {entry.tmsTriptId && <Link to={`/tripviewer/${entry.tmsTriptId}`} className="btn btn-primary  btn-xs">
                  Map
                </Link>}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="7" className="text-center">No data available</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Driverpaylist;
