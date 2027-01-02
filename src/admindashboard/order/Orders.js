import { invoiceOrderUrl } from '../invoices/invoiceWorkflowLinks';
import axios from 'axios';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactPaginate from 'react-paginate';
import { toast } from 'react-toastify';
import { BASE_URL } from '../../config';
import { getLoadErrorMessage } from '../../services/loadErrors';
import { Alert, Button, Input, PageHeader, Select } from "../../design-system/components";
import WorkspaceSummary from "../../design-system/WorkspaceSummary";
import RecordInsights from '../../design-system/RecordInsights';
import './order-status-bar.css';

const ORDER_STAGES = [
  ['CREATED', 'Created'],
  ['ASSIGNED', 'Assigned'],
  ['CONFIRMED', 'Confirmed'],
  ['IN_TRANSIT', 'In transit'],
  ['AT_DELIVERY', 'At delivery'],
  ['DOCUMENTS', 'Documents'],
  ['COMPLETE', 'Complete'],
  ['INVOICE', 'Invoice'],
  ['PAYMENT', 'Payment'],
];

const orderStage = (order) => {
  const status = String(order?.status || '').toUpperCase();
  const dispatch = String(order?.dispatch_status || '').toUpperCase();
  const invoiceStatus = String(order?.invoice_status || '').toUpperCase();
  if (['PAID', 'PAYMENT_COMPLETE'].includes(invoiceStatus) || String(order?.payment_status || '').toUpperCase() === 'PAID') return 8;
  if (order?.invoice_id || ['INVOICED', 'SENT', 'READY'].includes(invoiceStatus)) return 7;
  if (['COMPLETED', 'COMPLETE', 'FINISH', 'CLOSED', 'DELIVERED'].includes(status) || dispatch === 'COMPLETED') return 6;
  if (dispatch === 'DOCUMENTS_RECEIVED') return 5;
  if (['ARRIVED_DELIVERY', 'DELIVERED'].includes(dispatch)) return 4;
  if (['LOADED', 'IN_TRANSIT', 'IN_PROGRESS'].includes(dispatch) || status === 'IN_PROGRESS') return 3;
  if (['ACCEPTED', 'DISPATCHED'].includes(dispatch)) return 2;
  const assigned = !['', '0', 'na', 'null'].includes(String(order?.driver_id ?? '').toLowerCase()) || Boolean(order?.carrier_name || order?.carrier_id);
  return assigned ? 1 : 0;
};

const OrderStatusBar = ({ order }) => {
  const current = orderStage(order);
  const cancelled = ['CANCELLED', 'CANCELED'].includes(String(order?.status || '').toUpperCase());
  const percent = cancelled ? 0 : Math.round((current / (ORDER_STAGES.length - 1)) * 100);
  return (
    <div className={`order-status-bar${cancelled ? ' is-cancelled' : ''}`}>
      <div className="order-status-bar__heading">
        <strong>Order status updates</strong>
        <span>{cancelled ? 'Cancelled' : `${ORDER_STAGES[current][1]} · ${percent}%`}</span>
      </div>
      <div className="order-status-bar__track" role="progressbar" aria-label={`Order status: ${cancelled ? 'Cancelled' : ORDER_STAGES[current][1]}`} aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
        <span style={{ width: `${percent}%` }} />
      </div>
      <ol className="order-status-bar__steps" aria-label="Order lifecycle">
        {ORDER_STAGES.map(([key, label], index) => <li key={key} className={index < current ? 'is-complete' : index === current ? 'is-current' : ''}><span>{index + 1}</span>{label}</li>)}
      </ol>
    </div>
  );
};

