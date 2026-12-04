import axios from 'axios';
import { BASE_URL } from '../../config';
import React, { useEffect, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Link } from 'react-router-dom';

const Driverpaylist = () => {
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

  const loadSettlements = async () => {
    try {
      const res = await axios.get(`${BASE_URL}api/settlements`, { withCredentials: true });
      if (res.data?.status && Array.isArray(res.data.settlements)) {
        setSettlements(res.data.settlements);
        setSettlementCaps(res.data.capabilities || {});
      }
    } catch (err) {
      console.error('Error loading settlements:', err);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get(`${BASE_URL}api/getdriverpay`, { withCredentials: true });
        console.log(response.data);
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
  }, []);

  const handleSettlementAction = async (id, action) => {
    setSettlementBusyId(id);
    setSettlementMessage('');
    try {
      const body = action === 'pay' ? { payment_reference: `PAY-${Date.now()}` } : {};
      const res = await axios.post(`${BASE_URL}api/settlements/${id}/${action}`, body, { withCredentials: true });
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

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(12); // Set a smaller font size
    doc.text("Driver Payroll Report", 14, 15);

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
      startY: 20,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fontSize: 8 },
    });

    doc.save("Driver_Payroll_Report.pdf");
  };



  return (
    <div className="content-wrapper p-4" style={{ minHeight: 440 }}>
      <h2 className="mb-4">Driver Payroll Management</h2>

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
