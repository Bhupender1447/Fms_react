import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { downloadRows } from '../../utils/spreadsheet';

const Iftalisting = () => {
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fullData, setFullData] = useState([]); // Stores complete parsed data for export
  const [selectedExpense, setSelectedExpense] = useState(null);

  // Function to export data to Excel
  const exportToExcel = () => downloadRows(fullData, 'Expenses', 'expenses_data.xlsx');

  useEffect(() => {
    const fetchExpenses = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await axios.get(`${BASE_URL}api/getExpense`, {
          timeout: 30000,
          withCredentials: true,
          headers: { Accept: 'application/json' },
        });
        setData(res.data || null);

        const normalized = [];
        const fullDataForExport = [];

        if (res?.data?.message && Array.isArray(res.data.message)) {
          res.data.message.forEach((item) => {
            let etcParsed = null;
            if (typeof item?.etc === 'string') {
              try {
                etcParsed = JSON.parse(item.etc);
              } catch (e) {
                console.error('Error parsing etc JSON:', e);
              }
            } else if (typeof item?.etc === 'object' && item?.etc !== null) {
              etcParsed = item.etc;
            }

            // Create compact preview row for listing
            normalized.push({
              id: item?.id ?? '',
              from_id: item?.from_id ?? '',
              to_id: item?.to_id ?? '',
              amount: item?.amount ?? '',
              exp_date: item?.exp_date ?? '',
              driver_name: [item?.driver_fname, item?.driver_lname].filter(Boolean).join(' '),
              driver_phone: item?.driver_phone ?? '',
              order_id: item?.order_id ?? '',
              customer_orderno: item?.customer_orderno ?? '',
              company: item?.company ?? '',
              shipment_type: item?.shipment_type ?? '',
              weight: item?.weight ?? '',
              etc1: item?.etc1 ?? '',
              etcParsed,
              firstLocation: Array.isArray(etcParsed?.['Location Name']) ? etcParsed['Location Name'][0] : '',
              firstCity: Array.isArray(etcParsed?.City) ? etcParsed.City[0] : '',
              firstPostDate: Array.isArray(etcParsed?.['Post Date']) ? etcParsed['Post Date'][0] : '',
              firstInvoice: Array.isArray(etcParsed?.Invoice) ? etcParsed.Invoice[0] : '',
            });

            // Create full data for export - flatten etc data with parent fields
            if (etcParsed) {
              // Get the maximum length of arrays in etcParsed
              const maxLength = Math.max(0,
                ...Object.values(etcParsed).map(arr => Array.isArray(arr) ? arr.length : 0)
              );

              // Create one row for each index in the arrays
              for (let i = 0; i < maxLength; i++) {
                const row = {
                  id: item?.id ?? '',
                  from_id: item?.from_id ?? '',
                  to_id: item?.to_id ?? '',
                  amount: item?.amount ?? '',
                  exp_date: item?.exp_date ?? '',
                };

                // Add each etc field at current index
                Object.keys(etcParsed).forEach(key => {
                  if (Array.isArray(etcParsed[key])) {
                    row[key] = etcParsed[key][i] ?? '';
                  } else {
                    row[key] = etcParsed[key] ?? '';
                  }
                });

                fullDataForExport.push(row);
              }
            } else {
              // If no etc data, just add the basic fields
              fullDataForExport.push({
                id: item?.id ?? '',
                from_id: item?.from_id ?? '',
                to_id: item?.to_id ?? '',
                amount: item?.amount ?? '',
                exp_date: item?.exp_date ?? '',
              });
            }
          });
        }

        setRows(normalized);
        setFullData(fullDataForExport);
      } catch (err) {
        setError(
          err?.response?.data?.message ||
          err?.message ||
          'Failed to fetch expenses'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchExpenses();
  }, []);

  return (
    <div className="content-wrapper" style={{ minHeight: 440 }}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h4 mb-0">IFTA expense records</h1>
        {!loading && !error && fullData.length > 0 && (
          <button
            onClick={exportToExcel}
            className="btn btn-success"
          >
            Export to Excel
          </button>
        )}
      </div>

      {loading && (
        <div className="alert alert-info" role="alert">
          Loading expenses...
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-4">
              <div className="card">
                <div className="card-body">
                  <div className="text-muted small">Status</div>
                  <div className="fw-semibold">{data?.status ?? '-'}</div>
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card">
                <div className="card-body">
                  <div className="text-muted small">Total Amount</div>
                  <div className="fw-semibold">{data?.total_amount ?? '-'}</div>
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card">
                <div className="card-body">
                  <div className="text-muted small">Records</div>
                  <div className="fw-semibold">{rows.length}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-striped table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Exp Date</th>
                  <th scope="col">Location (first)</th>
                  <th scope="col">City (first)</th>
                  <th scope="col">Post Date (first)</th>
                  <th scope="col">Invoice (first)</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center text-muted">
                      No records found
                    </td>
                  </tr>
                ) : (
                  rows.map((r, idx) => (
                    <tr
                      key={`${r.id}-${idx}`}
                      onClick={() => setSelectedExpense(r)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>{r.id}</td>
                      <td>{r.from_id}</td>
                      <td>{r.to_id}</td>
                      <td>{r.amount}</td>
                      <td>{r.exp_date}</td>
                      <td>{r.firstLocation}</td>
                      <td>{r.firstCity}</td>
                      <td>{r.firstPostDate}</td>
                      <td>{r.firstInvoice}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedExpense(r);
                          }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {selectedExpense && (
            <div
              className="modal d-block"
              tabIndex={-1}
              role="dialog"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
              onClick={() => setSelectedExpense(null)}
            >
              <div
                className="modal-dialog modal-lg modal-dialog-scrollable"
                role="document"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-content">
                  <div className="modal-header">
                    <h5 className="modal-title">
                      Expense #{selectedExpense.id} — ${Number(selectedExpense.amount || 0).toFixed(2)}
                    </h5>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close"
                      onClick={() => setSelectedExpense(null)}
                    />
                  </div>
                  <div className="modal-body">
                    <div className="row g-3 mb-3">
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100 bg-light">
                          <div className="text-muted small fw-semibold mb-1">EXPENSE & DRIVER</div>
                          <div><strong>Expense ID:</strong> #{selectedExpense.id}</div>
                          <div><strong>Amount:</strong> ${Number(selectedExpense.amount || 0).toFixed(2)}</div>
                          <div><strong>Date:</strong> {selectedExpense.exp_date || '—'}</div>
                          <div><strong>Driver:</strong> {selectedExpense.driver_name || `Driver #${selectedExpense.from_id}`}</div>
                          {selectedExpense.driver_phone && (
                            <div><strong>Phone:</strong> {selectedExpense.driver_phone}</div>
                          )}
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100 bg-light">
                          <div className="text-muted small fw-semibold mb-1">TRIP / ORDER</div>
                          <div><strong>Order / Trip ID:</strong> {selectedExpense.customer_orderno || selectedExpense.to_id || '—'}</div>
                          <div><strong>Company:</strong> {selectedExpense.company || '—'}</div>
                          <div><strong>Shipment Type:</strong> {selectedExpense.shipment_type || '—'}</div>
                          <div><strong>Weight:</strong> {selectedExpense.weight || '—'}</div>
                        </div>
                      </div>
                    </div>

                    {selectedExpense.etcParsed && typeof selectedExpense.etcParsed === 'object' ? (
                      (() => {
                        const keys = Object.keys(selectedExpense.etcParsed);
                        const maxLen = Math.max(
                          1,
                          ...keys.map((k) =>
                            Array.isArray(selectedExpense.etcParsed[k]) ? selectedExpense.etcParsed[k].length : 1
                          )
                        );
                        return (
                          <div className="table-responsive">
                            <table className="table table-sm table-bordered align-middle mb-0">
                              <thead className="table-light">
                                <tr>
                                  {keys.map((k) => (
                                    <th key={k}>{k}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {Array.from({ length: maxLen }).map((_, rowIdx) => (
                                  <tr key={rowIdx}>
                                    {keys.map((k) => {
                                      const val = selectedExpense.etcParsed[k];
                                      return (
                                        <td key={k}>
                                          {Array.isArray(val) ? (val[rowIdx] ?? '—') : (rowIdx === 0 ? String(val ?? '—') : '')}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()
                    ) : (
                      <div className="alert alert-secondary mb-0">
                        No itemized IFTA breakdown (`etc`) attached to this expense record.
                        {selectedExpense.etc1 ? ` Notes: ${selectedExpense.etc1}` : ''}
                      </div>
                    )}
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelectedExpense(null)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Iftalisting;