const Orders = () => {
  const [list, setList] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [emailOrder, setEmailOrder] = useState(null);
  const [emailForm, setEmailForm] = useState({ mode: 'carrier', carrier_id: '', to: '', cc: '', subject: '', message: '', attach_paperwork: true, attach_confirmation: true });
  const [carriersList, setCarriersList] = useState([]);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [itemsPerPage] = useState(10);
  const [currency, setCurrency] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [postedLoadOrderIds, setPostedLoadOrderIds] = useState(new Set());
  const [postingOrderId, setPostingOrderId] = useState(null);
  const [loadboardReady, setLoadboardReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await axios.get(`${BASE_URL}api/orderlist`, { withCredentials: true });
      const orders = Array.isArray(response.data) ? response.data : [];
      setList(orders);
    } catch (error) {
      setLoadError(getLoadErrorMessage(error, 'Orders'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    axios.get(`${BASE_URL}api/loadboard/loads`, { withCredentials: true })
      .then((res) => {
        const loads = Array.isArray(res.data?.data) ? res.data.data : [];
        setLoadboardReady(res.data?.storage_ready !== false);
        setPostedLoadOrderIds(new Set(loads.map((load) => String(load.order_id)).filter((id) => id && id !== 'null')));
      })
      .catch(() => {
        setLoadboardReady(false);
        // The post endpoint still checks eligibility and prevents duplicate active posts.
      });
    axios.get(`${BASE_URL}api/fetchcarriersProductData`, { withCredentials: true })
      .then((res) => {
        const rows = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.data) ? res.data.data : []);
        setCarriersList(rows);
      })
      .catch(() => {});
  }, []);

  const postOrderAsLoad = async (item) => {
    setPostingOrderId(item.id);
    try {
      await axios.post(`${BASE_URL}api/loadboard/loads`, { order_id: item.id }, { withCredentials: true });
      setPostedLoadOrderIds((current) => new Set([...current, String(item.id)]));
      toast.success(`Order ${item.customer_orderno || item.loadno || item.id} posted to Loadboard.`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not post this order to the Loadboard.');
    } finally {
      setPostingOrderId(null);
    }
  };

  useEffect(() => {
    let filtered = list;
    const query = searchTerm.trim().toLowerCase();
    if (query) {
      filtered = filtered.filter((order) => [
        order.customer_orderno,
        order.id,
        order.loadno,
        order.company,
        order.shipment_type,
        order.pickup_address,
        order.delivery_address,
        order.status,
        order.driver_id,
        order.driver_name,
        order.carrier_name,
        order.truck_number,
        order.assignment_status,
      ].some((value) => String(value || '').toLowerCase().includes(query)));
    }
    if (currency) {
      filtered = filtered.filter(order => order.currency === currency);
    }
    if (pickupDate) {
      filtered = filtered.filter(order => String(order.pickup_date || '').slice(0, 10) === pickupDate);
    }
    if (deliveryDate) {
      filtered = filtered.filter(order => String(order.delivery_date || order.deliver_date || '').slice(0, 10) === deliveryDate);
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter((order) => {
        const status = String(order.status || '').trim().toUpperCase();
        const driverId = String(order.driver_id ?? '0').trim().toLowerCase();
        const assigned = !['', '0', 'na', 'null'].includes(driverId) || Boolean(order.carrier_name);
        const closed = ['CANCELLED', 'CANCELED', 'CLOSED', 'DELIVERED', 'COMPLETED'].includes(status);
        if (statusFilter === 'assigned') return assigned && !closed;
        if (statusFilter === 'unassigned') return !assigned && !closed;
        if (statusFilter === 'closed') return closed;
        return true;
      });
    }
    setFilteredOrders(filtered);
    setCurrentPage(0);
  }, [currency, pickupDate, deliveryDate, searchTerm, statusFilter, list]);

  const openOrderEmailModal = (item) => {
    setEmailOrder(item);
    const hasCarrier = Boolean(item.carrier_name || item.carrier_id);
    setEmailForm({
      mode: hasCarrier ? 'carrier' : 'general',
      carrier_id: item.carrier_id || '',
      to: (hasCarrier ? (item.carrier_email || '') : (item.customer_email || item.email || '')) || item.carrier_email || item.customer_email || '',
      cc: '',
      subject: `Load Confirmation — Order #${item.id}${item.loadno ? ` (${item.loadno})` : ''}`,
      message: `Please find load confirmation & attached paperwork for Order #${item.id} (${item.pickup_address || ''} -> ${item.delivery_address || ''}).`,
      attach_paperwork: true,
      attach_confirmation: true,
    });
  };

  const handleSendOrderEmail = async (e) => {
    e.preventDefault();
    if (!emailOrder || !emailForm.to.trim()) {
      toast.error('Please enter a recipient email address.');
      return;
    }
    setSendingEmail(true);
    try {
      const endpoint = emailForm.mode === 'carrier'
        ? `${BASE_URL}api/orders/${emailOrder.id}/send-carrier-confirmation`
        : `${BASE_URL}api/orders/${emailOrder.id}/send-email`;
      const payload = emailForm.mode === 'carrier'
        ? {
            to: emailForm.to,
            cc: emailForm.cc,
            carrier_id: emailForm.carrier_id || emailOrder.carrier_id || '',
            subject: emailForm.subject,
            message: emailForm.message,
            attach_paperwork: emailForm.attach_paperwork,
            attach_confirmation: emailForm.attach_confirmation,
          }
        : emailForm;
      const res = await axios.post(endpoint, payload, { withCredentials: true });
      if (res.data?.status) {
        toast.success(res.data.message || 'Email sent and logged.');
        setEmailOrder(null);
      } else {
        toast.error(res.data?.message || 'Failed to send order email.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send order email.');
    } finally {
      setSendingEmail(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCurrency('');
    setPickupDate('');
    setDeliveryDate('');
  };

  const orderCounts = useMemo(() => list.reduce((counts, order) => {
    const status = String(order.status || '').trim().toUpperCase();
    const driverId = String(order.driver_id ?? '0').trim().toLowerCase();
    const closed = ['CANCELLED', 'CANCELED', 'CLOSED', 'DELIVERED', 'COMPLETED'].includes(status);
    counts.total += 1;
    const isAssigned = !['', '0', 'na', 'null'].includes(driverId) || Boolean(order.carrier_name);
    if (!closed && isAssigned) counts.assigned += 1;
    if (!closed && !isAssigned) counts.unassigned += 1;
    if (closed) counts.closed += 1;
    return counts;
  }, { total: 0, assigned: 0, unassigned: 0, closed: 0 }), [list]);

  const handlePageClick = ({ selected }) => {
    setCurrentPage(selected);
  };

  const handleRemove = async (id) => {
    if (window.confirm("Are you sure you want to remove this order?")) {
      try {
        await axios.post(
          `${BASE_URL}api/remove`,
          new URLSearchParams({
            id: id,
            type: 'fms_orders'
          }).toString(),
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            }
          }
        );
        setList(list.filter(item => item.id !== id));
        toast.success("Order removed successfully");
      } catch (error) {
        console.error("Error removing item:", error);
        toast.error(error.response?.data?.message || "Error removing order");
      }
    }
  };


  const offset = currentPage * itemsPerPage;
  const currentItems = filteredOrders.slice(offset, offset + itemsPerPage);
  const pageCount = Math.ceil(filteredOrders.length / itemsPerPage);

  return (
    <div className="content-wrapper iso-ui iso-workspace" data-iso-theme="light">
      <PageHeader title="Manage Orders" actions={<div className="d-flex gap-2"><Button variant="secondary" onClick={loadOrders} disabled={loading}>Refresh</Button><Link to="/createorder" className="iso-button iso-button--primary">New order</Link></div>}>Track assignments, schedules, and eligible local load postings.</PageHeader>
      <section className="content">
        <div className="row">
          <div className="col-md-12 col-xs-12">
            <WorkspaceSummary items={[["All orders",orderCounts.total],["Needs assignment",orderCounts.unassigned],["Assigned",orderCounts.assigned],["Completed / closed",orderCounts.closed]]} unavailable={loading || Boolean(loadError)} />
            <RecordInsights title="Order analytics" getDate={row=>row.pickup_date} dateLabel="Scheduled order pickups by date" rows={filteredOrders} loading={loading} unavailable={Boolean(loadError)} secondaryLabel="Order currency · record counts" getSecondary={row => row.currency} workflow={['Order review','Carrier assignment','Shipment execution','Document review','Billing']} />
            {loadError && <Alert tone="danger" title="Orders unavailable" action={<Button variant="secondary" onClick={loadOrders}>Try again</Button>}>{loadError}</Alert>}
            <div className="box">
              <div className="box-header d-flex flex-wrap align-items-center justify-content-between">
                <div><h3 className="box-title">Order workspace</h3><div className="text-muted small">{filteredOrders.length} matching orders · {orderCounts.unassigned} waiting for assignment</div></div>
              </div>
              <div className="box-body">
                <div className="iso-workspace-filters">
                  <Input label="Search orders" type="search" placeholder="Order, company, pickup or delivery" value={searchTerm} onChange={(e)=>setSearchTerm(e.target.value)} />
                  <Select label="Assignment / status" value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)}><option value="all">All orders</option><option value="unassigned">Unassigned</option><option value="assigned">Assigned</option><option value="closed">Completed or closed</option></Select>
                  <Select label="Currency" value={currency} onChange={(e)=>setCurrency(e.target.value)}><option value="">All currencies</option><option value="CAD">CAD</option><option value="USD">USD</option></Select>
                  <Input label="Pickup date" type="date" value={pickupDate} onChange={(e)=>setPickupDate(e.target.value)} />
                  <Input label="Delivery date" type="date" value={deliveryDate} onChange={(e)=>setDeliveryDate(e.target.value)} />
                  <div className="iso-workspace-filter-actions"><span aria-live="polite">{loadError ? 'Results unavailable' : 'Matching orders: ' + filteredOrders.length}</span><Button variant="secondary" onClick={clearFilters} disabled={!searchTerm && statusFilter==='all' && !currency && !pickupDate && !deliveryDate}>Clear filters</Button></div>
                </div>
                <br />
                <div className="table-responsive"><table className="table table-hover table-striped align-middle">
                  <thead>
                    <tr className="active">
                      <th scope="col">Order</th><th scope="col">Customer / shipment</th><th scope="col">Carrier & equipment</th><th scope="col">Pickup</th><th scope="col">Delivery / schedule</th><th scope="col">Assignment, status & value</th><th style={{ minWidth: 320 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && <tr><td colSpan={9} className="text-center text-muted p-4"><i className="fa fa-spinner fa-spin" /> Loading orders…</td></tr>}
                    {!loading && !loadError && currentItems.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center text-muted p-4">No orders match these filters. Adjust the search or clear filters.</td>
                      </tr>
                    )}
                    {!loading && !loadError && currentItems.map((item) => (
                      <React.Fragment key={item.id}>
                      <tr>
                        <td><strong>{item.customer_orderno || item.loadno || `Order ${item.id}`}</strong><div className="small text-muted">Order #{item.id}{item.tmsTriptId ? ` · ${item.tmsTriptId}` : ''}</div></td>
                        <td>{item.company || item.customer_name || '—'}<div className="small text-muted">{item.shipment_type || item.trailortype || 'Shipment type not set'}</div></td>
                        <td>
                          <div>{item.carrier_name ? <strong>{item.carrier_name}</strong> : <span className="label label-default">Not Assigned</span>}</div>
                          {item.driver_name && <div className="small text-muted">Driver: {item.driver_name}</div>}
                          {item.truck_number && <div className="small text-muted">Truck: {item.truck_number}</div>}
                        </td>
                        <td style={{ minWidth: 180 }}>{item.pickup_address || 'Address not set'}</td>
                        <td style={{ minWidth: 180 }}>{item.delivery_address || 'Address not set'}<div className="small text-muted"><i className="fa fa-arrow-up text-success" /> <span>{item.pickup_date ? String(item.pickup_date).slice(0, 10) : '—'}</span> · <i className="fa fa-arrow-down" /> <span>{item.delivery_date || item.deliver_date ? String(item.delivery_date || item.deliver_date).slice(0, 10) : '—'}</span></div></td>
                        <td>
                          <span className={`label ${!item.carrier_name && ['', '0', 'na', 'null'].includes(String(item.driver_id ?? '0').trim().toLowerCase()) ? 'label-warning' : 'label-success'}`}>
                            {item.assignment_status || (!['', '0', 'na', 'null'].includes(String(item.driver_id ?? '0').trim().toLowerCase()) ? 'Assigned' : 'Not Assigned')}
                          </span>
                          <div className="small text-muted">Status: {item.status || 'Open'}</div>
                          <div className="small text-muted">Trip: {String(item.has_trip) !== '0' && item.has_trip ? 'Created' : 'No trip yet'}</div>
                          <div className="small text-muted">{item.gross_amount !== undefined && item.gross_amount !== null ? `${item.gross_amount} ` : ''}{item.currency || '—'}</div>
                        </td>
                        <td>
                          <details><summary>More actions</summary>
                          <a
                            target="_blank"
                            rel="noreferrer"
                            href={`${BASE_URL}pdf/invoice.php?id=${item.id}`}
                            className="btn btn-danger btn-sm"
                          >
                            Confirmation
                          </a>
                          {item.tmsTriptId && <Link to={`/tripviewer/${item.tmsTriptId}`} className="btn btn-default btn-xs">
                            Map
                          </Link>}
                          <Link to={invoiceOrderUrl(item.id)} className="btn btn-warning btn-xs">Invoice</Link>
                          <Link
                            aria-label={"Edit order " + item.id} to={"/update/" + item.id}
                            className="btn btn-default btn-sm"
                          >
                            <i className="fa fa-pencil" />
                          </Link>
                          <Link
                            to={"/assign/" + item.id}
                            className="btn btn-success btn-sm"
                          >
                            Assign
                          </Link>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            aria-label={"Email order " + item.id}
                            onClick={() => openOrderEmailModal(item)}
                            title="Send Order Email (SMTP)"
                          >
                            <i className="fa fa-envelope" /> Email
                          </button>
                          {(() => {
                            const orderId = String(item.id);
                            const status = String(item.status || '').toUpperCase();
                            const driverId = String(item.driver_id ?? '0').trim().toLowerCase();
                            const isEligible = String(item.mode || '').toUpperCase() !== 'LOG'
                              && ['0', '', 'na', 'null'].includes(driverId)
                              && !['CANCELLED', 'CANCELED', 'CLOSED', 'DELIVERED'].includes(status)
                              && Boolean(item.pickup_address && item.delivery_address);
                            const isPosted = postedLoadOrderIds.has(orderId);
                            return (
                              <button
                                type="button"
                                className={`btn btn-xs ${isPosted ? 'btn-default' : 'btn-info'}`}
                                onClick={() => postOrderAsLoad(item)}
                                disabled={!loadboardReady || !isEligible || isPosted || postingOrderId === item.id}
                                title={!loadboardReady ? 'Apply the Loadboard migration before posting orders.' : !isEligible ? 'This order must be unassigned and have pickup and delivery addresses.' : undefined}
                              >
                                <i className={`fa ${isPosted ? 'fa-check' : 'fa-exchange'}`} />{' '}
                                {postingOrderId === item.id ? 'Posting...' : !loadboardReady ? 'Loadboard unavailable' : isPosted ? 'Load Posted' : 'Post Load'}
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            aria-label={"Remove order " + item.id} onClick={() => handleRemove(item.id)}
                          >
                            <i className="fa fa-trash" />
                          </button>
                          </details>
                        </td>
                      </tr>
                      <tr className="order-status-row">
                        <td colSpan={7}><OrderStatusBar order={item} /></td>
                      </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table></div>
                <ReactPaginate forcePage={pageCount > 0 ? currentPage : undefined} renderOnZeroPageCount={null}                   previousLabel={'Previous'}
                  nextLabel={'Next'}
                  breakLabel={'...'}
                  pageCount={pageCount}
                  onPageChange={handlePageClick}
                  containerClassName={'pagination'}
                  activeClassName={'active'}
                />
              </div>
            </div>
          </div>
        </div>
      {emailOrder && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 1050 }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Email Order ({emailOrder.loadno || emailOrder.customer_orderno || `#${emailOrder.id}`})</h5>
                <button type="button" className="btn-close" onClick={() => setEmailOrder(null)} />
              </div>
              <form onSubmit={handleSendOrderEmail}>
                <div className="modal-body">
                  <div className="form-group mb-2">
                    <label>Email Type</label>
                    <select
                      className="form-control"
                      value={emailForm.mode}
                      onChange={(e) => setEmailForm((p) => ({ ...p, mode: e.target.value }))}
                    >
                      <option value="carrier">Broker-to-Carrier Load Confirmation (with Paperwork)</option>
                      <option value="general">General Order Email</option>
                    </select>
                  </div>
                  {emailForm.mode === 'carrier' && (
                    <div className="form-group mb-2">
                      <label>Select Carrier</label>
                      <select
                        className="form-control"
                        value={emailForm.carrier_id}
                        onChange={(e) => {
                          const cid = e.target.value;
                          const matched = carriersList.find((c) => String(c.id) === String(cid));
                          setEmailForm((p) => ({
                            ...p,
                            carrier_id: cid,
                            to: matched?.email || p.to,
                          }));
                        }}
                      >
                        <option value="">{emailOrder.carrier_name ? `Current: ${emailOrder.carrier_name}` : 'Select carrier (optional)'}</option>
                        {carriersList.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}{c.email ? ` (${c.email})` : ''}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="form-group mb-2">
                    <label>To Email(s)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="recipient@example.com"
                      value={emailForm.to}
                      onChange={(e) => setEmailForm((p) => ({ ...p, to: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group mb-2">
                    <label>CC (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={emailForm.cc}
                      onChange={(e) => setEmailForm((p) => ({ ...p, cc: e.target.value }))}
                    />
                  </div>
                  <div className="form-group mb-2">
                    <label>Subject</label>
                    <input
                      type="text"
                      className="form-control"
                      value={emailForm.subject}
                      onChange={(e) => setEmailForm((p) => ({ ...p, subject: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group mb-2">
                    <label>Message Note</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={emailForm.message}
                      onChange={(e) => setEmailForm((p) => ({ ...p, message: e.target.value }))}
                    />
                  </div>
                  {emailForm.mode === 'carrier' && (
                    <div className="mt-2">
                      <label className="d-block small">
                        <input
                          type="checkbox"
                          className="mr-1"
                          checked={Boolean(emailForm.attach_confirmation)}
                          onChange={(e) => setEmailForm((p) => ({ ...p, attach_confirmation: e.target.checked }))}
                        />
                        Attach Load Confirmation PDF
                      </label>
                      <label className="d-block small">
                        <input
                          type="checkbox"
                          className="mr-1"
                          checked={Boolean(emailForm.attach_paperwork)}
                          onChange={(e) => setEmailForm((p) => ({ ...p, attach_paperwork: e.target.checked }))}
                        />
                        Auto-attach linked Order / Trip Paperwork documents
                      </label>
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setEmailOrder(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={sendingEmail}>
                    {sendingEmail ? 'Sending...' : 'Send Email'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}

export default Orders;
